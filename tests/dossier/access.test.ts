import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dossierAccess, homeDossierState, homeStateOf, outstandingOf, pausedState, stepOfItem } from '../../src/fascicolo/access';
import { enrollmentOpening } from '../../src/fascicolo/enrollment';
import { fixSentence, dossierFixes, reasonLabel } from '../../src/fascicolo/redo';
import { dossierSlot } from '../../src/screens/allievoHome/homeModel';
import type { StudentDossierOutstanding, StudentDossierPayload } from '../../src/types/regloApi';

// REG-981 — via a fascicolo incompleto e revoca del via (contratto: reglo/plans/gestionale/reg-981-contratto-api.md).

const PHOTO: StudentDossierOutstanding['redo'][number] = {
  key: 'photo_signature',
  target: 'photo',
  field: 'photo',
  reasons: [{ code: 'background_not_plain', label: 'Lo sfondo non è chiaro' }],
  note: null,
  message: 'Foto da rifare: lo sfondo non è chiaro.',
  requestedAt: '2026-12-17T09:00:00.000Z',
  requestedBy: 'Giulia',
};
const MEDICAL = { key: 'medical_certificate' as const, title: 'Certificato medico', field: 'medicalCertificate' };
const RESIDENCE = { key: 'residence' as const, title: 'Residenza', field: null };

const out = (todo: StudentDossierOutstanding['todo'], redo: StudentDossierOutstanding['redo'] = [], waiting: StudentDossierOutstanding['waiting'] = []): StudentDossierOutstanding => ({
  any: todo.length + redo.length + waiting.length > 0,
  todo,
  redo,
  waiting,
});

const payload = (
  status: 'waiting_go' | 'inside' | 'revoked',
  outstanding: StudentDossierOutstanding,
  revokeNote: string | null = null,
): StudentDossierPayload => ({
  enabled: true,
  done: 4,
  total: 8,
  complete: false,
  items: [],
  gate: status === 'inside' ? 'approved' : 'pending_review',
  access: { status, revokedAt: status === 'revoked' ? '2026-12-17T11:00:00.000Z' : null, revokedBy: status === 'revoked' ? 'Giulia' : null, revokeNote },
  outstanding,
});

test('accesso: dal campo nuovo; server precedenti = dal cancello; modulo spento = off', () => {
  assert.equal(dossierAccess(payload('revoked', out([]))), 'revoked');
  assert.equal(dossierAccess({ enabled: true, done: 1, total: 1, complete: true, items: [], gate: 'pending_review' }), 'waiting_go');
  assert.equal(dossierAccess({ enabled: true, done: 1, total: 1, complete: true, items: [] }), 'inside');
  assert.equal(dossierAccess({ enabled: false }), 'off');
  assert.equal(dossierAccess(undefined), 'off');
});

test('home: rimandata + mancante → «Rifai la foto» col motivo, il certificato fra le mancanti', () => {
  const s = homeStateOf(out([MEDICAL], [PHOTO]));
  assert.deepEqual(s, {
    redo: { step: 'photo', title: 'Rifai la foto', reason: 'Lo sfondo non è chiaro' },
    missing: [{ key: 'todo:medical_certificate', step: 'medical', label: 'Certificato medico' }],
  });
});

test('home: solo la firma del genitore in attesa → niente card (non tocca all’allievo)', () => {
  assert.equal(homeStateOf(out([], [], [{ key: 'guardian', title: 'Firma del genitore' }])), null);
});

test('home: solo a via dato; in attesa o col via tolto la home non mostra il fascicolo', () => {
  assert.ok(homeDossierState(payload('inside', out([MEDICAL]))));
  assert.equal(homeDossierState(payload('waiting_go', out([MEDICAL]))), null);
  assert.equal(homeDossierState(payload('revoked', out([MEDICAL]))), null);
});

test('la scala: guida domani → «Rifai» scende a card; guida lontana → «Rifai» protagonista', () => {
  const s = homeStateOf(out([MEDICAL], [PHOTO]))!;
  assert.deepEqual(dossierSlot(s, true), { hero: null, card: 'redo', rows: s.missing });
  assert.deepEqual(dossierSlot(s, false), { hero: 'redo', card: 'missing', rows: [] });
  // «Ti mancano X» non sale mai sopra una guida.
  assert.deepEqual(dossierSlot(homeStateOf(out([MEDICAL, RESIDENCE]))!, false), { hero: null, card: 'missing', rows: [] });
});

test('voce → passo: le voci con due passi si sciolgono col campo', () => {
  assert.equal(stepOfItem('photo_signature', 'signature'), 'signature');
  assert.equal(stepOfItem('photo_signature', 'photo'), 'photo');
  assert.equal(stepOfItem('identity_document', 'residencePermit'), 'permit');
  assert.equal(stepOfItem('personal_data', 'citizenship'), 'residence');
  assert.equal(stepOfItem('medical_certificate', null), 'medical');
});

test('blocco con la nota della segreteria: la nota al posto del motivo, CTA «Fai la foto»', () => {
  const p = pausedState(payload('revoked', out([], [PHOTO]), 'Ricaricala entro domani, così venerdì fai la guida di gruppo.'))!;
  assert.equal(p.title, 'Rifai la foto e riparti');
  assert.equal(p.line, '«Ricaricala entro domani, così venerdì fai la guida di gruppo.»');
  assert.equal(p.cta, 'Fai la foto');
  assert.equal(p.items.length, 1);
});

test('blocco senza nota: il motivo della voce rimandata', () => {
  const p = pausedState(payload('revoked', out([], [PHOTO])))!;
  assert.equal(p.line, '«Lo sfondo non è chiaro»');
});

test('blocco con più voci: «Sistema N cose», rimandate prima, niente motivo nella riga se non c’è la nota', () => {
  const p = pausedState(payload('revoked', out([MEDICAL, RESIDENCE], [PHOTO])))!;
  assert.equal(p.title, 'Sistema 3 cose e riparti');
  assert.deepEqual(p.items.map((i) => i.step), ['photo', 'medical', 'residence']);
  assert.equal(p.items[0].detail, 'Lo sfondo non è chiaro.');
  assert.equal(p.items[1].detail, 'Da fare');
  assert.equal(p.line, null);
  assert.equal(p.cta, 'Comincia');
});

test('due voci sullo stesso passo (dati anagrafici e codice fiscale → tax): chiavi uniche, passo in comune', () => {
  const PERSONAL = { key: 'personal_data' as const, title: 'Dati anagrafici', field: 'birthDate' };
  const TAX = { key: 'tax_code' as const, title: 'Codice fiscale', field: null };
  const p = pausedState(payload('revoked', out([PERSONAL, TAX, MEDICAL])))!;
  const keys = p.items.map((i) => i.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(p.items[0].step, p.items[1].step);
  const h = homeStateOf(out([PERSONAL, TAX]))!;
  assert.equal(new Set(h.missing.map((m) => m.key)).size, 2);
});

test('blocco con una voce mai fatta: il titolo è l’azione, la CTA non la ripete', () => {
  const p = pausedState(payload('revoked', out([MEDICAL])))!;
  assert.equal(p.title, 'Carica il certificato e riparti');
  assert.equal(p.cta, 'Comincia');
});

test('blocco senza niente da fare (tutto in verifica): niente schermata di blocco, si aspetta il via', () => {
  assert.equal(pausedState(payload('revoked', out([], [], [{ key: 'guardian', title: 'Firma del genitore' }]))), null);
  assert.equal(pausedState(payload('inside', out([MEDICAL]))), null);
});

test('apertura del percorso col via tolto: la scena d’attesa (che mostra il blocco), mai «Rieccoti»', () => {
  const marker = { paused: false, awaiting: false };
  assert.equal(enrollmentOpening({ enabled: true, pending: true, revoked: true, steps: 3, fixes: 1, marker }), 'waiting');
  // Il tocco sulla push «Una cosa da rifare» apre comunque i passi da rifare.
  assert.equal(enrollmentOpening({ enabled: true, pending: true, revoked: true, steps: 3, fixes: 1, marker: { fix: true } }), 'fix');
  // Senza revoca resta tutto com'era.
  assert.equal(enrollmentOpening({ enabled: true, pending: true, steps: 3, fixes: 0, marker }), 'resume');
});

test('motivi solo-codice: la frase dal dizionario dell’app, per voce; codice sconosciuto = niente', () => {
  assert.equal(reasonLabel('photo', 'face_not_visible'), 'Il viso non si vede bene');
  assert.equal(reasonLabel('medical_certificate', { code: 'expired' }), 'È scaduto');
  assert.equal(reasonLabel('identity', { code: 'expired', label: '' }), 'La scadenza è passata');
  assert.equal(reasonLabel('other:patente_b', 'back_missing'), 'Manca il retro');
  assert.equal(reasonLabel('photo', { code: 'face_not_visible', label: 'Frase del server' }), 'Frase del server');
  assert.equal(reasonLabel('photo', 'boh'), '');
  const [fix] = dossierFixes([], [{ ...PHOTO, reasons: ['face_not_visible', 'boh'] }]);
  assert.equal(fixSentence(fix), 'Il viso non si vede bene.');
});

test('server senza `outstanding`: cosa resta si ricava dalle voci (rimandate fuori dalle mancanti, in verifica escluse)', () => {
  const { redo: _r, ...photoRedo } = { ...PHOTO, redo: null };
  const legacy: StudentDossierPayload = {
    enabled: true,
    done: 5,
    total: 8,
    complete: false,
    gate: 'approved',
    items: [
      { key: 'photo_signature', title: 'Foto e firma', state: 'todo', detail: null, value: null, fields: ['photo'], issues: [], redo: [photoRedo] },
      { key: 'medical_certificate', title: 'Certificato medico', state: 'todo', detail: null, value: null, fields: ['medicalCertificate'], issues: [] },
      { key: 'residence', title: 'Residenza', state: 'review', detail: null, value: null, fields: [], issues: [] },
      { key: 'guardian', title: 'Genitore', state: 'waiting', detail: null, value: null, fields: [], issues: [] },
    ],
  };
  assert.ok(legacy.enabled);
  const o = outstandingOf(legacy);
  assert.deepEqual(o.todo, [{ key: 'medical_certificate', title: 'Certificato medico', field: 'medicalCertificate' }]);
  assert.deepEqual(o.redo.map((r) => r.key), ['photo_signature']);
  assert.deepEqual(o.waiting, [{ key: 'guardian', title: 'Genitore' }]);
  assert.deepEqual(homeDossierState(legacy), {
    redo: { step: 'photo', title: 'Rifai la foto', reason: 'Lo sfondo non è chiaro' },
    missing: [{ key: 'todo:medical_certificate', step: 'medical', label: 'Certificato medico' }],
  });
});
