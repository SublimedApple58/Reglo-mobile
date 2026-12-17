import assert from 'node:assert/strict';
import { test } from 'node:test';
import { APP_BLOCKED_COOLDOWN_MS, createAppBlockedGate, isAppBlockedResponse, isDossierPath } from '../../src/services/appBlocked';

// REG-981 «Blocca app» — contratto reglo/plans/gestionale/reg-981-contratto-api.md §6.

const BLOCKED = {
  success: false,
  code: 'APP_BLOCKED',
  message: "L'autoscuola ha bloccato l'app: completa il fascicolo per rientrare.",
};

test('APP_BLOCKED su una prenotazione o sugli slot: si rilegge il fascicolo', () => {
  assert.equal(isAppBlockedResponse('/api/autoscuole/booking-requests', BLOCKED), true);
  assert.equal(isAppBlockedResponse('/api/autoscuole/waitlist/offers/o1/respond', BLOCKED), true);
  assert.equal(isAppBlockedResponse('/api/autoscuole/swap/offers/o1/respond', BLOCKED), true);
});

test('il codice si legge solo da `code`, mai dal message', () => {
  assert.equal(isAppBlockedResponse('/api/autoscuole/booking-requests', { success: false, message: 'APP_BLOCKED' }), false);
  assert.equal(isAppBlockedResponse('/api/autoscuole/booking-requests', { success: false, code: 'NOT_ELIGIBLE', message: BLOCKED.message }), false);
  assert.equal(isAppBlockedResponse('/api/autoscuole/booking-requests', null), false);
});

test('fascicolo e documenti non fanno mai scattare il blocco (niente loop di riletture)', () => {
  for (const path of [
    '/api/autoscuole/me/fascicolo',
    '/api/autoscuole/me/fascicolo?x=1',
    'api/autoscuole/me/fascicolo',
    '/autoscuole/me/fascicolo',
    '/api/students/me/documents',
    '/api/students/me/documents/uploads',
    '/api/students/me/documents/identity',
    '/api/students/me/personal-data',
    '/api/students/me/medical-certificate',
    '/api/students/me/contract',
    '/api/students/me/guardian/link',
    '/api/documents/read',
  ]) {
    assert.equal(isDossierPath(path), true, path);
    assert.equal(isAppBlockedResponse(path, BLOCKED), false, path);
  }
  // Un prefisso simile non è il fascicolo.
  assert.equal(isDossierPath('/api/autoscuole/me/fascicolo-extra'), false);
  assert.equal(isDossierPath('/api/autoscuole/me'), false);
});

test('più rifiuti di fila = una sola rilettura ogni 5 s', () => {
  const gate = createAppBlockedGate();
  assert.equal(gate(1_000), true);
  assert.equal(gate(1_100), false);
  assert.equal(gate(1_000 + APP_BLOCKED_COOLDOWN_MS - 1), false);
  assert.equal(gate(1_000 + APP_BLOCKED_COOLDOWN_MS), true);
});
