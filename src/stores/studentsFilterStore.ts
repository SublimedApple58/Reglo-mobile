import type { AutoscuolaStudentPhase } from '../types/regloApi';

/**
 * Filtro per fase della tab «Allievi» (piano 018 fase 5b, variante B scelta da Tiziano il 18/12/2026): titolare e
 * istruttore-titolare. Parte da «In guida»; il puntino sul tondo dei filtri c'è solo quando la fase è un'altra e
 * «Cancella tutto» riporta a «In guida». Sta qui (fuori dalla schermata) così, tornando sulla sezione, la scelta
 * resta com'era. Il foglio `notes/filters` legge da qui i numeri per «Mostra N allievi».
 */
export type StudentsPhaseFilter = 'ALL' | AutoscuolaStudentPhase;

/** La fase di partenza (e quella a cui riporta «Cancella tutto»). */
export const DEFAULT_PHASE_FILTER: StudentsPhaseFilter = 'PRATICA';

export type StudentsFilterSeed = {
  /** Quanti allievi si vedrebbero per ogni fase, nella scheda di adesso («I miei» o «Tutti»). */
  counts: Record<StudentsPhaseFilter, number>;
};

let _phase: StudentsPhaseFilter = DEFAULT_PHASE_FILTER;
let _seed: StudentsFilterSeed | null = null;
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
  getSeed(): StudentsFilterSeed | null {
    return _seed;
  },
  setSeed(seed: StudentsFilterSeed) {
    _seed = seed;
    emit();
  },
  /** All'uscita dall'account: si riparte da «In guida». */
  reset() {
    _phase = DEFAULT_PHASE_FILTER;
    _seed = null;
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
