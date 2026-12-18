import type { AppointmentEvaluation, GroupLesson, GroupLessonParticipant } from '../types/regloApi';

/**
 * Piano 020 fase 2 — il «foglio del ragazzo» (`home/group-seat`) aperto dal
 * roster di una guida di gruppo. Il roster semina posto e guida; il foglio
 * tiene in attesa presenza, nota e pagellino e li salva con UN «Salva»
 * (come il foglio «Guida» della guida singola, REG-830). Moto e rimozione
 * restano operazioni del roster (scambio con conferma, rimozione con avviso).
 */
export type GroupSeatData = {
  groupLessonId: string;
  lesson: GroupLesson;
  participant: GroupLessonParticipant;
  /** La guida è iniziata: si segnano presenza e pagellino; prima no. */
  started: boolean;
  /** Pagellino del posto letto in anticipo dal roster (niente fetch al tocco). */
  evaluation?: AppointmentEvaluation | null;
  /** Dopo un salvataggio riuscito: rilegge guida e agenda. */
  onChanged: () => Promise<void> | void;
  /** Gruppi moto: apre la scelta della moto del roster (salva da sé, con lo scambio). */
  onPickMoto?: () => void;
  /** Prima della guida: rimuove il posto (avviso nativo del roster). */
  onRemove?: () => void;
};

let _data: GroupSeatData | null = null;
const _listeners = new Set<() => void>();

export const groupSeatStore = {
  set(data: GroupSeatData) {
    _data = data;
    _listeners.forEach((fn) => fn());
  },
  /** Il roster ha riletto la guida (es. moto cambiata): aggiorna il posto aperto. */
  patch(next: Partial<GroupSeatData>) {
    if (!_data) return;
    _data = { ..._data, ...next };
    _listeners.forEach((fn) => fn());
  },
  get(): GroupSeatData | null {
    return _data;
  },
  clear() {
    _data = null;
    _listeners.forEach((fn) => fn());
  },
  subscribe(fn: () => void) {
    _listeners.add(fn);
    return () => {
      _listeners.delete(fn);
    };
  },
};
