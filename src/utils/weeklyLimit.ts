/**
 * REG-782 — il limite settimanale a guide o a ore (minuti), lato app.
 * Gli spazi tra numero e unità sono indivisibili: «1 ora e 30» non va mai a capo a metà.
 */
import { formatDrivingTime } from './date';

const NBSP = ' ';

export type WeeklyLimitUnit = 'lessons' | 'minutes';

export const WEEKLY_LIMIT_MINUTES_DEFAULT = 240;
/** Stepper a mezz'ore: da 30 minuti a 50 ore (come il web: 30–3000 minuti). */
export const WEEKLY_LIMIT_HALF_HOURS_MIN = 1;
export const WEEKLY_LIMIT_HALF_HOURS_MAX = 100;

/** «1 ora e 30», «3 ore», «45 minuti». */
export function formatDrivingMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}${NBSP}minuti`;
  const hours = h === 1 ? `1${NBSP}ora` : `${h}${NBSP}ore`;
  return m ? `${hours}${NBSP}e${NBSP}${m}` : hours;
}

/** Valore compatto dello stepper: «4 h 30», «4 h». */
export function formatHalfHours(halfHours: number): string {
  const minutes = halfHours * 30;
  const h = Math.floor(minutes / 60);
  return minutes % 60 ? `${h}${NBSP}h${NBSP}30` : `${h}${NBSP}h`;
}

/* ── Settimane piene (calendario di prenotazione dell'allievo) ───────────── */

/**
 * Il limite e le settimane già occupate, da `date-availability`
 * (`weeklyLimit`). Le chiavi di `weeks` sono il lunedì «YYYY-MM-DD»;
 * `full` = il server rifiuterebbe un'altra guida in quella settimana.
 */
export type WeeklyLimitWeeks = {
  unit: WeeklyLimitUnit;
  lessons: number;
  minutes: number;
  weeks: Record<string, { lessons: number; minutes: number; full: boolean }>;
};

const MONTHS = [
  'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
  'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
];
const WEEKDAYS = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];

/** Lunedì (00:00, ora del telefono) della settimana di `date`. */
export function mondayOf(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Chiave della settimana di `date`, come la manda il server. */
export const weekKeyOf = (date: Date) => dayKey(mondayOf(date));

/** La settimana di `date` se è piena, altrimenti `null`. */
export function fullWeekOf(weekly: WeeklyLimitWeeks | null | undefined, date: Date) {
  const week = weekly?.weeks[weekKeyOf(date)];
  return week?.full ? week : null;
}

/** «2 guide», «una guida», «4 ore di guida»: quanto c'è già in quella settimana. */
function usageWords(weekly: WeeklyLimitWeeks, week: { lessons: number; minutes: number }): string {
  if (weekly.unit === 'minutes') return `${formatDrivingMinutes(week.minutes)} di guida`;
  return week.lessons === 1 ? 'una guida' : `${week.lessons}${NBSP}guide`;
}

const dayMonth = (d: Date) => `${d.getDate()}${NBSP}${MONTHS[d.getMonth()]}`;

/**
 * La riga sopra il calendario e nel foglio «Prenota» quando il giorno scelto
 * cade in una settimana piena: dice il perché e da quando si può.
 * «Questa settimana hai già 2 guide, il massimo. Scegli un giorno dal 7 dicembre.»
 */
export function fullWeekLine(weekly: WeeklyLimitWeeks, date: Date, today = new Date()): string | null {
  const week = fullWeekOf(weekly, date);
  if (!week) return null;
  const monday = mondayOf(date);
  // Il primo lunedì dopo, saltando le settimane piene di fila.
  const next = new Date(monday);
  do next.setDate(next.getDate() + 7);
  while (weekly.weeks[dayKey(next)]?.full);
  const when = monday.getTime() === mondayOf(today).getTime() ? 'Questa settimana' : `Nella settimana del ${dayMonth(monday)}`;
  return `${when} hai già ${usageWords(weekly, week)}, il massimo. Scegli un giorno dal ${dayMonth(next)}.`;
}

/**
 * Il Foglio di notizia quando il server rifiuta la prenotazione per il limite
 * (`WEEKLY_LIMIT_REACHED`): il conteggio vero se lo conosciamo, sennò il limite.
 */
export function fullWeekNews(
  weekly: WeeklyLimitWeeks | null | undefined,
  date: Date,
  today = new Date(),
): { title: string; line: string } {
  const monday = mondayOf(date);
  const sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);
  const range = `tra ${WEEKDAYS[1]} ${dayMonth(monday)} e ${WEEKDAYS[0]} ${dayMonth(sunday)}`;
  const week = weekly?.weeks[weekKeyOf(date)];
  // «Contano anche quelle già fatte» solo se la settimana è già cominciata.
  const started = monday.getTime() <= today.getTime();
  // Il conteggio si dice solo se è quello che ha fatto scattare il limite
  // (`full`): con un dato vecchio direbbe un numero sotto il massimo.
  const line = weekly && week?.full
    ? `Hai già ${usageWords(weekly, week)} ${range}.${started ? ' Contano anche quelle già fatte.' : ''}`
    : `Hai già raggiunto il limite ${range}.${started ? ' Contano anche le guide già fatte.' : ''}`;
  return { title: 'Settimana al completo', line };
}

/**
 * La frase della home sulla settimana: conta anche le guide già fatte, così
 * un eventuale «Settimana al completo» non sembra inventato (Tiziano 30/11).
 * `done` = guide della settimana già iniziate, `ahead` = quelle ancora da fare
 * (in ordine); `null` se in settimana non c'è nessuna guida.
 * `minutes` = minuti di tutte quelle guide: con più di una guida le ore stanno
 * accanto al numero, «guidi 3 volte · 4 h 30» (REG-839). Con una guida sola
 * no: sarebbe la sua durata, e la frase non ne ha bisogno.
 */
export function weekMood(done: number, ahead: Date[], now = new Date(), minutes = 0): string | null {
  const total = done + ahead.length;
  if (!total) return null;
  const time = minutes > 0 ? ` · ${formatDrivingTime(minutes).replace(/ /g, NBSP)}` : '';
  const count = (n: number) => (n === 1 ? 'una' : String(n));
  if (!done) {
    return total === 1
      ? 'Questa settimana hai una guida. Buona strada!'
      : `Questa settimana guidi ${total} volte${time}. Bel ritmo!`;
  }
  if (!ahead.length) {
    return done === 1 ? 'Questa settimana hai già fatto una guida.' : `Questa settimana hai già fatto ${done}${NBSP}guide${time}.`;
  }
  const doneWords = done === 1 ? 'una fatta' : `${done} fatte`;
  let rest: string;
  if (ahead.length === 1) {
    const d = ahead[0];
    const sameDay = d.toDateString() === now.toDateString();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    rest = sameDay ? `una${NBSP}oggi` : d.toDateString() === tomorrow.toDateString() ? `una${NBSP}domani` : `una${NBSP}${WEEKDAYS[d.getDay()]}`;
  } else {
    rest = `${count(ahead.length)} da fare`;
  }
  return `Questa settimana hai ${total}${NBSP}guide${time}: ${doneWords} e ${rest}.`;
}
