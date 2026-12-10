import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dossierStepCount, enrollmentPlan, enrollmentProgress, isMinor } from '../../src/fascicolo/enrollment';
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
