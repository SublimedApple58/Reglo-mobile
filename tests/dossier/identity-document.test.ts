import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EMPTY_IDENTITY,
  applyReading,
  draftFromDocument,
  identityComplete,
  identityCta,
  identityPatch,
  nextSide,
  shownNumber,
} from '../../src/fascicolo/identityDocument';
import type { DocumentReading } from '../../src/types/regloApi';

const back: DocumentReading = {
  kind: 'identity_card',
  mrz: { documentKind: 'identity_card', fullyChecked: true },
  findings: [],
  fields: {
    documentNumber: { value: 'CA12345AB', confidence: 'high', source: 'mrz' },
    expiresAt: { value: '2031-04-12', confidence: 'high', source: 'mrz' },
  },
};

test('m07: davanti fatto → «Fotografa il retro»; tutte e due → «Salva»', () => {
  assert.equal(identityCta(EMPTY_IDENTITY), 'Fotografa il davanti');
  const front = { ...EMPTY_IDENTITY, front: { uri: 'file:///f.jpg' } };
  assert.equal(nextSide(front), 'back');
  assert.equal(identityCta(front), 'Fotografa il retro');
  const both = applyReading({ ...front, back: { uri: 'file:///b.jpg' } }, back);
  assert.equal(identityCta(both), 'Salva');
  assert.equal(identityComplete(both), true);
  assert.equal(shownNumber(both.number), 'CA 12345 AB');
});

test('passaporto: una pagina sola', () => {
  const p = { ...EMPTY_IDENTITY, type: 'passport' as const };
  assert.equal(identityCta(p), 'Fotografa la pagina');
  assert.equal(nextSide({ ...p, front: { uri: 'x' } }), null);
});

test('PUT: chiavi solo delle foto nuove, numero pulito, confermato', () => {
  const d = { ...EMPTY_IDENTITY, front: { url: 'https://r2/f' }, back: { uri: 'file:///b.jpg' }, number: 'ca 12345 ab', expiresAt: '2031-04-12' };
  assert.deepEqual(identityPatch(d, { back: 'k/back.jpg' }), {
    documentType: 'identity_card',
    backKey: 'k/back.jpg',
    number: 'CA12345AB',
    expiresAt: '2031-04-12',
    confirm: true,
  });
});

test('dal documento salvato', () => {
  const d = draftFromDocument({
    requirement: { key: 'identity', kind: 'identity', holder: 'student', label: "Documento d'identità", required: true, twoSided: true },
    status: 'review',
    document: {
      id: 'd1', documentType: 'driving_license', number: 'U1234567X', issuer: null, issuedAt: null,
      expiresAt: '2030-01-01T00:00:00.000Z', confirmedAt: null, readAt: null, readData: null, front: 'https://r2/f', back: null,
    },
  });
  assert.equal(d.type, 'driving_license');
  assert.equal(d.expiresAt, '2030-01-01');
  assert.equal(nextSide(d), 'back');
});
