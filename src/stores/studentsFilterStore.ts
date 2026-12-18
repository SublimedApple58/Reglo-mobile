import type { AutoscuolaStudentPhase } from '../types/regloApi';

/**
 * Filtro per fase della tab «Allievi» (piano 018, variante A «come Messaggi di Airbnb» scelta da Tiziano il
 * 18/12/2026): titolare e istruttore-titolare, pill «In guida ⌄» col menu nativo. Parte da «In guida». Sta qui
 * (fuori dalla schermata) così, tornando sulla sezione, la scelta resta com'era; si azzera all'uscita dall'account.
 */
export type StudentsPhaseFilter = 'ALL' | AutoscuolaStudentPhase;

/** La fase di partenza. */
export const DEFAULT_PHASE_FILTER: StudentsPhaseFilter = 'PRATICA';

let _phase: StudentsPhaseFilter = DEFAULT_PHASE_FILTER;
const _listeners = new Set<() => void>();
const emit = () => _listeners.forEach((fn) => fn());

export const studentsFilterStore = {
  getPhase(): StudentsPhaseFilter {
    return _phase;
  },
  setPhase(phase: StudentsPhaseFilter) {
    if (phase === _phase) return;
    _phase = phase;
    emit();
  },
  /** All'uscita dall'account: si riparte da «In guida». */
  reset() {
    _phase = DEFAULT_PHASE_FILTER;
    emit();
  },
  subscribe(fn: () => void) {
    _listeners.add(fn);
    return () => {
      _listeners.delete(fn);
    };
  },
};

/** L'allievo rientra nella fase? Senza fase (cache vecchia) conta come «In guida» finché arriva il dato. */
export function inPhase(phase: AutoscuolaStudentPhase | null | undefined, filter: StudentsPhaseFilter) {
  if (filter === 'ALL') return true;
  if (!phase) return filter === 'PRATICA';
  return phase === filter;
}
