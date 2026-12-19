import { regloApi } from '../services/regloApi';
import type { AutoscuolaInstructor, AutoscuolaVehicle, GroupLesson } from '../types/regloApi';

/**
 * Piano 022 K: la forma del foglio prima dei dati, presa dall'Agenda (che ha già i posti della guida): così lo
 * skeleton ha le righe e la CTA del foglio vero, passato o futuro, e il foglio non cambia altezza all'arrivo.
 */
export type GroupLessonManageHint = {
  startsAt: string;
  endsAt: string | null;
  moto: boolean;
  /** Posti ancora da segnare (guida iniziata): c'è la CTA «Segna le presenze». */
  toMark: number;
};

/**
 * Piano 022 K: una sola richiesta per guida, partita al tocco PRIMA della navigazione e condivisa col foglio;
 * l'ultima risposta resta in memoria, così riaprendo la guida i dati sono subito a schermo (poi si aggiornano).
 */
const _cache = new Map<string, GroupLesson>();
const _inflight = new Map<string, Promise<GroupLesson | null>>();

export function cachedGroupLesson(id: string): GroupLesson | null {
  return _cache.get(id) ?? null;
}

export function fetchGroupLesson(id: string, fresh = false): Promise<GroupLesson | null> {
  const running = _inflight.get(id);
  if (running && !fresh) return running;
  const p = regloApi
    .getGroupLesson(id)
    .then((res) => {
      if (res) _cache.set(id, res);
      return res ?? null;
    })
    .finally(() => {
      if (_inflight.get(id) === p) _inflight.delete(id);
    });
  _inflight.set(id, p);
  return p;
}

/**
 * Drives the `home/manage-group-lesson` page sheet (instructor "Gestisci guida
 * di gruppo") and its `home/manage-group-lesson-participants` roster form sheet.
 *
 * Seed-and-callback: the parent screen (IstruttoreHomeScreen) publishes the
 * group lesson id, the instructor/vehicle lists (for the pickers) and the
 * vehicles-enabled flag, plus an `onChanged` (refresh agenda) and `onClosed`
 * callback. The modal route loads the full `GroupLesson` detail itself via
 * `regloApi.getGroupLesson` and re-loads after every mutation.
 */
export type GroupLessonManageData = {
  groupLessonId: string;
  instructors: AutoscuolaInstructor[];
  vehicles: AutoscuolaVehicle[];
  vehiclesEnabled: boolean;
  /** Called after any successful mutation (refresh the agenda). */
  onChanged: () => void;
  /** Called when the main route is dismissed (popped). */
  onClosed?: () => void;
  /** Owner/titolare view-only: nessuna azione mutante (roster, istruttore, veicolo, sposta, annulla). */
  readOnly?: boolean;
  /** Piano 022 K: forma del foglio dall'Agenda (assente = si suppone una guida futura in auto). */
  hint?: GroupLessonManageHint | null;
};

let _data: GroupLessonManageData | null = null;
const _listeners = new Set<() => void>();

export const groupLessonManageStore = {
  set(data: GroupLessonManageData) {
    _data = data;
    _listeners.forEach((fn) => fn());
  },
  get(): GroupLessonManageData | null {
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
