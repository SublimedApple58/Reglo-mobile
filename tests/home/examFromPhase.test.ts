/**
 * REG-1005: il dettaglio dell'esame dell'allievo dai dati della fase in cache
 * (card della Home Teoria e tocco sulle notifiche d'esame), senza rete al tocco.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { examFromPhase, openExamFromNotification } from '../../src/utils/examNotification';
import { examDetailStore } from '../../src/stores/examDetailStore';

const next = {
  appointmentId: 'a1',
  kind: 'theory' as const,
  startsAt: '2026-12-27T10:00:00.000Z',
  endsAt: '2026-12-27T10:30:00.000Z',
  place: 'Motorizzazione di Torino',
  instructorName: null,
};

test('teoria senza accompagnatore: niente istruttore, luogo dal nome', () => {
  const exam = examFromPhase(next);
  assert.equal(exam.type, 'esame_teoria');
  assert.equal(exam.instructor, null);
  assert.deepEqual(exam.location, { name: 'Motorizzazione di Torino' });
  assert.equal(exam.endsAt, next.endsAt);
});

test('senza luogo nella fase non si inventa la sede', () => {
  assert.equal(examFromPhase({ ...next, place: null }).location, null);
});

const fakeRouter = () => {
  const calls: string[] = [];
  return {
    calls,
    router: { push: (p: string) => calls.push(`push ${p}`), navigate: (p: string) => calls.push(`nav ${p}`) } as never,
  };
};

test('notifica: se le guide non sono in cache, il dettaglio viene dalla fase', () => {
  const qc = new QueryClient();
  qc.setQueryData(['student-phase', 'c1'], {
    phase: 'TEORIA',
    nextTheoryExam: null,
    examResults: [{ appointmentId: 'old', kind: 'theory', startsAt: '2026-12-20T09:00:00', outcome: 'respinto', outcomeAt: null, attempt: 1 }],
  });
  const { router, calls } = fakeRouter();
  openExamFromNotification(router, qc, 'old');
  assert.deepEqual(calls, ['push /(tabs)/home/exam-detail']);
  const shown = examDetailStore.get()?.exam;
  assert.equal(shown?.examOutcome, 'respinto');
  assert.equal(shown?.type, 'esame_teoria');
  assert.ok(shown?.endsAt, "l'ora c'è: non è la mezzanotte segnaposto");
});

test('notifica: esame sconosciuto → Home', () => {
  const qc = new QueryClient();
  const { router, calls } = fakeRouter();
  openExamFromNotification(router, qc, 'nessuno');
  assert.deepEqual(calls, ['nav /(tabs)/home']);
});
