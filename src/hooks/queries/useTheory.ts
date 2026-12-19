import { useCallback, useMemo } from 'react';
import { InteractionManager } from 'react-native';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { ensureQuestionPack } from '../../services/theorySearchPack';
import { useSession } from '../../context/SessionContext';
import { regloApi } from '../../services/regloApi';
import { warmPhoto } from '../../services/photoDiskCache';
import type { TheoryBlock, TheoryChapterBundle, TheoryOverview, TheoryTopicResponse, TheoryTopicSummary } from '../../types/regloApi';

/*
 * Teoria (piano 025, fase 3): dati veri dal backend (`/api/autoscuole/quiz/teoria/**`, contratto 010 §C) con la
 * cache persistita di react-query. Le chiavi stanno sotto `['quiz', company, …]`, così `useQuizInvalidate` le rilegge
 * a fine prova (progressi) senza toccare niente qui. Le schermate leggono solo le forme del contratto.
 *
 * Precarichi: l'elenco completo (un'unica chiamata, ~90 KB) parte con quelli del quiz (Home, argomenti, capitolo);
 * aperto l'argomento arrivano tutte le sue lezioni in una chiamata (`/completo`), seminate nella cache dei temi; alla
 * pressione di una card tema si precarica la lezione (se manca) e si scaldano le sue figure.
 */
export const theoryKeys = {
  overview: (c: string | null) => ['quiz', c, 'theory'] as const,
  topic: (c: string | null, chapter: number, slug: string) => ['quiz', c, 'theory-topic', chapter, slug] as const,
};

const STALE = 30_000;
/** Le lezioni cambiano di rado (riscrittura del titolare); i progressi li rilegge `useQuizInvalidate`. */
const TOPIC_STALE = 5 * 60_000;

const overviewQuery = (c: string | null) => ({
  queryKey: theoryKeys.overview(c),
  queryFn: () => regloApi.getTheoryOverview(),
  staleTime: STALE,
});
const topicQuery = (c: string | null, chapter: number, slug: string) => ({
  queryKey: theoryKeys.topic(c, chapter, slug),
  queryFn: () => regloApi.getTheoryTopic(chapter, slug),
  staleTime: TOPIC_STALE,
});

/** Tutti gli argomenti con tutti i temi (ricerca, «Studia» dell'argomento). */
export function useTheoryOverview(): { data: TheoryOverview | null } {
  const { activeCompanyId: c } = useSession();
  const q = useQuery<TheoryOverview>({ ...overviewQuery(c), enabled: !!c });
  return { data: q.data ?? null };
}

/** I temi di un argomento, per numero (null = non ancora arrivati). */
export function useTheoryChapterTopics(chapterNumber: number | null | undefined): TheoryTopicSummary[] | null {
  const { data } = useTheoryOverview();
  return useMemo(() => (chapterNumber && data ? data.find((c) => c.chapterNumber === chapterNumber)?.topics ?? [] : null), [data, chapterNumber]);
}

/** Un tema dall'elenco (copertina e titolo dal primo fotogramma, prima della lezione). */
export function useTheoryTopicSummary(chapterNumber: number, slug: string): TheoryTopicSummary | null {
  const topics = useTheoryChapterTopics(chapterNumber);
  return useMemo(() => topics?.find((t) => t.slug === slug) ?? null, [topics, slug]);
}

/** La lezione di un tema (dalla cache se c'è: niente ossi). */
export function useTheoryTopic(chapterNumber: number, slug: string): {
  data: TheoryTopicResponse | null;
  /** Il server ha rifiutato la lezione (o la rete non c'è) e non c'è niente in cache: al posto degli ossi l'errore. */
  error: unknown;
  retry: () => void;
  /** «Riprova» in corso: l'errore resta al suo posto (niente ritorno agli ossi), il bottone gira. */
  retrying: boolean;
} {
  const { activeCompanyId: c } = useSession();
  const q = useQuery<TheoryTopicResponse>({
    ...topicQuery(c, chapterNumber, slug),
    enabled: !!c && chapterNumber > 0 && !!slug,
    // Un rifiuto (4xx: tema che non c'è, «Blocca app») non cambia riprovando: si dice subito.
    retry: (n, err) => n < 2 && !isClientError(err),
  });
  const { refetch } = q;
  const retry = useCallback(() => void refetch(), [refetch]);
  return { data: q.data ?? null, error: !q.data && q.isError ? q.error : null, retry, retrying: q.isFetching };
}

const isClientError = (err: unknown) => {
  const status = (err as { status?: unknown } | null)?.status;
  return typeof status === 'number' && status >= 400 && status < 500;
};

/** Precarichi della teoria: elenco, argomento intero (lezioni seminate), un tema alla pressione. */
export function useTheoryPrefetch() {
  const qc = useQueryClient();
  const { activeCompanyId: c } = useSession();
  return useCallback(
    (what: { kind: 'overview' } | { kind: 'chapter'; chapter: number } | { kind: 'topic'; chapter: number; slug: string }): void => {
      if (!c) return;
      if (what.kind === 'overview') prefetchTheoryOverview(qc, c);
      else if (what.kind === 'chapter') prefetchChapterBundle(qc, c, what.chapter);
      else prefetchTopic(qc, c, what.chapter, what.slug);
    },
    [qc, c],
  );
}

export function prefetchTheoryOverview(qc: QueryClient, c: string): void {
  qc.prefetchQuery(overviewQuery(c)).catch(() => {});
  // Piano 027: con l'elenco parte anche il pacchetto delle domande per la ricerca (disco, poi 304 o scarico),
  // a transizione finita: lettura e indice non rubano fotogrammi all'apertura.
  InteractionManager.runAfterInteractions(() => ensureQuestionPack(c));
}

function prefetchTopic(qc: QueryClient, c: string, chapter: number, slug: string): void {
  qc.prefetchQuery(topicQuery(c, chapter, slug))
    .then(() => warmLesson(qc.getQueryData<TheoryTopicResponse>(theoryKeys.topic(c, chapter, slug))?.topic.blocks))
    .catch(() => {});
}

/** Un argomento per volta, al massimo ogni 5 minuti: la chiamata porta tutte le lezioni. */
const bundleAt = new Map<string, number>();

function prefetchChapterBundle(qc: QueryClient, c: string, chapter: number): void {
  const k = `${c}:${chapter}`;
  const at = bundleAt.get(k);
  if (at && Date.now() - at < TOPIC_STALE) return;
  bundleAt.set(k, Date.now());
  regloApi
    .getTheoryChapterBundle(chapter)
    .then((b) => seedBundle(qc, c, b))
    .catch(() => bundleAt.delete(k));
}

/** Ogni tema del bundle diventa la sua `TheoryTopicResponse` (posizione e vicini dall'ordine), se la cache è più vecchia. */
function seedBundle(qc: QueryClient, c: string, b: TheoryChapterBundle): void {
  const n = b.topics.length;
  const now = Date.now();
  b.topics.forEach((t, i) => {
    const key = theoryKeys.topic(c, b.chapter.chapterNumber, t.slug);
    const st = qc.getQueryState(key);
    if (st?.dataUpdatedAt && now - st.dataUpdatedAt < STALE) return;
    const prev = b.topics[i - 1];
    const next = b.topics[i + 1];
    const res: TheoryTopicResponse = {
      chapter: { id: b.chapter.id, chapterNumber: b.chapter.chapterNumber, description: b.chapter.description },
      topic: {
        ...t.page,
        order: t.order,
        position: i + 1,
        topicCount: n,
        questionCount: t.questionCount,
        progress: t.progress,
      },
      prev: prev ? { slug: prev.slug, title: prev.title } : null,
      next: next ? { slug: next.slug, title: next.title } : null,
    };
    qc.setQueryData(key, res, { updatedAt: now });
  });
}

/** Scalda su disco le figure della lezione (GIF ministeriali piccole), così entrano già pronte. */
function warmLesson(blocks: TheoryBlock[] | undefined): void {
  if (!blocks) return;
  for (const b of blocks) {
    if (b.type === 'image' || b.type === 'sign') warmPhoto(b.media?.url);
    else if (b.type === 'quizRef') warmPhoto(b.question?.media?.url);
  }
}
