import { useMemo } from 'react';
import type { TheoryOverview, TheoryTopicResponse, TheoryTopicSummary } from '../../types/regloApi';

/*
 * Teoria (piano 025). FASE 2: dati di prova locali, presi dai file veri della teoria del web (lezione «Curve
 * pericolose», elenco dei 229 temi con conteggi di staging, figure dall'R2 pubblico). Nessuna API: la fase 3 sostituisce
 * questi hook con le query (cache persistita, prefetch alla pressione) senza cambiare le schermate, che leggono
 * solo le forme del contratto (`TheoryOverview`, `TheoryTopicResponse`).
 */
// eslint-disable-next-line @typescript-eslint/no-var-requires
const SAMPLE_OVERVIEW = require('../../screens/teoria/sample/overview.json') as TheoryOverview;
// eslint-disable-next-line @typescript-eslint/no-var-requires
const SAMPLE_TOPIC = (require('../../screens/teoria/sample/curve-pericolose.json') as { response: TheoryTopicResponse }).response;

/** Tutti gli argomenti con tutti i temi (ricerca, «Studia» dell'argomento). */
export function useTheoryOverview(): { data: TheoryOverview | null } {
  return { data: SAMPLE_OVERVIEW };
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

/** La lezione di un tema. In fase 2 c'è solo «Curve pericolose»: gli altri restano sugli ossi. */
export function useTheoryTopic(chapterNumber: number, slug: string): { data: TheoryTopicResponse | null } {
  return { data: chapterNumber === SAMPLE_TOPIC.chapter.chapterNumber && slug === SAMPLE_TOPIC.topic.slug ? SAMPLE_TOPIC : null };
}
