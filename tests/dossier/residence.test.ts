import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EMPTY_RESIDENCE,
  ITALIAN,
  matchPrefix,
  residencePatch,
  residenceProblems,
  splitAddress,
  wordStartsWith,
} from '../../src/fascicolo/residence';

test('toponimo a parte quando è uno di quelli del Ministero', () => {
  assert.deepEqual(splitAddress('Via Giuseppe  Verdi'), { streetType: 'Via', street: 'Giuseppe Verdi' });
  assert.deepEqual(splitAddress('Giuseppe Verdi'), { streetType: null, street: 'Giuseppe Verdi' });
  assert.deepEqual(splitAddress('Via'), { streetType: null, street: 'Via' });
});

test('m08: tutto compilato → PATCH confermato', () => {
  const d = {
    municipality: { code: 'F205', name: 'Milano', province: 'MI' },
    address: 'Via Giuseppe Verdi',
    number: ' 14 ',
    postalCode: '20121',
    citizenship: ITALIAN,
  };
  assert.deepEqual(residenceProblems(d), []);
  assert.deepEqual(residencePatch(d), {
    residenceMunicipalityCode: 'F205',
    residenceStreetType: 'Via',
    residenceStreet: 'Giuseppe Verdi',
    residenceNumber: '14',
    residencePostalCode: '20121',
    citizenship: 'ITA',
    confirm: true,
  });
});

test('cosa manca', () => {
  assert.deepEqual(residenceProblems(EMPTY_RESIDENCE), ['municipality', 'address', 'number', 'postalCode', 'citizenship']);
  assert.ok(residenceProblems({ ...EMPTY_RESIDENCE, postalCode: '2012' }).includes('postalCode'));
});

test('grassetto dei suggerimenti senza accenti', () => {
  assert.equal(matchPrefix('Milano', 'Mila'), 4);
  assert.equal(matchPrefix('Milis', 'Mila'), 3);
  assert.equal(matchPrefix('Città di Castello', 'citta'), 5);
});

test('cittadinanza: parole che cominciano con la ricerca', () => {
  assert.equal(wordStartsWith('Arabia Saudita', 'ita'), false);
  assert.equal(wordStartsWith('Costa d\'Avorio', 'avo'), true);
  assert.equal(wordStartsWith('Stati Uniti', 'uni'), true);
});
