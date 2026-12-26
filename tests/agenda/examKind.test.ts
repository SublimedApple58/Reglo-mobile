import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import {
  asExamKind,
  backendKnowsTheoryExam,
  examKindOf,
  examLabel,
  examLabelForType,
  examTypeFor,
  isAnyExam,
  isDrivingExam,
  isTheoryExam,
} from '../../src/utils/examKind';
import { examSlotKey, isExamPlaceholder } from '../../src/utils/weeklyAgenda';
import { unaccompaniedExams } from '../../src/components/schoolDay/schoolDayModel';
import { isLessonUnpaid } from '../../src/utils/lessonPayments';

test('i due esami sono esami, la guida no', () => {
  assert.ok(isAnyExam('esame'));
  assert.ok(isAnyExam('esame_teoria'));
  assert.ok(isAnyExam(' ESAME_TEORIA '));
  assert.ok(!isAnyExam('guida'));
  assert.ok(!isAnyExam(null));
  assert.ok(isDrivingExam('esame') && !isDrivingExam('esame_teoria'));
  assert.ok(isTheoryExam('esame_teoria') && !isTheoryExam('esame'));
  assert.equal(examKindOf('esame_teoria'), 'theory');
  assert.equal(examKindOf('esame'), 'driving');
  assert.equal(examKindOf('guida'), null);
  assert.equal(examTypeFor('theory'), 'esame_teoria');
});

test('etichette: piene, nelle celle e mai vuote', () => {
  assert.equal(examLabel('theory'), 'Esame di teoria');
  assert.equal(examLabel('driving'), 'Esame di guida');
  assert.equal(examLabel('theory', 'cell'), 'Esame teoria');
  assert.equal(examLabel('theory', 'short'), 'Es. teoria');
  assert.equal(examLabel('driving', 'short'), 'Es. guida');
  assert.equal(examLabelForType('esame_teoria'), 'Esame di teoria');
  assert.equal(examLabelForType('guida'), null);
});

test('un tipo sconosciuto non diventa teoria', () => {
  assert.equal(asExamKind('theory'), 'theory');
  assert.equal(asExamKind(undefined), 'driving');
  assert.equal(asExamKind('altro'), 'driving');
});

test('la teoria si propone solo se il backend la dichiara', () => {
  assert.equal(backendKnowsTheoryExam({ examKinds: ['driving', 'theory'] }), true);
  assert.equal(backendKnowsTheoryExam({ examKinds: ['driving'] }), false);
  assert.equal(backendKnowsTheoryExam({}), false);
  assert.equal(backendKnowsTheoryExam(null), false);
  assert.equal(backendKnowsTheoryExam({ examKinds: 'theory' }), false);
});

test('stesso orario e istruttore: teoria e guida restano due esami', () => {
  const base = { startsAt: '2027-01-10T09:00:00.000Z', endsAt: '2027-01-10T10:00:00.000Z', instructorId: 'i1' };
  const g = examSlotKey({ ...base, type: 'esame' });
  const t = examSlotKey({ ...base, type: 'esame_teoria' });
  assert.notEqual(g, t);
  // La chiave della guida resta quella di prima (niente suffisso).
  assert.equal(g, `${base.startsAt}|${base.endsAt}|i1`);
  assert.ok(isExamPlaceholder({ type: 'esame_teoria', studentId: null }));
  assert.ok(!isExamPlaceholder({ type: 'esame_teoria', studentId: 's1' }));
});

test('esami senza accompagnatore del giorno, raggruppati per orario e tipo', () => {
  const day = new Date(2027, 0, 10, 12);
  const at = new Date(2027, 0, 10, 9).toISOString();
  const mk = (id: string, type: string, extra: Record<string, unknown> = {}) =>
    ({ id, type, startsAt: at, endsAt: null, instructorId: null, status: 'scheduled', ...extra }) as never;
  const groups = unaccompaniedExams(day, [
    mk('a', 'esame_teoria'),
    mk('b', 'esame_teoria'),
    mk('c', 'esame'),
    mk('d', 'esame_teoria', { instructorId: 'i1' }),
    mk('e', 'esame_teoria', { status: 'cancelled' }),
    mk('f', 'guida'),
  ]);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups.map((g) => g.map((a: { id: string }) => a.id).sort()), [['a', 'b'], ['c']].sort((x, y) => (x[0] < y[0] ? -1 : 1)));
});

test('un esame di teoria fatto non è mai «da pagare» coi crediti', () => {
  const exam = { status: 'completed', manualPaymentStatus: 'unpaid', creditApplied: false, lateCancellationAction: null, cancellationKind: null, type: 'esame_teoria' } as never;
  assert.equal(isLessonUnpaid(exam, false), false);
  const guida = { ...(exam as object), type: 'guida' } as never;
  assert.equal(isLessonUnpaid(guida, false), true);
});

/**
 * Guardia: chi confronta il tipo con 'esame' a mano dimentica la teoria
 * (crediti, «Da pagare», «Cedi», conteggi). I confronti passano da
 * `src/utils/examKind.ts`; qui restano solo chiavi d'arte e parole.
 */
test("nessun confronto a mano con il tipo 'esame' fuori da examKind.ts", () => {
  const root = join(__dirname, '../..');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(name)) files.push(p);
    }
  };
  walk(join(root, 'src'));
  walk(join(root, 'app'));
  const offenders: string[] = [];
  const pattern = /(type|kind)\s*[!=]==\s*['"]esame['"]|['"]esame['"]\s*[!=]==\s*\w*\.?(type|kind)\b|\.includes\(\s*['"]esame['"]\s*\)/;
  for (const f of files) {
    const rel = relative(root, f);
    if (rel === join('src', 'utils', 'examKind.ts')) continue;
    readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      if (/^\s*(\*|\/\/|\/\*)/.test(line)) return; // commenti
      if (pattern.test(line)) offenders.push(`${rel}:${i + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(offenders, []);
});
