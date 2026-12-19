import type { Href } from 'expo-router';

/**
 * Come si parte con una prova (piano 014). La pagina della domanda si apre SUBITO (push) con lo skeleton e
 * avvia la sessione dietro: il tocco non aspetta mai la rete.
 */
export type QuizStart =
  | { kind: 'exam'; schedaId: string; n: number }
  | { kind: 'scheda'; schedaId: string; n: number; chapterId: string; chapter: string }
  | { kind: 'practice' }
  | { kind: 'review' }
  | { kind: 'chapter'; chapterId: string; chapter: string }
  /** Quiz del tema (piano 025 §2.7): `chapter` è il numero dell'argomento (stringa, viaggia nei parametri). */
  | { kind: 'topic'; topicId: string; chapter: string; slug: string; title: string };

export const quizSessionHref = (start: QuizStart): Href =>
  ({ pathname: '/(tabs)/home/quiz-session', params: start as unknown as Record<string, string> }) as Href;

export const quizChapterHref = (chapterId: string): Href =>
  ({ pathname: '/(tabs)/home/scheda-grid', params: { chapterId } }) as Href;

export const QUIZ_EXAM_HREF = '/(tabs)/home/exam-schede' as Href;
export const QUIZ_TOPICS_HREF = '/(tabs)/home/topic-list' as Href;

/** Un tema di teoria (piano 025): il titolo viaggia nel link, così la pagina lo mostra dal primo fotogramma. */
export const theoryTopicHref = (chapter: number, slug: string, title?: string): Href =>
  ({ pathname: '/(tabs)/home/teoria-tema', params: { chapter: String(chapter), slug, ...(title ? { title } : {}) } }) as Href;

export const quizResultHref = (sessionId: string): Href =>
  ({ pathname: '/(tabs)/home/quiz-results', params: { sessionId } }) as Href;

/** «Ripassa il tema» (piano 025 §2.6): la lezione in un form sheet, aperto da un altro foglio. */
export const theoryReviewHref = (chapter: number, slug: string, title?: string): Href =>
  ({ pathname: '/(tabs)/home/teoria-ripasso', params: { chapter: String(chapter), slug, ...(title ? { title } : {}) } }) as Href;
