import type { AutoscuolaAppointmentWithRelations, RoadStudentItem } from '../types/regloApi';

/**
 * Seed del foglio «Tutte le guide» del dettaglio allievo (29/10/2026): la
 * scheda mostra solo le ultime 5, qui c'è l'elenco intero. Stesso pattern
 * seed-and-callback degli altri fogli nativi: la scheda tiene dati e chiamate
 * e ripubblica il seed a ogni ricarica, il foglio disegna.
 */
export type LessonHistoryData = {
  studentName: string | null;
  /** Prossime guide, dalla più vicina. */
  upcoming: AutoscuolaAppointmentWithRelations[];
  /** Storico (già svolte, senza le assenze), dalla più recente. */
  past: AutoscuolaAppointmentWithRelations[];
  /** Non svolte (assenze + annullate dall'allievo), a parte (24/12/2026): mai sommate allo storico (`kind=missed`). */
  missed: AutoscuolaAppointmentWithRelations[];
  /** REG-828: le guide da pagare, dalla più recente (`kind=unpaid`). */
  unpaid: AutoscuolaAppointmentWithRelations[];
  roadByLesson: Map<string, RoadStudentItem>;
  /** Pagamento manuale dell'autoscuola: la riga dice «Da pagare» solo così. */
  manualMode: boolean;
  /** REG-825: il tocco sulla riga apre il foglio «Guida». */
  onOpen: (appt: AutoscuolaAppointmentWithRelations) => void;
};

let _data: LessonHistoryData | null = null;
const _listeners = new Set<() => void>();

export const lessonHistoryStore = {
  set(data: LessonHistoryData) {
    _data = data;
    _listeners.forEach((fn) => fn());
  },
  get(): LessonHistoryData | null {
    return _data;
  },
  subscribe(fn: () => void) {
    _listeners.add(fn);
    return () => {
      _listeners.delete(fn);
    };
  },
};
