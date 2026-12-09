import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  guardianNameValid,
  guardianPhoneE164,
  guardianReady,
  formatPhoneInput,
  maskedPhone,
  phoneForField,
} from '../../src/fascicolo/guardian';

test('nome e cognome come il server', () => {
    assert.equal(guardianNameValid('Marco Bianchi'), true);
    assert.equal(guardianNameValid('Anna De Luca'), true);
    assert.equal(guardianNameValid('Marco'), false);
    assert.equal(guardianNameValid('A B'), false);
});

test('cellulare: +39 davanti, niente fissi, altri prefissi a mano', () => {
    assert.equal(guardianPhoneE164('333 456 7890'), '+393334567890');
    assert.equal(guardianPhoneE164('02 8078 1316'), null);
    assert.equal(guardianPhoneE164('333 456'), null);
    assert.equal(guardianPhoneE164('+44 7700 900123'), '+447700900123');
    assert.equal(guardianPhoneE164('0044 7700 900123'), '+447700900123');
    assert.equal(guardianReady({ name: 'Marco Bianchi', phone: '333 456 7890' }), true);
    assert.equal(guardianReady({ name: 'Marco', phone: '333 456 7890' }), false);
});

test('numero mascherato e riaperto nel campo', () => {
    assert.equal(maskedPhone('+393334567890'), '333 ••• ••90');
    assert.equal(phoneForField('+393334567890'), '333 456 7890');
    assert.equal(phoneForField('+447700900123'), '+447700900123');
});

test('cellulare raggruppato mentre si scrive', () => {
  assert.equal(formatPhoneInput('33345678'), '333 456 78');
  assert.equal(formatPhoneInput('333 4567890'), '333 456 7890');
  assert.equal(formatPhoneInput('+44 7700'), '+44 7700');
});
