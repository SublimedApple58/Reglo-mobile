// REG-819 — il foglio «Un orario preciso» delle disponibilità dell'allievo
// legge da qui la settimana com'è adesso e restituisce giorno e orario con
// `onDone` (o `onRemove`). Stesso schema di `publishDayStore`: chi apre il
// foglio pubblica i dati, il foglio li consuma.
import type { StudentRangeRules, StudentRangesByDay, StudentTimeRange } from '../types/regloApi';
import type { DayKey } from '../utils/studentAvailability';
import type { PreciseItem } from '../utils/studentGrid';

export type StudentPreciseStoreData = {
  rules: StudentRangeRules;
  /** La settimana all'apertura: serve per dire se l'orario ci sta. */
  days: StudentRangesByDay;
  /** L'orario che si sta cambiando; null = se ne aggiunge uno. */
  editing: PreciseItem | null;
  onDone: (day: DayKey, range: StudentTimeRange) => void;
  onRemove: () => void;
};

let data: StudentPreciseStoreData | null = null;
const listeners = new Set<() => void>();

export const studentPreciseStore = {
  set(next: StudentPreciseStoreData) {
    data = next;
    listeners.forEach((fn) => fn());
  },
  get(): StudentPreciseStoreData | null {
    return data;
  },
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
};
