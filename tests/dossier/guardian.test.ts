import assert from 'node:assert/strict';
import { test } from 'node:test';
import { firstName, guardianNameValid } from '../../src/fascicolo/guardian';

test('nome e cognome come il server', () => {
  assert.equal(guardianNameValid('Marco Bianchi'), true);
  assert.equal(guardianNameValid('Anna De Luca'), true);
  assert.equal(guardianNameValid('Marco'), false);
  assert.equal(guardianNameValid('A B'), false);
});

test('nome di battesimo per i titoli', () => {
  assert.equal(firstName('  Marco Bianchi '), 'Marco');
});
