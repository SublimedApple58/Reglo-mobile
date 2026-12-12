import type { StudentEvaluationLevels, StudentEvaluationPoint } from '../utils/evaluationSheet';

/**
 * Seed del foglio «Pagellino» del dettaglio allievo (v2, 12/12/2026): il
 * livello per voce e lo storico dei voti. La scheda calcola e ripubblica a
 * ogni ricarica, il foglio disegna (stesso pattern degli altri fogli).
 */
export type StudentPagellinoData = {
  levels: StudentEvaluationLevels;
  history: Map<string, StudentEvaluationPoint[]>;
};

let _data: StudentPagellinoData | null = null;
const _listeners = new Set<() => void>();

export const studentPagellinoStore = {
  set(data: StudentPagellinoData) {
    _data = data;
    _listeners.forEach((fn) => fn());
  },
  get(): StudentPagellinoData | null {
    return _data;
  },
  subscribe(fn: () => void) {
    _listeners.add(fn);
    return () => {
      _listeners.delete(fn);
    };
  },
};
