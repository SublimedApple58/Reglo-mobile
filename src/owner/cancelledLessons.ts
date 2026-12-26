import type { AutoscuolaAppointmentWithRelations } from '../types/regloApi';
import { isAnyExam } from '../utils/examKind';

/**
 * Piano titolare/001 fase 7: guide annullate da sostituire (REG-623), stessa regola dell'agenda web
 * (`reglo/lib/autoscuole/cancelled-lesson-blocks.ts`, copiata qui: il modulo web non si importa dall'app).
 * Un «sostituto» non è un collegamento salvato: è un'altra guida attiva dello stesso istruttore che copre
 * l'orario. Le annullate sovrapposte dello stesso istruttore fanno UN blocco (si mostra la più recente).
 */

type Appt = AutoscuolaAppointmentWithRelations;
export type CancelledBlock = { appointment: Appt; ids: string[]; instructorId: string };

const HOUR = 60 * 60 * 1000;
const ms = (v: string) => new Date(v).getTime();
const endMs = (a: Appt) => (a.endsAt ? ms(a.endsAt) : ms(a.startsAt) + HOUR);
const instructorOf = (a: Appt) => a.instructorId ?? a.instructor?.id ?? null;

/** Annullate dall'allievo o dalla segreteria per colpa della scuola; fuori esami, gruppi e annullamenti d'ufficio. */
function isCandidate(a: Appt) {
  if ((a.status ?? '').toLowerCase() !== 'cancelled') return false;
  if (a.agendaDismissedAt) return false;
  if (isAnyExam(a.type) || a.type === 'group_lesson' || a.groupLessonId) return false;
  if (!instructorOf(a)) return false;
  const studentId = a.student?.id ?? '';
  if (!studentId || studentId.startsWith('exam-empty') || studentId.startsWith('gl-empty')) return false;
  if (a.cancellationKind === 'manual_cancel') return true;
  return a.cancellationKind === 'operational_cancel' && a.cancellationReason === 'school_fault';
}

const occupies = (a: Appt) => (a.status ?? '').toLowerCase() !== 'cancelled' && a.cancellationKind !== 'record_cleanup';
const involves = (a: Appt, id: string) => instructorOf(a) === id || (a.coInstructors ?? []).some((c) => c.id === id);

function isReplaced(c: Appt, all: Appt[]) {
  const id = instructorOf(c);
  if (!id) return false;
  const start = ms(c.startsAt);
  const end = endMs(c);
  return all.some((o) => o.id !== c.id && occupies(o) && involves(o, id) && ms(o.startsAt) < end && endMs(o) > start);
}

/** Blocchi da sostituire, dal più vicino. `now`: quelli già passati non si sostituiscono più. */
export function findCancelledBlocks(all: Appt[], now = Date.now()): CancelledBlock[] {
  const open = all
    .filter((a) => isCandidate(a) && endMs(a) > now && !isReplaced(a, all))
    .sort((a, b) => ms(a.startsAt) - ms(b.startsAt));
  const blocks: Array<CancelledBlock & { end: number }> = [];
  for (const a of open) {
    const instructorId = instructorOf(a)!;
    const group = blocks.find((b) => b.instructorId === instructorId && ms(a.startsAt) < b.end && endMs(a) > ms(b.appointment.startsAt));
    if (!group) {
      blocks.push({ appointment: a, ids: [a.id], instructorId, end: endMs(a) });
      continue;
    }
    group.ids.push(a.id);
    group.end = Math.max(group.end, endMs(a));
    const at = (x: Appt) => (x.cancelledAt ? ms(x.cancelledAt) : 0);
    if (at(a) > at(group.appointment)) group.appointment = a;
  }
  return blocks.map(({ end: _end, ...b }) => b);
}

/** «3 ore prima», «2 giorni prima», «dopo l'inizio» (come il web). */
export function noticeLabel(startsAt: string, cancelledAt: string | null | undefined): string | null {
  if (!cancelledAt) return null;
  const minutes = Math.round((ms(startsAt) - ms(cancelledAt)) / 60_000);
  if (minutes <= 0) return "dopo l'inizio";
  if (minutes < 60) return `${minutes} min prima`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} ${hours === 1 ? 'ora' : 'ore'} prima`;
  return `${Math.floor(hours / 24)} giorni prima`;
}

/** Il limite del web per la nota del giorno. */
export const DAY_NOTE_MAX = 60;
