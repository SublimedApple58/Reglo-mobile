import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EMPTY_MEDICAL,
  draftFromServer,
  medicalComplete,
  medicalHistoryMissing,
  medicalPatch,
  normalizeProtocol,
  protocolValid,
  targetCaseId,
} from '../../src/fascicolo/medicalCertificate';

const cert = (over = {}) => ({
  caseId: 'c1',
  licenseCategory: 'B',
  protocol: 'MI123456',
  visitAt: '2026-11-30',
  doctorType: 'commission' as const,
  expiresAt: '2027-05-30',
  restrictionCodes: [],
  lookupAvailable: false,
  state: 'ok' as const,
  issues: [],
  ...over,
});

test('protocollo come lo vuole il server', () => {
  assert.equal(normalizeProtocol(' mi 1234/ab '), 'MI1234/AB');
  assert.equal(protocolValid('mi 12'), true);
  assert.equal(protocolValid('ab'), false);
  assert.equal(protocolValid('AB#12'), false);
});

test('m10: senza foto non è completo; foto + protocollo + visita sì', () => {
  assert.equal(medicalComplete(EMPTY_MEDICAL, '2026-12-09'), false);
  const d = { ...EMPTY_MEDICAL, receipt: { uri: 'file://r.jpg' }, protocol: 'mi123456', visitAt: '2026-12-01' };
  assert.equal(medicalComplete(d, '2026-12-09'), true);
  assert.equal(medicalComplete({ ...d, visitAt: '2026-12-10' }, '2026-12-09'), false);
  assert.deepEqual(medicalPatch(d), { protocol: 'MI123456', visitAt: '2026-12-01', doctorType: 'monocratic' });
  assert.deepEqual(medicalPatch(d, 'c2'), { caseId: 'c2', protocol: 'MI123456', visitAt: '2026-12-01', doctorType: 'monocratic' });
});

test('bozza dal server: certificato e ricevuta salvati', () => {
  const receipt = {
    requirement: { key: 'medical_receipt', kind: 'medical_receipt', holder: 'student', label: 'Certificato medico', required: false, twoSided: false },
    status: 'ok',
    document: { id: 'd', documentType: null, number: null, issuer: null, issuedAt: null, expiresAt: null, confirmedAt: null, readAt: null, readData: null, front: 'https://r2/x', back: null },
  } as never;
  assert.deepEqual(draftFromServer(cert(), receipt), {
    receipt: { url: 'https://r2/x' },
    protocol: 'MI123456',
    visitAt: '2026-11-30',
    doctorType: 'commission',
  });
  assert.deepEqual(draftFromServer(null, null), EMPTY_MEDICAL);
});

test('pratica e anamnestico', () => {
  assert.equal(targetCaseId([cert()]), null);
  assert.equal(targetCaseId([cert({ caseId: 'a' }), cert({ caseId: 'b' })]), 'a');
  assert.equal(medicalHistoryMissing(undefined), false);
  assert.equal(medicalHistoryMissing([{ caseId: 'c1', verifiedAt: null }]), true);
  assert.equal(medicalHistoryMissing([{ caseId: 'c1', verifiedAt: '2026-12-01T10:00:00Z' }]), false);
});
