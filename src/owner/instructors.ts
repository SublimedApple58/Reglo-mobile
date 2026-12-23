import type { InstructorAbsenceBlock } from '../types/regloApi';

/**
 * Piano titolare/001 fase 2: aiuti comuni a «Istruttori», scheda istruttore e «Ore di guida del team».
 */

const pad = (n: number) => String(n).padStart(2, '0');
export const isoOfDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d: Date, n: number) => { const c = new Date(d); c.setDate(c.getDate() + n); return c; };
const MONTHS = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
const MONTHS_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

const fmtShort = (iso: string) => {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS_SHORT[m - 1]}`;
};

export function periodPresets() {
  const today = new Date();
  const dow = (today.getDay() + 6) % 7;
  const monday = addDays(today, -dow);
  return {
    week: { from: isoOfDate(monday), to: isoOfDate(addDays(monday, 6)) },
    month: {
      from: isoOfDate(new Date(today.getFullYear(), today.getMonth(), 1)),
      to: isoOfDate(new Date(today.getFullYear(), today.getMonth() + 1, 0)),
    },
    last30: { from: isoOfDate(addDays(today, -29)), to: isoOfDate(today) },
  };
}

export function periodLabel(from: string, to: string): string {
  const p = periodPresets();
  if (from === p.week.from && to === p.week.to) return 'Questa settimana';
  if (from === p.month.from && to === p.month.to) return `${MONTHS[Number(from.slice(5, 7)) - 1]} ${from.slice(0, 4)}`;
  if (from === p.last30.from && to === p.last30.to) return 'Ultimi 30 giorni';
  if (from === to) return fmtShort(from);
  return `${fmtShort(from)} – ${fmtShort(to)}`;
}

/** «3h 30m», «45m», «6h» (come «Ore di guida»). */
export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/** Numero protagonista: «11 h 30», «45 min», «6 h». */
export function heroParts(minutes: number): { value: string; unit: string } {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return { value: String(m), unit: 'min' };
  if (m === 0) return { value: String(h), unit: 'h' };
  return { value: String(h), unit: `h ${pad(m)}` };
}

const dayKey = (iso: string) => isoOfDate(new Date(iso));
const dayLabel = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
};
/** Il giorno in cui finisce un blocco: una fine a mezzanotte appartiene al giorno prima. */
const endIso = (iso: string) => new Date(new Date(iso).getTime() - 1).toISOString();

export type AbsenceNow = { kind: 'sick_leave' | 'ferie'; current: boolean; from: string; to: string };

/**
 * La prossima assenza (o quella in corso) di un istruttore: i blocchi sono giornalieri, quelli contigui fanno un
 * periodo solo. Null se non ce ne sono da oggi in avanti.
 */
export function nextAbsence(blocks: InstructorAbsenceBlock[], instructorId: string, now = new Date()): AbsenceNow | null {
  const mine = blocks
    .filter((b) => b.instructorId === instructorId && new Date(b.endsAt).getTime() > now.getTime())
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  if (!mine.length) return null;
  const first = mine[0];
  let end = first.endsAt;
  for (const b of mine.slice(1)) {
    if (b.reason !== first.reason) break;
    // Contiguo = il giorno dopo la fine (o lo stesso giorno).
    const next = isoOfDate(addDays(new Date(endIso(end)), 1));
    const start = dayKey(b.startsAt);
    if (start !== next && start !== dayKey(endIso(end))) break;
    end = b.endsAt;
  }
  return { kind: first.reason, current: new Date(first.startsAt).getTime() <= now.getTime(), from: first.startsAt, to: endIso(end) };
}

/** «In malattia fino al 27 dic», «In ferie dal 2 al 6 gen», «Malattia il 3 gen». */
export function absenceText(a: AbsenceNow): string {
  const what = a.kind === 'ferie' ? 'ferie' : 'malattia';
  const sameDay = dayKey(a.from) === dayKey(a.to);
  if (a.current) {
    return sameDay ? `In ${what} oggi` : `In ${what} fino al ${dayLabel(a.to)}`;
  }
  const cap = what.charAt(0).toUpperCase() + what.slice(1);
  return sameDay ? `${cap} il ${dayLabel(a.from)}` : `${cap} dal ${dayLabel(a.from)} al ${dayLabel(a.to)}`;
}
