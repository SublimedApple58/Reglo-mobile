import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dossierStepCount, enrollmentOpening, enrollmentPlan, enrollmentProgress, isMinor, resumeFromLine, waitingStage } from '../../src/fascicolo/enrollment';
import { buildSteps } from '../../src/flow/steps';

type Issue = { code: string; severity: 'error' | 'review' | 'notice'; field: string | null; message: string };
const item = (key: string, state: string, fields: string[] = []) => ({
  key: key as never,
  state: state as never,
  issues: fields.map((field): Issue => ({ code: 'x', severity: 'error', field, message: '' })),
});

const fresh = [
  item('personal_data', 'todo', ['firstName', 'citizenship']),
  item('tax_code', 'todo', ['taxCode']),
  item('identity_document', 'todo', ['identityDocument']),
  item('residence', 'todo', ['residence']),
  item('photo_signature', 'todo', ['photo', 'signature']),
  item('medical_certificate', 'todo', ['medicalCertificate']),
  item('contract', 'todo', ['contract']),
];

test('allievo appena registrato, maggiorenne: sette passi nell\'ordine', () => {
  assert.deepEqual(enrollmentPlan(fresh), {
    steps: ['tax', 'document', 'residence', 'photo', 'signature', 'medical', 'contract'],
    doneBefore: 0,
  });
});

test('minorenne: il genitore prima del contratto', () => {
  const plan = enrollmentPlan([...fresh, item('guardian', 'todo', ['guardian'])]);
  assert.deepEqual(plan.steps.slice(-2), ['guardian', 'contract']);
  assert.equal(plan.steps.length, 8);
});

test('ripresa dal server: i passi già salvati non si rifanno', () => {
  const plan = enrollmentPlan([
    item('personal_data', 'done'),
    item('tax_code', 'done'),
    item('identity_document', 'review'),
    item('residence', 'done'),
    item('photo_signature', 'todo', ['signature']),
    item('medical_certificate', 'todo', ['medicalCertificate']),
    item('contract', 'todo', ['contract']),
  ]);
  assert.deepEqual(plan, { steps: ['signature', 'medical', 'contract'], doneBefore: 4 });
});

test('foto da rifare (richiesta della segreteria): torna solo il passo della foto', () => {
  const plan = enrollmentPlan([
    item('personal_data', 'done'),
    item('tax_code', 'done'),
    item('identity_document', 'done'),
    item('residence', 'done'),
    item('photo_signature', 'todo', ['photo']),
    item('medical_certificate', 'done'),
    item('contract', 'done'),
  ]);
  assert.deepEqual(plan.steps, ['photo']);
});

test('manca solo la cittadinanza: si apre la residenza, non la tessera', () => {
  const plan = enrollmentPlan([
    item('personal_data', 'todo', ['citizenship']),
    item('tax_code', 'done'),
    item('identity_document', 'done'),
    item('residence', 'done'),
    item('photo_signature', 'review'),
    item('medical_certificate', 'done'),
    item('contract', 'done'),
  ]);
  assert.deepEqual(plan.steps, ['residence']);
});

test('genitore in attesa e contratto firmato: niente da fare', () => {
  const plan = enrollmentPlan([
    item('personal_data', 'done'),
    item('tax_code', 'done'),
    item('identity_document', 'done'),
    item('residence', 'done'),
    item('photo_signature', 'review'),
    item('medical_certificate', 'review'),
    item('contract', 'done'),
    item('guardian', 'waiting'),
  ]);
  assert.deepEqual(plan, { steps: [], doneBefore: 8 });
});

test('conteggio prima dell\'account: il più lungo finché non si sa l\'età', () => {
  assert.equal(dossierStepCount(null), 8);
  assert.equal(dossierStepCount(true), 8);
  assert.equal(dossierStepCount(false), 7);
});

test('minorenne alla data di oggi', () => {
  const today = new Date(2026, 11, 10);
  assert.equal(isMinor('2008-12-11', today), true);
  assert.equal(isMinor('2008-12-10', today), false);
  assert.equal(isMinor(null, today), null);
});

test('la linea comune avanza soltanto ed è piena all\'ultimo passo', () => {
  const at = (index: number) => enrollmentProgress({ offset: 10, doneBefore: 0, total: 7, index });
  assert.equal(at(0), 11 / 17);
  assert.equal(at(6), 1);
  // Ripresa: quattro passi dei documenti già fatti.
  assert.equal(enrollmentProgress({ offset: 10, doneBefore: 4, total: 3, index: 0 }), 15 / 17);
  // Dalla card in home su un telefono nuovo: senza i passi di «Chi sei».
  assert.equal(enrollmentProgress({ offset: 0, doneBefore: 4, total: 3, index: 2 }), 1);
});

test('REG-961: a modulo spento i passi della registrazione sono quelli di sempre', () => {
  const steps = buildSteps({ entry: 'signup', asksLicensePath: true, availabilityRequired: false }).map((s) => s.key);
  assert.deepEqual(steps, [
    'code', 'school', 'name', 'email', 'phone', 'password', 'birth', 'license', 'transmission', 'availability', 'confirm',
  ]);
});

const open = (o: Partial<Parameters<typeof enrollmentOpening>[0]>) =>
  enrollmentOpening({ enabled: true, pending: true, steps: 0, fixes: 0, marker: null, ...o });

test('cancello: appena registrato il benvenuto, finiti i passi si aspetta', () => {
  assert.equal(open({ steps: 7, marker: { fresh: true } }), 'welcome');
  assert.equal(open({ steps: 0, marker: { awaiting: true } }), 'waiting');
});

test('cancello: app chiusa a metà dei passi → si riparte da lì; dopo «Continua dopo» si aspetta', () => {
  assert.equal(open({ steps: 4, marker: {} }), 'resume');
  assert.equal(open({ steps: 4, marker: { paused: true } }), 'waiting');
  // Rimandato solo il certificato («Più tardi») e già passato dall'attesa: niente passi che ripartono da soli.
  assert.equal(open({ steps: 1, marker: { awaiting: true } }), 'waiting');
});

test('cancello: telefono nuovo (nessun segno) → si aspetta lì, mai la home', () => {
  assert.equal(open({ steps: 0 }), 'waiting');
  assert.equal(open({ steps: 3 }), 'waiting');
});

test('cancello: voce rimandata aperta dalla card o dalla notifica', () => {
  assert.equal(open({ fixes: 1, marker: { fix: true, awaiting: true } }), 'fix');
  // Già rifatta nel frattempo: si torna ad aspettare.
  assert.equal(open({ fixes: 0, marker: { fix: true, awaiting: true } }), 'waiting');
});

test('approvato mentre aspettava: la festa; approvato e mai in attesa: la home', () => {
  assert.equal(open({ pending: false, marker: { awaiting: true } }), 'approved');
  assert.equal(open({ pending: false, marker: null }), 'leave');
});

test('senza cancello (iscritto prima del modulo, o server precedente): com\'era', () => {
  assert.equal(open({ pending: false, steps: 3, marker: { quiet: true } }), 'steps');
  assert.equal(open({ pending: false, steps: 3, marker: {} }), 'resume');
  assert.equal(open({ pending: false, steps: 3, marker: { paused: true } }), 'leave');
  assert.equal(open({ pending: false, steps: 0, marker: {} }), 'leave');
  assert.equal(open({ enabled: false, marker: { fresh: true } }), 'leave');
});

test('stadio dell\'attesa: prima le voci rimandate, poi quello che manca, poi la verifica', () => {
  assert.equal(waitingStage(2, 1), 'fix');
  assert.equal(waitingStage(2, 0), 'complete');
  assert.equal(waitingStage(0, 0), 'review');
});

test('«Rieccoti»: dice da dove si riparte', () => {
  assert.equal(resumeFromLine(['document', 'photo']), 'Ripartiamo dal documento.');
  assert.equal(resumeFromLine(['photo']), 'Ripartiamo dalla foto.');
  assert.equal(resumeFromLine([]), '');
});

test('permesso di soggiorno: entra dopo il documento solo quando il fascicolo lo chiede', () => {
  const withPermit = fresh.map((i) =>
    i.key === 'identity_document' ? item('identity_document', 'todo', ['identityDocument', 'residencePermit']) : i,
  );
  assert.deepEqual(enrollmentPlan(withPermit).steps.slice(0, 3), ['tax', 'document', 'permit']);
  // Documento fatto, manca solo il permesso: si apre il passo del permesso, non quello del documento.
  const onlyPermit = fresh.map((i) => (i.key === 'identity_document' ? item('identity_document', 'todo', ['residencePermit']) : i));
  const plan = enrollmentPlan(onlyPermit);
  assert.equal(plan.steps.includes('document'), false);
  assert.equal(plan.steps.includes('permit'), true);
  // Chi non ne ha bisogno non lo vede e la linea non lo conta.
  assert.equal(enrollmentPlan(fresh).steps.includes('permit'), false);
  assert.equal(dossierStepCount(false), 7);
  assert.equal(resumeFromLine(['permit']), 'Ripartiamo dal permesso di soggiorno.');
  assert.equal(resumeFromLine(['other:patente_b']), 'Ripartiamo dal documento.');
});
