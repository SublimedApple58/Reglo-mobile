import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FROM_QUIZ,
  attendanceNeedsSave,
  buildAttendancePicks,
  presentCountOf,
  theoryLessonLine,
} from '../../src/utils/theoryAttendance';
import type { TheoryLessonAttendanceRow } from '../../src/types/regloApi';

const st = (id: string, firstName: string, lastName: string, studentPhase: string, licenseCategory: string | null = 'B') => ({
  id,
  firstName,
  lastName,
  studentPhase,
  licenseCategory,
});

const row = (studentId: string, status: 'present' | 'proposed', name = 'X'): TheoryLessonAttendanceRow => ({
  studentId,
  name,
  firstName: null,
  lastName: null,
  status,
  source: status === 'proposed' ? 'aula_qr' : 'manual',
  markedBy: null,
  markedAt: null,
});

const students = [
  st('p', 'Paolo', 'Patentato', 'PATENTATO'),
  st('a', 'Anna', 'Pratica', 'PRATICA'),
  st('t', 'Tea', 'Teoria', 'TEORIA'),
  st('z', 'Zeno', 'Teoria', 'TEORIA'),
  st('q', 'Quinto', 'Dalquiz', 'PRATICA'),
  st('m', 'Marta', 'Presente', 'PRATICA'),
];

test('ordine: proposti, presenti, fase Teoria, altri, patentati in fondo', () => {
  const { picks } = buildAttendancePicks(students, { rows: [row('m', 'present'), row('q', 'proposed')] });
  assert.deepEqual(picks.map((p) => p.id), ['q', 'm', 't', 'z', 'a', 'p']);
});

test('i proposti arrivano già spuntati e dicono «Dal quiz in aula»', () => {
  const r = buildAttendancePicks(students, { rows: [row('m', 'present'), row('q', 'proposed')] });
  assert.deepEqual([...r.selected].sort(), ['m', 'q']);
  assert.deepEqual(r.proposedIds, ['q']);
  assert.equal(r.picks[0].sub, FROM_QUIZ);
  assert.equal(r.picks.find((p) => p.id === 't')?.sub, 'Patente B');
});

test('chi è presente ma non è fra gli allievi dell\'agenda resta in elenco (la PUT non lo toglie)', () => {
  const r = buildAttendancePicks(students, { rows: [row('x', 'present', 'Ex Allievo')] });
  assert.equal(r.picks[0].id, 'x');
  assert.equal(r.picks[0].name, 'Ex Allievo');
  assert.deepEqual(r.selected, ['x']);
});

test('«Salva» acceso solo se la scelta cambia o se ci sono proposti da confermare', () => {
  assert.equal(attendanceNeedsSave(new Set(['m']), ['m'], []), false);
  assert.equal(attendanceNeedsSave(new Set(['m', 't']), ['m'], []), true);
  assert.equal(attendanceNeedsSave(new Set([]), ['m'], []), true);
  assert.equal(attendanceNeedsSave(new Set(['t']), ['m'], []), true);
  // Proposto ancora spuntato: il «Salva» lo conferma.
  assert.equal(attendanceNeedsSave(new Set(['q']), ['q'], ['q']), true);
  // Proposto tolto: è una modifica.
  assert.equal(attendanceNeedsSave(new Set([]), ['q'], ['q']), true);
});

test('il numero della riga conta solo i presenti confermati', () => {
  assert.equal(presentCountOf({ rows: [row('a', 'present'), row('b', 'proposed')] }), 1);
  assert.equal(presentCountOf(null), 0);
});

test('riga della lezione: orario, argomento (prima riga), docente', () => {
  const lesson = {
    blockId: 'b',
    startsAt: new Date(2026, 11, 23, 18, 0).toISOString(),
    endsAt: new Date(2026, 11, 23, 19, 30).toISOString(),
    description: 'Segnali di pericolo\nappunti',
    instructor: { id: 'i', name: 'Mario Rossi' },
  };
  assert.equal(theoryLessonLine(lesson), '18:00 – 19:30 · Segnali di pericolo · con Mario Rossi');
  assert.equal(theoryLessonLine({ ...lesson, description: null }, { withInstructor: false }), '18:00 – 19:30');
});
