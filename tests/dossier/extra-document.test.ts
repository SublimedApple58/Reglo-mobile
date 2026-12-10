import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EMPTY_EXTRA,
  extraChanged,
  extraComplete,
  extraCta,
  extraDraftFrom,
  extraNextSide,
  extraPatch,
} from '../../src/fascicolo/extraDocument';
import { identityChanged, type IdentityDraft } from '../../src/fascicolo/identityDocument';
import { medicalChanged, type MedicalDraft } from '../../src/fascicolo/medicalCertificate';

test('documento in più: una foto sola, poi «Salva»', () => {
  assert.equal(extraCta(EMPTY_EXTRA, false), 'Fotografa il documento');
  const d = { ...EMPTY_EXTRA, front: { uri: 'file:///a.jpg' } };
  assert.equal(extraNextSide(d, false), null);
  assert.equal(extraCta(d, false), 'Salva');
  assert.equal(extraComplete(d, false, false), true);
  assert.deepEqual(extraPatch(d, { front: 'k1' }, false), { frontKey: 'k1', confirm: true });
});

test('permesso di soggiorno: davanti, retro, numero e scadenza', () => {
  assert.equal(extraCta(EMPTY_EXTRA, true), 'Fotografa il davanti');
  const front = { ...EMPTY_EXTRA, front: { uri: 'file:///a.jpg' } };
  assert.equal(extraCta(front, true), 'Fotografa il retro');
  const both = { ...front, back: { uri: 'file:///b.jpg' } };
  assert.equal(extraComplete(both, true, true), false);
  const full = { ...both, number: 'i 1234 5678', expiresAt: '2028-03-01' };
  assert.equal(extraComplete(full, true, true), true);
  assert.deepEqual(extraPatch(full, { front: 'k1', back: 'k2' }, true), {
    frontKey: 'k1',
    backKey: 'k2',
    number: 'I12345678',
    expiresAt: '2028-03-01',
    confirm: true,
  });
});

test('passo rimandato: «Salva» solo se è cambiato qualcosa', () => {
  const saved = extraDraftFrom({
    requirement: { key: 'other:patente_b', kind: 'other', holder: 'student', label: 'Patente B', required: true, twoSided: false },
    status: 'review',
    document: {
      id: 'd1', documentType: null, number: null, issuer: null, issuedAt: null, expiresAt: null,
      confirmedAt: null, readAt: null, readData: null, front: 'https://x/front', back: null,
    },
  });
  assert.equal(extraChanged(saved, saved), false);
  assert.equal(extraChanged({ ...saved, front: { uri: 'file:///nuova.jpg' } }, saved), true);
});

test('documento d\'identità rimandato: stessi dati = niente «Salva»', () => {
  const saved: IdentityDraft = { type: 'identity_card', front: { url: 'u1' }, back: { url: 'u2' }, number: 'CA12345AB', expiresAt: '2031-05-20' };
  assert.equal(identityChanged(saved, saved), false);
  // Il numero riscritto con gli spazi è lo stesso numero.
  assert.equal(identityChanged({ ...saved, number: 'ca 12345 ab' }, saved), false);
  assert.equal(identityChanged({ ...saved, back: { uri: 'file:///retro.jpg' } }, saved), true);
  assert.equal(identityChanged({ ...saved, expiresAt: '2032-01-01' }, saved), true);
  assert.equal(identityChanged({ ...saved, type: 'passport' }, saved), true);
});

test('certificato medico rimandato: stessi dati = niente «Salva»', () => {
  const saved: MedicalDraft = { receipt: { url: 'u' }, protocol: 'RM2026/123456', visitAt: '2026-12-01', doctorType: 'monocratic' };
  assert.equal(medicalChanged(saved, saved), false);
  assert.equal(medicalChanged({ ...saved, protocol: 'rm2026/123456 ' }, saved), false);
  assert.equal(medicalChanged({ ...saved, receipt: { uri: 'file:///r.jpg' } }, saved), true);
  assert.equal(medicalChanged({ ...saved, doctorType: 'commission' }, saved), true);
});
