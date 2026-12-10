import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dossierFixes, extraRedos, fixCta, fixLine, fixNotice, fixNoteLine } from '../../src/fascicolo/redo';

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
    text: 'Senza occhiali da sole, grazie.',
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
  assert.deepEqual(fixNotice(fix), { title: 'Rifalla con più luce.', text: null });
});

test('senza nota: solo il motivo', () => {
  const [fix] = dossierFixes([{ redo: [redo('identity', ['È scaduto'])] }]);
  assert.deepEqual(fixNotice(fix), { title: 'È scaduto', text: null });
});

test('permesso di soggiorno rimandato: ha il suo passo, dopo il documento', () => {
  const fixes = dossierFixes([{ redo: [redo('residence_permit', ['La scadenza è passata']), redo('identity', ['Manca il retro'])] }]);
  assert.deepEqual(fixes.map((f) => f.step), ['document', 'permit']);
  assert.equal(fixes[1].what, 'Il permesso di soggiorno');
  assert.equal(fixCta([fixes[1]]), 'Rifai il permesso');
});

test('documento in più dell\'autoscuola rimandato: il passo ha la sua chiave e il nome dato dall\'autoscuola', () => {
  const extra = [{ ...redo('other:patente_b', ['Non si legge'], 'Rifalla con più luce.'), label: 'Patente B già posseduta' }];
  const fixes = dossierFixes([{ redo: [redo('photo', ['La foto è sfocata o scura'])] }], extra);
  assert.deepEqual(fixes.map((f) => f.step), ['photo', 'other:patente_b']);
  assert.equal(fixes[1].what, 'Patente B già posseduta');
  assert.equal(fixCta([fixes[1]]), 'Rifai il documento');
  // Senza il nome (server che non lo manda) resta leggibile.
  assert.equal(dossierFixes([], [redo('other:patente_b', ['Non si legge'])])[0].what, 'Il documento');
  // Una chiave che non è di un documento in più non entra.
  assert.deepEqual(dossierFixes([], [redo('qualcosa', ['x'])]), []);
});

test('la CTA della card dice cosa si fa', () => {
  const photo = dossierFixes([{ redo: [redo('photo', ['Il viso non si vede bene'], 'Senza occhiali da sole, grazie.')] }]);
  assert.equal(fixCta(photo), 'Rifai la foto');
  assert.equal(fixNoteLine(photo[0]), 'Senza occhiali da sole, grazie.');
  const two = dossierFixes([{ redo: [redo('photo', ['x']), redo('signature', ['y'])] }]);
  assert.equal(fixCta(two), 'Rifai la foto e la firma');
  assert.equal(fixCta(dossierFixes([{ redo: [redo('medical_certificate', ['x'])] }])), 'Sistema il certificato');
  assert.equal(
    fixCta(dossierFixes([{ redo: [redo('photo', ['x']), redo('signature', ['y']), redo('identity', ['z'])] }])),
    'Sistema tutto',
  );
  // Con la sola nota, la nota è già la riga del motivo: non si ripete.
  assert.equal(fixNoteLine(dossierFixes([{ redo: [redo('photo', [], 'Rifalla.')] }])[0]), null);
});

test('REG-965: `extraDocuments` del fascicolo → solo quelli ancora da ricaricare, col nome dell\'autoscuola', () => {
  const extra = extraRedos([
    { requirement: 'other:patente_b', label: 'Patente B già posseduta', state: 'todo', redo: redo('other:patente_b', ['Non si legge'], 'Rifalla con più luce') },
    { requirement: 'other:cqc', label: 'CQC', state: 'review', redo: null },
  ]);
  assert.equal(extra.length, 1);
  const [fix] = dossierFixes([], extra);
  assert.equal(fix.step, 'other:patente_b');
  assert.equal(fix.what, 'Patente B già posseduta');
  assert.deepEqual(fixNotice(fix), { title: 'Non si legge', text: 'Rifalla con più luce' });
  assert.deepEqual(extraRedos(undefined), []);
});
