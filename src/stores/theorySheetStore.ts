import type { TheoryBlock, TheorySource, TheorySourceQuote } from '../types/regloApi';

/**
 * Cosa mostrano i fogli della teoria (piano 025 §2.3–2.4): chi li apre li semina prima del push, il foglio li legge
 * una volta al montaggio (come `quizHintStore`). Due posti separati: dal foglio di un segnale si può aprire Fonti.
 */
export type TheorySignSheetData = Extract<TheoryBlock, { type: 'sign' }>;
export type TheorySourcesSheetData = {
  quotes: TheorySourceQuote[];
  sources: TheorySource[];
  /** Aperto dal riferimento di una regola: scorre fino a quella citazione. */
  focus?: { sourceId: string; ref: string } | null;
};

let sign: TheorySignSheetData | null = null;
let sources: TheorySourcesSheetData | null = null;

export const theorySheetStore = {
  setSign(data: TheorySignSheetData) {
    sign = data;
  },
  getSign: () => sign,
  setSources(data: TheorySourcesSheetData) {
    sources = data;
  },
  getSources: () => sources,
};
