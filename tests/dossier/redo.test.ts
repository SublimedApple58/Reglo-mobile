import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dossierFixes, fixLine, fixNotice } from '../../src/fascicolo/redo';

const redo = (target: string, labels: string[], note: string | null = null, at = '2026-12-10T08:00:00.000Z', by: string | null = 'Anna') => ({
  target,
  field: target,
  reasons: labels.map((label, i) => ({ code: `r${i}`, label })),
  note,
  message: '',
  requestedAt: at,
  requestedBy: by,
});

test('nessuna richiesta (o server precedente senza il campo): niente da sistemare', () => {
  assert.deepEqual(dossierFixes([{ redo: [] }, {}]), []);
});

test('foto rimandata: il passo della foto, con motivi e nota', () => {
  const [fix] = dossierFixes([{ redo: [redo('photo', ['Il viso non si vede bene', 'Occhiali scuri o cappello'], 'Senza occhiali da sole, grazie.')] }]);
  assert.equal(fix.step, 'photo');
  assert.equal(fix.what, 'La foto');
  assert.equal(fix.reason, 'Il viso non si vede bene · Occhiali scuri o cappello');
  assert.deepEqual(fixNotice(fix), {
    title: 'Il viso non si vede bene · Occhiali scuri o cappello',
    text: "Anna, dall'autoscuola: Senza occhiali da sole, grazie.",
  });
});

test('più voci rimandate: in fila nell\'ordine dei passi', () => {
  const fixes = dossierFixes([
    { redo: [redo('medical_certificate', ['La ricevuta non si legge'])] },
    { redo: [redo('signature', ['La firma non si legge']), redo('photo', ['La foto è sfocata o scura'])] },
    { redo: [redo('identity', ['Manca il retro'])] },
  ]);
  assert.deepEqual(fixes.map((f) => f.step), ['document', 'photo', 'signature', 'medical']);
});

test('solo la nota, senza motivi rapidi e senza nome', () => {
  const [fix] = dossierFixes([{ redo: [redo('health_card', [], 'Rifalla con più luce.', undefined, null)] }]);
  assert.equal(fix.step, 'tax');
  assert.equal(fixLine(fix), 'Rifalla con più luce.');
  assert.deepEqual(fixNotice(fix), { title: 'Da rifare', text: "Dall'autoscuola: Rifalla con più luce." });
});

test('senza nota: chi lo chiede', () => {
  const [fix] = dossierFixes([{ redo: [redo('identity', ['È scaduto'])] }]);
  assert.equal(fixNotice(fix).text, "Te lo chiede Anna, dall'autoscuola.");
});

test('permesso di soggiorno e documenti in più: non hanno un passo, non entrano nella fila', () => {
  assert.deepEqual(dossierFixes([{ redo: [redo('residence_permit', ['Non si legge']), redo('other:patente_b', ['Non si legge'])] }]), []);
});
