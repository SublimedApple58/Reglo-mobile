import type { QuizTheoryTopicRef } from '../types/regloApi';

type QuizHintData = {
  title: string;
  descriptionHtml: string;
  /** Dal riepilogo dei risultati: la domanda sbagliata intera. */
  question?: string;
  imageUrl?: string | null;
  correctAnswer?: boolean;
  /** «Ripassa il tema» (piano 025 §2.6): il tema della domanda, se c'è. */
  theoryTopic?: QuizTheoryTopicRef | null;
};

let _data: QuizHintData | null = null;
const _listeners = new Set<() => void>();

export const quizHintStore = {
  set(data: QuizHintData) {
    _data = data;
    _listeners.forEach((fn) => fn());
  },
  get(): QuizHintData | null {
    return _data;
  },
  clear() {
    _data = null;
  },
  subscribe(fn: () => void) {
    _listeners.add(fn);
    return () => {
      _listeners.delete(fn);
    };
  },
};
