import type { TheoryFigureMedia } from '../../types/regloApi';
import { createIndexBuilder, search, type SearchIndex } from './engine';
import { normalize } from './text';

/*
 * Le domande del quiz nella ricerca (piano 027, fase 4, tavola board-2). Arrivano in un unico pacchetto versionato
 * (`GET /api/autoscuole/quiz/ricerca`, contratto nel piano): tuple al posto degli oggetti, figure e spiegazioni una
 * volta sola. Qui niente rete né disco: il pacchetto diventa righe e indice. Si cerca solo nel testo della domanda
 * (l'argomento non conta: «segnali d'obbligo» non deve tirarsi dietro tutte le 433 domande del capitolo).
 */

export type QuizSearchPack = {
  version: string;
  mediaBase: string;
  figures: Record<string, { crop: [number, number, number, number, number, number] | null; composite: boolean }>;
  questions: [id: number, text: string, answer: 0 | 1, chapter: number, topic: string | null, img: string | null, hint: number | null][];
  hints: [id: number, title: string, text: string][];
};

export type QuestionResult = {
  kind: 'question';
  key: string;
  id: number;
  text: string;
  /** Vero = true. */
  answer: boolean;
  chapter: number;
  /** Slug del tema (solo se il tema è visibile all'autoscuola). */
  topic: string | null;
  media: TheoryFigureMedia | null;
  hint: { title: string; text: string } | null;
};

export type QuestionIndex = { index: SearchIndex<QuestionResult>; byId: Map<number, QuestionResult>; version: string };

/** Il pacchetto ha la forma attesa (un file su disco rovinato o una risposta diversa non fanno cadere niente). */
export function isQuizSearchPack(x: unknown): x is QuizSearchPack {
  const p = x as QuizSearchPack | null;
  return !!p && typeof p.version === 'string' && Array.isArray(p.questions) && Array.isArray(p.hints) && typeof p.figures === 'object';
}

/**
 * L'indice, costruito a blocchi: fra un blocco e l'altro `yieldFn` cede il thread (nell'app un `setTimeout(0)`).
 * `cancelled` ferma tutto se nel frattempo è arrivato un pacchetto nuovo o è cambiata l'autoscuola.
 */
export async function buildQuestionIndex(
  pack: QuizSearchPack,
  yieldFn: () => Promise<void> = () => Promise.resolve(),
  cancelled: () => boolean = () => false,
  // 150 domande ≈ 7 ms sul simulatore, ~20 ms su un iPhone 12: una lettera non aspetta mai più di un fotogramma.
  chunk = 150,
): Promise<QuestionIndex | null> {
  const hints = new Map<number, { title: string; text: string }>();
  for (const [id, title, text] of pack.hints) hints.set(id, { title, text });
  const media = new Map<string, TheoryFigureMedia>();
  const mediaOf = (key: string | null): TheoryFigureMedia | null => {
    if (!key) return null;
    let m = media.get(key);
    if (!m) {
      const f = pack.figures[key];
      m = { url: `${pack.mediaBase}${key}`, key, crop: f?.crop ?? null, composite: f?.composite ?? false };
      media.set(key, m);
    }
    return m;
  };
  const b = createIndexBuilder<QuestionResult>();
  const byId = new Map<number, QuestionResult>();
  const qs = pack.questions;
  for (let i = 0; i < qs.length; i += chunk) {
    for (const [id, text, answer, chapter, topic, img, hint] of qs.slice(i, i + chunk)) {
      const item: QuestionResult = {
        kind: 'question',
        key: `q-${id}`,
        id,
        text,
        answer: answer === 1,
        chapter,
        topic,
        media: mediaOf(img),
        hint: hint != null ? hints.get(hint) ?? null : null,
      };
      byId.set(id, item);
      b.add({ item, title: text });
    }
    await yieldFn();
    if (cancelled()) return null;
  }
  return { index: b.finish(), byId, version: pack.version };
}

/**
 * Le domande compaiono dalla terza lettera: «s» ne troverebbe 6.000 (lista inutile, e ordinarle costa qualche
 * decina di ms su un telefono). Argomenti e temi restano dalla prima.
 */
export const QUESTION_MIN_CHARS = 3;
export const questionsSearchable = (query: string) => normalize(query).replace(/[^a-z0-9]/g, '').length >= QUESTION_MIN_CHARS;

/**
 * `focusChapters`: gli argomenti trovati dalla stessa ricerca. Le loro domande (e quindi quelle dei loro temi) vengono
 * prima, nell'ordine del punteggio; poi le altre. «segnali d'obbligo» trova l'argomento «Segnali di obbligo»: le
 * prime domande sono le sue, non quelle dei Segnali di pericolo.
 */
export function searchQuestions(q: QuestionIndex, query: string, focusChapters?: ReadonlySet<number>): QuestionResult[] {
  if (!questionsSearchable(query)) return [];
  const items = search(q.index, query).map((h) => h.item);
  if (!focusChapters || focusChapters.size === 0) return items;
  const first: QuestionResult[] = [];
  const rest: QuestionResult[] = [];
  for (const it of items) (focusChapters.has(it.chapter) ? first : rest).push(it);
  return first.length === 0 || rest.length === 0 ? items : first.concat(rest);
}

/** Riga grigia di una domanda (board-2): «Falso · Segnali di obbligo». */
export const questionLine = (answer: boolean, chapterTitle: string | null) =>
  chapterTitle ? `${answer ? 'Vero' : 'Falso'} · ${chapterTitle}` : answer ? 'Vero' : 'Falso';
