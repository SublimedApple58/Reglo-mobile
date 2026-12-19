/**
 * Drives the `home/out-of-availability` modal route — the instructor's "Guide
 * fuori disponibilità" list. The parent (IstruttoreHomeScreen) seeds the current
 * appointments + an onChanged callback; the route runs the cancel/keep actions
 * via regloApi, removes rows locally, and calls onChanged so the home refreshes
 * the banner + agenda. Seed-and-callback, like the other home sheets.
 */
import type { OutOfAvailabilityAppointment } from '../types/regloApi';

export type OutOfAvailData = {
  appointments: OutOfAvailabilityAppointment[];
  /** Called after each action so the home reloads the banner count + agenda. */
  onChanged: () => void;
  /** Open the group-lesson management for a tapped group-lesson card. */
  onOpenGroupLesson?: (groupLessonId: string) => void;
  /**
   * Piano 023 L: il nome di chi guarda quando è un istruttore (le sue guide dicono «tuo orario» e non ripetono il
   * nome); `null` per il titolare puro: ogni riga mostra l'istruttore della guida.
   */
  viewerName?: string | null;
};

/**
 * Piano 023 L — il foglio della scelta («Guida da decidere», `home/out-of-availability-decide`) aperto sopra
 * l'elenco. L'elenco semina la guida e riceve la decisione presa (`onDecided`): chiude la riga con l'animazione
 * della (D) quando torna a fuoco.
 */
import type { OobGroup } from '../utils/outOfAvailability';

export type OobDecideData = {
  group: OobGroup;
  own: boolean;
  /** È l'ultima dell'elenco: deciso questo, si chiudono insieme i due fogli. */
  last: boolean;
  onDecided: (key: string) => void;
  onChanged: () => void;
  onOpenGroupLesson?: (groupLessonId: string) => void;
};

let _decide: OobDecideData | null = null;
export const oobDecideStore = {
  set(data: OobDecideData) {
    _decide = data;
  },
  get(): OobDecideData | null {
    return _decide;
  },
};

let _data: OutOfAvailData | null = null;
const _listeners = new Set<() => void>();

export const outOfAvailStore = {
  set(data: OutOfAvailData) {
    _data = data;
    _listeners.forEach((fn) => fn());
  },
  get(): OutOfAvailData | null {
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
