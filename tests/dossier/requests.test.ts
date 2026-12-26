import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasDossierFixes, homeDossierState, stepOfItem } from '../../src/fascicolo/access';
import { enrollmentOpening } from '../../src/fascicolo/enrollment';
import { stepOfTarget, stepShortName } from '../../src/fascicolo/redo';
import {
  activatedNotificationBody,
  dossierRequests,
  isRequestsScope,
  redoNotificationBody,
  redoNotificationTitle,
  requestKindOf,
  requestOpensStep,
  requestStepFor,
  requestsHomeState,
  requestsOf,
  requestsRunSteps,
} from '../../src/fascicolo/requests';
import { dossierSlot } from '../../src/screens/allievoHome/homeModel';
import type { StudentDossierOutstanding, StudentDossierPayload } from '../../src/types/regloApi';

// Piano 018 — già iscritti «non disturbarli»: solo le richieste della segreteria (contratto `?supports=requests`).

type Redo = StudentDossierOutstanding['redo'][number];
type Todo = StudentDossierOutstanding['todo'][number];

const PHOTO_REDO: Redo = {
  key: 'photo_signature',
  target: 'photo',
  field: 'photo',
  reasons: [{ code: 'face_not_visible', label: 'Il viso non si vede bene' }],
  note: null,
  message: 'Foto da rifare: il viso non si vede bene.',
  requestedAt: '2026-12-26T09:00:00.000Z',
  requestedBy: 'Giulia',
};
const asked = (t: Partial<Todo> & Pick<Todo, 'key' | 'title'>): Todo => ({
  field: null,
  target: null,
  requestedAt: '2026-12-26T10:00:00.000Z',
  requestedBy: 'Giulia',
  note: null,
  message: null,
  ...t,
});
const MEDICAL = asked({
  key: 'medical_certificate',
  title: 'Certificato medico',
  field: 'medicalCertificate',
  target: 'medical_certificate',
  note: 'Ci serve per prenotarti l’esame di guida.',
  message: 'Certificato medico da caricare. Ci serve per prenotarti l’esame di guida.',
});
const HEALTH = asked({ key: 'personal_data', title: 'Tessera sanitaria', target: 'health_card', message: 'Tessera sanitaria da caricare.' });
const PERMIT = asked({ key: 'identity_document', title: 'Permesso di soggiorno', field: 'residencePermit', target: 'residence_permit' });
const LICENSE = asked({ key: 'other:patente', title: 'Patente B', target: 'other:patente' });

const out = (todo: Todo[], redo: Redo[] = []): StudentDossierOutstanding => ({
  any: todo.length + redo.length > 0,
  todo,
  redo,
  waiting: [],
});
const requestsPayload = (o: StudentDossierOutstanding): StudentDossierPayload => ({
  enabled: true,
  scope: 'requests',
  gate: 'approved',
  approvedAt: null,
  access: { status: 'inside', revokedAt: null, revokedBy: null, revokeNote: null },
  items: [],
  extraDocuments: [],
  done: 0,
  total: o.todo.length + o.redo.length,
  complete: false,
  outstanding: o,
});

test('ordine: prima le cose da rifare, poi quelle da caricare nell’ordine dei passi, i documenti in più in fondo', () => {
  const list = dossierRequests(out([LICENSE, MEDICAL, PERMIT, HEALTH], [PHOTO_REDO]));
  assert.deepEqual(
    list.map((r) => [r.kind, r.step]),
    [
      ['redo', 'photo'],
      ['missing', 'tax'],
      ['missing', 'permit'],
      ['missing', 'medical'],
      ['missing', 'other:patente'],
    ],
  );
});

test('da caricare: il passo dalla voce chiesta (`target`), non dalla chiave (il documento ha due passi)', () => {
  assert.equal(stepOfTarget('residence_permit'), 'permit');
  assert.equal(stepOfTarget('identity'), 'document');
  assert.equal(stepOfTarget('other:patente'), 'other:patente');
  assert.equal(stepOfTarget('residence'), null);
  const [permit] = dossierRequests(out([PERMIT]));
  assert.equal(permit.step, 'permit');
  assert.equal(permit.title, 'Fotografa il permesso');
});

test('da caricare: titolo = cosa si fa, riga = la nota della segreteria, poi la frase del server, poi «X da caricare»', () => {
  const [health, medical, license] = dossierRequests(out([MEDICAL, HEALTH, LICENSE]));
  assert.equal(health.title, 'Fotografa la tessera');
  assert.equal(health.line, 'Tessera sanitaria da caricare');
  assert.equal(medical.title, 'Carica il certificato medico');
  assert.equal(medical.line, 'Ci serve per prenotarti l’esame di guida');
  assert.equal(license.title, 'Carica il documento');
  assert.equal(license.line, 'Patente B da caricare');
  assert.equal(license.name, 'Patente B');
});

test('voci che mancano ma nessuno ha chiesto (solo con scope full) non sono richieste', () => {
  assert.deepEqual(dossierRequests(out([{ ...MEDICAL, requestedAt: null }])), []);
  assert.deepEqual(dossierRequests(out([{ key: 'residence', title: 'Residenza', field: null }])), []);
});

test('lo stesso passo da rifare e da caricare vale una volta sola, «da rifare»', () => {
  const photoAsked = asked({ key: 'photo_signature', title: 'Foto', field: 'photo', target: 'photo' });
  const list = dossierRequests(out([photoAsked], [PHOTO_REDO]));
  assert.equal(list.length, 1);
  assert.equal(list[0].kind, 'redo');
  assert.equal(list[0].title, 'Rifai la foto');
});

test('Home, una richiesta: la card della richiesta, protagonista senza appuntamenti vicini', () => {
  const state = homeDossierState(requestsPayload(out([MEDICAL])));
  assert.deepEqual(state, {
    requests: true,
    redo: {
      step: 'medical',
      title: 'Carica il certificato medico',
      reason: 'Ci serve per prenotarti l’esame di guida',
      label: 'Te lo chiede la segreteria',
      ask: 'missing',
    },
    missing: [],
  });
  assert.deepEqual(dossierSlot(state, false), { hero: 'redo', card: null, rows: [] });
  // Guida domani: la richiesta scende a card sotto, senza righe.
  assert.deepEqual(dossierSlot(state, true), { hero: null, card: 'redo', rows: [] });
});

test('Home, da 2 richieste in su: UNA card di riepilogo «N cose da sistemare», mai righe sotto (tavola 018)', () => {
  const state = homeDossierState(requestsPayload(out([MEDICAL, HEALTH], [PHOTO_REDO])));
  assert.equal(state?.redo?.title, '3 cose da sistemare');
  assert.equal(state?.redo?.reason, 'Foto · Tessera sanitaria · Certificato medico');
  assert.equal(state?.redo?.ask, 'many');
  // Il tocco apre la prima, nell'ordine: prima da rifare.
  assert.equal(state?.redo?.step, 'photo');
  assert.deepEqual(state?.missing, []);
  assert.deepEqual(dossierSlot(state, false), { hero: 'redo', card: null, rows: [] });
  assert.deepEqual(dossierSlot(state, true), { hero: null, card: 'redo', rows: [] });
  assert.equal(requestsHomeState(dossierRequests(out([MEDICAL, HEALTH])))?.redo?.title, '2 cose da sistemare');
});

test('Home: nessuna richiesta aperta = niente card; mai «Ti mancano X» con le sole richieste', () => {
  assert.equal(homeDossierState(requestsPayload(out([]))), null);
  assert.equal(homeDossierState({ enabled: false }), null);
  const state = homeDossierState(requestsPayload(out([MEDICAL, HEALTH])));
  assert.ok(state && !state.missing.length);
});

test('nomi brevi del riepilogo', () => {
  assert.equal(stepShortName('photo'), 'Foto');
  assert.equal(stepShortName('document'), "Documento d'identità");
  assert.equal(stepShortName('medical'), 'Certificato medico');
  assert.equal(stepShortName('other:patente', 'Patente B'), 'Patente B');
  assert.equal(stepShortName('other:patente'), 'Documento');
});

test('mai percorso con le sole richieste: niente modo `fix`, l’apertura di /iscrizione torna alla home', () => {
  const payload = requestsPayload(out([], [PHOTO_REDO]));
  assert.equal(isRequestsScope(payload), true);
  assert.equal(hasDossierFixes(payload), false);
  for (const marker of [{ fix: true }, { quiet: true }, { fresh: true }, {}]) {
    assert.equal(enrollmentOpening({ enabled: true, pending: false, steps: 3, fixes: 1, requests: true, marker }), 'leave');
  }
  // Fascicolo di sempre (`scope: "full"` o server precedente): come oggi.
  assert.equal(enrollmentOpening({ enabled: true, pending: false, steps: 3, fixes: 1, marker: { fix: true } }), 'fix');
});

test('push e righe dell’elenco: il passo solo se la richiesta è ancora aperta, altrimenti la Home', () => {
  const payload = requestsPayload(out([MEDICAL, PERMIT], [PHOTO_REDO]));
  assert.equal(requestStepFor(payload, { target: 'medical_certificate' }, stepOfItem), 'medical');
  assert.equal(requestStepFor(payload, { target: 'residence_permit' }, stepOfItem), 'permit');
  // Push senza `target`: voce e campo.
  assert.equal(requestStepFor(payload, { item: 'photo_signature', field: 'photo' }, stepOfItem), 'photo');
  // Già soddisfatta o ritirata.
  assert.equal(requestStepFor(payload, { target: 'signature' }, stepOfItem), null);
  assert.equal(requestStepFor({ enabled: false }, { target: 'photo' }, stepOfItem), null);
  assert.equal(requestStepFor(payload, null, stepOfItem), null);
  assert.deepEqual(requestsOf({ enabled: false }), []);
});

test('link diretti `fascicolo/<voce>`: il passo si apre solo se quella voce è chiesta', () => {
  const payload = requestsPayload(out([MEDICAL]));
  assert.equal(requestOpensStep(payload, stepOfItem('medical_certificate', null)), true);
  assert.equal(requestOpensStep(payload, stepOfItem('residence', null)), false);
  assert.equal(requestOpensStep(payload, null), false);
});

test('notifiche: `requestKind` sceglie il titolo; senza (push vecchie) vale «redo»; il testo dal server', () => {
  assert.equal(requestKindOf(undefined), 'redo');
  assert.equal(requestKindOf({ requestKind: null }), 'redo');
  assert.equal(redoNotificationTitle({ requestKind: 'missing' }), 'Una cosa da caricare');
  assert.equal(redoNotificationTitle({ requestKind: 'redo' }), 'Una cosa da rifare');
  assert.equal(redoNotificationTitle({}), 'Una cosa da rifare');
  assert.equal(redoNotificationBody({ requestKind: 'missing', message: ' Foto da caricare. Serve per la patente. ' }), 'Foto da caricare. Serve per la patente.');
  assert.match(redoNotificationBody({ requestKind: 'missing' }), /caricare/);
  assert.match(redoNotificationBody({}), /rimandato indietro/);
  assert.match(activatedNotificationBody({ mode: 'partial' }), /alcune cose/);
  assert.match(activatedNotificationBody({ mode: 'full' }), /completare il fascicolo/);
});

test('«Inviato»: solo dopo l’ultima richiesta salvata da poco, una volta sola', async () => {
  const { markRequestSent, takeLastRequestSent } = await import('../../src/fascicolo/requestSent');
  markRequestSent('medical', 0, 1_000);
  assert.equal(takeLastRequestSent(2_000), 'medical');
  assert.equal(takeLastRequestSent(2_000), null);
  // Ne restano altre: la card scala, niente «Inviato».
  markRequestSent('photo', 2, 1_000);
  assert.equal(takeLastRequestSent(2_000), null);
  // Segno vecchio (disattivazione molto dopo): niente.
  markRequestSent('photo', 0, 1_000);
  assert.equal(takeLastRequestSent(60_000), null);
});

// ── Percorso breve (Tiziano 26/12/2026, dopo la prova con foto e firma) ───────
const req = (step: string, kind: 'redo' | 'missing' = 'redo') => ({ key: `${kind}:${step}`, step, kind, title: '', line: '', name: '' });

test('percorso breve: da 2 richieste in su, nell\'ordine del fascicolo normale (rifare e caricare insieme)', () => {
  // La lista della card mette prima le cose da rifare; il percorso segue i passi del fascicolo.
  assert.deepEqual(requestsRunSteps([req('signature'), req('medical', 'missing'), req('photo', 'missing')]), ['photo', 'signature', 'medical']);
  assert.deepEqual(requestsRunSteps([req('photo'), req('signature')]), ['photo', 'signature']);
});

test('percorso breve: i documenti in più in fondo, nell\'ordine del server', () => {
  assert.deepEqual(requestsRunSteps([req('other:b', 'missing'), req('tax'), req('other:a', 'missing')]), ['tax', 'other:b', 'other:a']);
});

test('percorso breve: con una richiesta sola (o nessuna) resta il passo a sé', () => {
  assert.equal(requestsRunSteps([req('photo')]), null);
  assert.equal(requestsRunSteps([]), null);
});
