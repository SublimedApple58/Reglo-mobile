import type { LessonEditedData } from '../types/notifications';

const FIELD_ORDER = ['presence', 'payment', 'evaluation', 'notes', 'types'] as const;
const FIELD_WORD: Record<(typeof FIELD_ORDER)[number], string> = {
  presence: 'presenza',
  payment: 'pagamento',
  evaluation: 'pagellino',
  notes: 'nota',
  types: 'tipo di guida',
};

const joinWords = (words: string[]) =>
  words.length <= 1 ? words[0] ?? '' : `${words.slice(0, -1).join(', ')} e ${words[words.length - 1]}`;

/** «gio 5 nov, 02:31» */
const when = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const day = d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
  const time = d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  return `${day}, ${time}`;
};

/**
 * REG-830: il testo della riga «Guida di … modificata», lo stesso della push
 * (`lessonEditedText` nel backend, `lib/autoscuole/lesson-sheet-text.ts`).
 */
export function lessonEditedBody(data: LessonEditedData): string {
  const fields = FIELD_ORDER.filter((f) => data.fields.includes(f));
  const at = when(data.startsAt);
  // REG-832: segnalazioni Road corrette a guida finita (campo `road`).
  if (data.fields.includes('road')) return `${data.actorName} ha modificato le segnalazioni della guida di ${at}.`;
  if (fields.length === 1) {
    if (fields[0] === 'presence' && data.presence) {
      const first = data.studentName.trim().split(/\s+/)[0] || data.studentName;
      return `${data.actorName} ha segnato ${first} ${data.presence === 'no_show' ? 'assente' : 'presente'} alla guida di ${at}.`;
    }
    if (fields[0] === 'evaluation') return `${data.actorName} ha compilato il pagellino della guida di ${at}.`;
  }
  const what = joinWords(fields.map((f) => FIELD_WORD[f]));
  return what ? `${data.actorName} ha cambiato ${what} della guida di ${at}.` : `${data.actorName} ha modificato la guida di ${at}.`;
}
