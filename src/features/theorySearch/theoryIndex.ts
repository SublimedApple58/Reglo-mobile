import type { TheoryFigureMedia, TheoryOverview } from '../../types/regloApi';
import { buildIndex, search, type SearchIndex } from './engine';

/*
 * Argomenti e temi della teoria nella ricerca (piano 027, fase 2, tavola board-2). I dati sono quelli dell'elenco
 * precaricato (`/api/autoscuole/quiz/teoria`): nessuna rete. Un tema si trova anche dal suo argomento (contesto, pesa
 * meno del titolo): «segnali d'obbligo» trova l'argomento e poi i suoi temi.
 */

export type ChapterResult = {
  kind: 'chapter';
  key: string;
  /** `QuizChapter.id`: apre la pagina dell'argomento. */
  id: string;
  chapter: number;
  title: string;
  topicCount: number;
  questionCount: number;
};

export type TopicResult = {
  kind: 'topic';
  key: string;
  chapter: number;
  chapterTitle: string;
  slug: string;
  title: string;
  questionCount: number;
  attempted: number;
  media: TheoryFigureMedia | null;
};

export type TheorySearchIndex = {
  chapters: SearchIndex<ChapterResult>;
  topics: SearchIndex<TopicResult>;
  /** A campo vuoto: i temi già iniziati. */
  resume: TopicResult[];
};

export type TheoryResults = { chapters: ChapterResult[]; topics: TopicResult[] };

export function buildTheoryIndex(overview: TheoryOverview): TheorySearchIndex {
  const chapters: ChapterResult[] = [];
  const topics: TopicResult[] = [];
  for (const c of overview) {
    chapters.push({
      kind: 'chapter',
      key: `c-${c.chapterNumber}`,
      id: c.id,
      chapter: c.chapterNumber,
      title: c.description,
      topicCount: c.topics.length,
      questionCount: c.topics.reduce((n, t) => n + t.questionCount, 0),
    });
    for (const t of c.topics) {
      topics.push({
        kind: 'topic',
        key: `t-${c.chapterNumber}-${t.slug}`,
        chapter: c.chapterNumber,
        chapterTitle: c.description,
        slug: t.slug,
        title: t.title,
        questionCount: t.questionCount,
        attempted: t.progress?.attemptedCount ?? 0,
        media: t.coverMedia,
      });
    }
  }
  return {
    chapters: buildIndex(chapters.map((c) => ({ item: c, title: c.title }))),
    topics: buildIndex(topics.map((t) => ({ item: t, title: t.title, context: t.chapterTitle }))),
    resume: topics.filter((t) => t.attempted > 0).slice(0, 8),
  };
}

export function searchTheory(index: TheorySearchIndex, query: string): TheoryResults {
  return {
    chapters: search(index.chapters, query).map((h) => h.item),
    topics: search(index.topics, query).map((h) => h.item),
  };
}

/* ── Righe della lista: gruppi come Airbnb, «Mostra tutti» apre il gruppo sul posto ── */

export type SearchGroup = 'chapters' | 'topics';

export type SearchRow =
  | { type: 'section'; key: string; title: string }
  | { type: 'chapter'; key: string; item: ChapterResult }
  | { type: 'topic'; key: string; item: TopicResult }
  | { type: 'more'; key: string; group: SearchGroup; count: number; label: string };

/** Quante righe per gruppo prima di «Mostra tutti» (board-2: tre temi, poi il bottone). */
export const GROUP_LIMIT = 3;

const plural = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

/**
 * Le righe della lista, con chiavi stabili (la stessa riga resta la stessa fra una lettera e l'altra: niente
 * rimontaggi). Un gruppo vuoto non compare.
 */
export function searchRows(results: TheoryResults, expanded: ReadonlySet<SearchGroup>): SearchRow[] {
  const rows: SearchRow[] = [];
  const group = <T extends ChapterResult | TopicResult>(
    g: SearchGroup,
    title: string,
    items: T[],
    noun: [string, string],
    row: (item: T) => SearchRow,
  ) => {
    if (items.length === 0) return;
    rows.push({ type: 'section', key: `s-${g}`, title });
    const open = expanded.has(g) || items.length <= GROUP_LIMIT;
    for (const item of open ? items : items.slice(0, GROUP_LIMIT)) rows.push(row(item));
    if (!open) {
      rows.push({ type: 'more', key: `m-${g}`, group: g, count: items.length, label: `Mostra tutti i ${items.length} ${noun[1]}` });
    }
  };
  group('chapters', 'Argomenti', results.chapters, ['argomento', 'argomenti'], (item) => ({ type: 'chapter', key: item.key, item }));
  group('topics', 'Temi', results.topics, ['tema', 'temi'], (item) => ({ type: 'topic', key: item.key, item }));
  return rows;
}

/** Riga grigia di un argomento: «7 temi · 433 domande». */
export const chapterLine = (c: ChapterResult) =>
  c.topicCount > 0 ? `${plural(c.topicCount, 'tema', 'temi')} · ${plural(c.questionCount, 'domanda', 'domande')}` : 'Nessun tema';

/** Riga grigia di un tema: «Segnali di obbligo · 64 domande». */
export const topicLine = (t: TopicResult) => `${t.chapterTitle} · ${plural(t.questionCount, 'domanda', 'domande')}`;
