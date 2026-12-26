import type { MessageChannel, MessageChannelKey, SchoolSettings } from './schoolSettings';

/** Quando parte un promemoria (i soli messaggi che hanno un «quando»). */
export type WhenKind = 'student-minutes' | 'instructor-minutes' | 'morning' | 'day-before' | 'two-days-before';

export type SchoolMessage = {
  key: MessageChannelKey;
  title: string;
  /** Riga corta sotto il titolo del foglio. */
  lead: string;
  /** Coda del riassunto della riga («quando succede»). */
  note?: string;
  reminder?: boolean;
  when?: WhenKind;
};

/** Stessi messaggi e testi di Impostazioni › Promemoria e notifiche del web. */
export const STUDENT_REMINDERS: SchoolMessage[] = [
  { key: 'appointment_reminder_student', title: 'Prima della guida', lead: "Il promemoria all'allievo prima di ogni guida.", reminder: true, when: 'student-minutes' },
  { key: 'morning_reminder_student', title: 'La mattina della guida', lead: "Il promemoria all'allievo la mattina della guida.", reminder: true, when: 'morning' },
  { key: 'day_before_reminder_student', title: 'Il giorno prima', lead: "Il promemoria all'allievo il giorno prima della guida.", reminder: true, when: 'day-before' },
  { key: 'two_days_before_reminder_student', title: 'Due giorni prima', lead: "Il promemoria all'allievo due giorni prima della guida.", reminder: true, when: 'two-days-before' },
];
export const STUDENT_NOTICES: SchoolMessage[] = [
  { key: 'appointment_created', title: 'Guida fissata', lead: 'Più guide fissate di fila arrivano in un messaggio solo.' },
  { key: 'appointment_cancelled', title: 'Guida annullata', lead: "L'avviso all'allievo quando una sua guida viene annullata." },
  { key: 'appointment_rescheduled', title: 'Guida spostata', lead: 'Anche negli scambi di guida tra due allievi.', note: 'anche negli scambi' },
  { key: 'appointment_location_changed', title: 'Cambio di luogo', lead: "L'avviso all'allievo quando cambia il luogo della guida." },
  { key: 'exam_scheduled', title: 'Esame fissato', lead: "L'avviso all'allievo quando gli viene fissato l'esame." },
];
export const INSTRUCTOR_MESSAGES: SchoolMessage[] = [
  { key: 'appointment_reminder_instructor', title: 'Prima della guida', lead: "Il promemoria all'istruttore prima di ogni sua guida.", reminder: true, when: 'instructor-minutes' },
  { key: 'student_booked', title: 'Nuova prenotazione', lead: "Quando un suo allievo prenota una guida dall'app.", note: "quando un suo allievo prenota" },
  { key: 'appointment_rescheduled_instructor', title: 'Guida spostata', lead: 'Quando la segreteria sposta una sua guida.' },
  { key: 'appointment_cancelled_instructor', title: 'Guida annullata', lead: 'Quando un allievo si ritira da una sua guida di gruppo.' },
  { key: 'weekly_absence', title: 'Assenza settimanale', lead: 'Quando un suo allievo dichiara che salta una settimana.' },
];
export const ALL_MESSAGES = [...STUDENT_REMINDERS, ...STUDENT_NOTICES, ...INSTRUCTOR_MESSAGES];

export const CHANNEL_ORDER: MessageChannel[] = ['push', 'whatsapp', 'email'];
const CHANNEL_WORD: Record<MessageChannel, string> = { push: 'app', whatsapp: 'WhatsApp', email: 'email' };

/** «app», «app ed email», «app, WhatsApp ed email». */
export function channelsText(channels: readonly MessageChannel[]) {
  const words = CHANNEL_ORDER.filter((c) => channels.includes(c)).map((c) => CHANNEL_WORD[c]);
  if (words.length <= 1) return words[0] ?? '';
  const last = words[words.length - 1];
  return `${words.slice(0, -1).join(', ')} ${/^[eE]/.test(last) ? 'ed' : 'e'} ${last}`;
}

export const channelsOf = (s: SchoolSettings | undefined, key: MessageChannelKey): MessageChannel[] =>
  (s?.messageChannels?.[key] ?? []).filter((c): c is MessageChannel => c === 'push' || c === 'whatsapp' || c === 'email');

export function whenValue(s: SchoolSettings | undefined, kind: WhenKind | undefined) {
  if (kind === 'student-minutes') return { minutes: Number(s?.studentReminderMinutes) || 60, time: '' };
  if (kind === 'instructor-minutes') return { minutes: Number(s?.instructorReminderMinutes) || 60, time: '' };
  if (kind === 'morning') return { minutes: 0, time: s?.studentReminderMorningTime ?? '08:00' };
  if (kind === 'day-before') return { minutes: 0, time: s?.studentReminderDayBeforeTime ?? '18:00' };
  if (kind === 'two-days-before') return { minutes: 0, time: s?.studentReminderTwoDaysBeforeTime ?? '19:00' };
  return { minutes: 0, time: '' };
}

export const minutesText = (m: number) => (m >= 60 ? (m === 60 ? "Un'ora prima" : `${m / 60} ore prima`) : `${m} minuti prima`);

export function messageSummary(s: SchoolSettings | undefined, m: SchoolMessage) {
  const channels = channelsOf(s, m.key);
  if (!channels.length) return 'Spento';
  const ch = channelsText(channels);
  let head: string;
  if (m.when) {
    const w = whenValue(s, m.when);
    const when = m.when === 'student-minutes' || m.when === 'instructor-minutes' ? minutesText(w.minutes).toLowerCase() : `alle ${w.time}`;
    head = `${when.charAt(0).toUpperCase() + when.slice(1)} · ${ch}`;
  } else {
    head = ch.charAt(0).toUpperCase() + ch.slice(1);
  }
  return m.note ? `${head} · ${m.note}` : head;
}
