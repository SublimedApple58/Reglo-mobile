import type { AutoscuolaAppointmentWithRelations } from '../types/regloApi';

/**
 * Drives the `home/reschedule-lesson` formSheet ("Sposta guida"). The route owns
 * the date/time drafts + the reschedule API call; the parent provides the lesson
 * and success/error callbacks (toast + refresh of the open manage-lesson sheet).
 */
export type RescheduleData = {
  /** Basta l'orario: id, inizio e fine (la guida di gruppo passa il suo contenitore). */
  lesson: Pick<AutoscuolaAppointmentWithRelations, 'id' | 'startsAt' | 'endsAt'>;
  onSuccess: (newStartsAt: string) => void;
  onError: (message: string) => void;
  /**
   * Piano 022 (guida di gruppo, Tiziano 19/12/2026): invio al posto di `rescheduleAppointment`.
   * Il foglio resta lo stesso, cambia solo chi scrive (`updateGroupLesson` sposta tutti gli iscritti).
   */
  submit?: (startsAt: string, endsAt: string) => Promise<unknown>;
  /** Durate proposte (minuti): se c'è, il foglio mostra anche la riga «Durata» (guida di gruppo). */
  durations?: number[];
  /** Riga grigia sotto le righe, es. «I 3 iscritti riceveranno un avviso.». */
  note?: string;
  /** Titolo e CTA, se diversi da «Sposta guida» / «Sposta la guida». */
  title?: string;
  cta?: string;
};

let _data: RescheduleData | null = null;
const _listeners = new Set<() => void>();

export const rescheduleStore = {
  set(data: RescheduleData) {
    _data = data;
    _listeners.forEach((fn) => fn());
  },
  get(): RescheduleData | null {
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
