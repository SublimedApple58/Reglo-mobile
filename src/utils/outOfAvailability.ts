import type { OutOfAvailabilityAppointment } from '../types/regloApi';

export type OobGroup = {
  key: string;
  /** Representative appointment (first seat) — for the shared slot/instructor/vehicle. */
  rep: OutOfAvailabilityAppointment;
  /** All underlying appointment ids (one per participant for a group lesson). */
  ids: string[];
  /** Participant count (1 for a normal lesson). */
  count: number;
  isGroupLesson: boolean;
  /** The group lesson id (for a group lesson) — to open its detail / cancel it. */
  groupLessonId: string | null;
  /** Piano 023 L: i posti (uno per allievo) per i nomi nel foglio della scelta. */
  seats: OutOfAvailabilityAppointment[];
};

/**
 * Collapse group-lesson participant appointments into ONE entry: the participants
 * of a single group lesson share the exact same slot (startsAt/endsAt) + instructor
 * + vehicle, so they are one lesson, not N separate "guide fuori disponibilità".
 * Normal lessons stay 1:1. (The API shape has no groupLessonId, so we key on the
 * shared slot — an instructor can't run two group lessons at once on one vehicle.)
 */
export function groupOutOfAvailability(
  items: OutOfAvailabilityAppointment[],
): OobGroup[] {
  const map = new Map<string, OutOfAvailabilityAppointment[]>();
  for (const a of items) {
    const key =
      a.type === 'group_lesson'
        ? `gl|${a.startsAt}|${a.endsAt}|${a.instructorName ?? ''}|${a.vehicleName ?? ''}`
        : `single|${a.id}`;
    const list = map.get(key) ?? [];
    list.push(a);
    map.set(key, list);
  }
  return [...map.entries()]
    .map(([key, list]) => ({
      key,
      rep: list[0],
      ids: list.map((a) => a.id),
      count: list.length,
      isGroupLesson: list[0].type === 'group_lesson',
      groupLessonId: list[0].groupLessonId,
      seats: list,
    }))
    // Piano 023 L: in ordine di tempo (l'elenco si raggruppa per giorno).
    .sort((a, b) => new Date(a.rep.startsAt).getTime() - new Date(b.rep.startsAt).getTime());
}

/**
 * Piano 023 L — le parole dell'elenco e del foglio della scelta. `own` = la guida è di chi guarda (l'istruttore
 * sulle proprie); per il titolare e per le guide dei colleghi il motivo parla dell'istruttore della guida.
 */
export function oobReasonShort(a: OutOfAvailabilityAppointment, own: boolean): string {
  const instr = a.outOfAvailabilityFor.includes('instructor');
  const veh = a.outOfAvailabilityFor.includes('vehicle');
  // Brevi: la riga ha orario e motivo su una riga sola (il nome del veicolo è nel foglio della scelta).
  if (instr && veh) return 'Orario e veicolo non liberi';
  if (instr) return own ? 'Fuori dal tuo orario' : 'Fuori dal suo orario';
  return 'Veicolo non libero';
}

export function oobReasonLong(a: OutOfAvailabilityAppointment, own: boolean): { lead: string; rest: string | null } {
  const instr = a.outOfAvailabilityFor.includes('instructor');
  const veh = a.outOfAvailabilityFor.includes('vehicle');
  const vehicleLine = `${a.vehicleName ?? 'Il veicolo'} non è disponibile in quell’orario.`;
  const who = own ? 'Fuori dal tuo orario.' : `Fuori dall’orario di ${a.instructorName ?? 'chi la fa'}.`;
  if (instr && veh) return { lead: who, rest: vehicleLine };
  if (instr) return { lead: who, rest: null };
  return { lead: vehicleLine, rest: null };
}

/** «Lunedì 22 dicembre» (testata di giorno dell'elenco, intestazione del foglio). */
export function oobDayLabel(iso: string): string {
  const s = new Date(iso).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const pad2 = (n: number) => String(n).padStart(2, '0');
export function oobTimeRange(a: OutOfAvailabilityAppointment): string {
  const s = new Date(a.startsAt);
  const e = new Date(a.endsAt);
  return `${pad2(s.getHours())}:${pad2(s.getMinutes())} – ${pad2(e.getHours())}:${pad2(e.getMinutes())}`;
}

/** Giorno di calendario locale (chiave dei gruppi per giorno). */
export function oobDayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}
