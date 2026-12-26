/**
 * REG-1004 — presenti delle lezioni teoriche: logica pura (testata in
 * `tests/theory/attendance.test.ts`), niente React Native.
 *
 * Ordine dell'elenco del foglio «Presenti», fissato all'apertura (la scelta non
 * lo cambia mai): prima i proposti dal QR del quiz in Aula, poi i presenti già
 * segnati, poi gli allievi in fase Teoria, poi gli altri, i patentati in fondo.
 * Dentro ogni gruppo in ordine di nome (come la web, `components/agenda-v3/theory-attendance.ts`).
 */
import type { StudentTheoryLesson, TheoryLessonAttendance } from '../types/regloApi';
import { pathPhrase } from './license';

export type AttendanceStudent = {
  id: string;
  firstName: string;
  lastName: string;
  licenseCategory?: string | null;
  studentPhase?: string | null;
};

export type AttendancePick = {
  id: string;
  name: string;
  /** Riga grigia: «Dal quiz in aula» per i proposti, altrimenti il percorso. */
  sub: string | null;
};

const fullName = (s: { firstName?: string | null; lastName?: string | null }) =>
  `${s.firstName ?? ''} ${s.lastName ?? ''}`.trim();

const phaseRank = (phase: string | null | undefined) => (phase === 'TEORIA' ? 2 : phase === 'PATENTATO' ? 4 : 3);

export const FROM_QUIZ = 'Dal quiz in aula';

/**
 * L'elenco del foglio e la scelta iniziale. Chi ha una presenza ma non è fra gli
 * allievi dell'agenda (es. archiviato) resta nell'elenco col nome del server,
 * così la PUT non lo toglie a sorpresa.
 */
export function buildAttendancePicks(
  students: ReadonlyArray<AttendanceStudent>,
  attendance: Pick<TheoryLessonAttendance, 'rows'> | null | undefined,
): { picks: AttendancePick[]; selected: string[]; proposedIds: string[] } {
  const rows = attendance?.rows ?? [];
  const statusOf = new Map(rows.map((r) => [r.studentId, r.status]));
  const known = new Set(students.map((s) => s.id));
  const items: Array<AttendancePick & { r: number }> = students.map((s) => {
    const st = statusOf.get(s.id);
    return {
      id: s.id,
      name: fullName(s) || 'Allievo',
      sub: st === 'proposed' ? FROM_QUIZ : s.licenseCategory ? pathPhrase(s.licenseCategory) : null,
      r: st === 'proposed' ? 0 : st === 'present' ? 1 : phaseRank(s.studentPhase),
    };
  });
  for (const row of rows) {
    if (known.has(row.studentId)) continue;
    items.push({
      id: row.studentId,
      name: fullName(row) || row.name || 'Allievo',
      sub: row.status === 'proposed' ? FROM_QUIZ : null,
      r: row.status === 'proposed' ? 0 : 1,
    });
  }
  items.sort((a, b) => a.r - b.r || a.name.localeCompare(b.name, 'it'));
  return {
    picks: items.map(({ r: _r, ...x }) => x),
    // I proposti arrivano già spuntati: il «Salva» li conferma, togliendo la spunta si scartano.
    selected: rows.map((r) => r.studentId),
    proposedIds: rows.filter((r) => r.status === 'proposed').map((r) => r.studentId),
  };
}

/** Il «Salva» serve se la scelta è cambiata o se ci sono proposti da confermare. */
export function attendanceNeedsSave(selected: ReadonlySet<string>, initial: ReadonlyArray<string>, proposedIds: ReadonlyArray<string>): boolean {
  if (proposedIds.some((id) => selected.has(id))) return true;
  if (selected.size !== initial.length) return true;
  return initial.some((id) => !selected.has(id));
}

/** Quanti presenti mostra la riga «Presenti» (i proposti contano solo dopo il «Salva»). */
export const presentCountOf = (a: Pick<TheoryLessonAttendance, 'rows'> | null | undefined) =>
  (a?.rows ?? []).filter((r) => r.status === 'present').length;

const pad2 = (n: number) => String(n).padStart(2, '0');
const hhmm = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** «Martedì 23 dicembre» (anno solo se diverso da quello di `now`). */
export function theoryLessonDay(lesson: Pick<StudentTheoryLesson, 'startsAt'>, now = new Date()): string {
  const d = new Date(lesson.startsAt);
  const sameYear = d.getFullYear() === now.getFullYear();
  return cap(
    d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) }),
  );
}

/** «18:00 – 19:30 · Segnali di pericolo · con Mario Rossi». */
export function theoryLessonLine(lesson: StudentTheoryLesson, opts: { withInstructor?: boolean } = {}): string {
  const parts = [`${hhmm(new Date(lesson.startsAt))} – ${hhmm(new Date(lesson.endsAt))}`];
  const topic = lesson.description?.trim();
  if (topic) parts.push(topic.split('\n')[0]);
  const who = lesson.instructor?.name?.trim();
  if (opts.withInstructor !== false && who) parts.push(`con ${who}`);
  return parts.join(' · ');
}
