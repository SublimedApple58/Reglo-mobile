import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  formatBirthPlace,
  formatDocumentNumber,
  formatItalianDate,
  mergePages,
  readingNextStep,
  readingRows,
  studentNotices,
} from '../../src/dossier/documentReading';
import type { DocumentReading } from '../../src/types/regloApi';

const tessera: DocumentReading = {
  kind: 'health_card',
  mrz: null,
  findings: [],
  fields: {
    taxCode: { value: 'BNCSRA10D52F205Z', confidence: 'high', source: 'barcode' },
    lastName: { value: 'Bianchi', confidence: 'high', source: 'text' },
    firstName: { value: 'Sara', confidence: 'high', source: 'text' },
    sex: { value: 'F', confidence: 'high', source: 'tax_code' },
    birthDate: { value: '2010-04-12', confidence: 'high', source: 'tax_code' },
    birthPlace: {
      value: { kind: 'municipality', code: 'F205', name: 'Milano', province: 'MI', today: null },
      confidence: 'high',
      source: 'tax_code',
    },
  },
};

test('le righe della tessera sono quelle di m06, nell\'ordine', () => {
  assert.deepEqual(
    readingRows(tessera).map((r) => [r.label, r.value]),
    [
      ['Nome', 'Sara'],
      ['Cognome', 'Bianchi'],
      ['Codice fiscale', 'BNCSRA10D52F205Z'],
      ['Nata il', '12 aprile 2010'],
      ['A', 'Milano (MI)'],
      ['Sesso', 'Femmina'],
    ],
  );
  assert.equal(readingRows(tessera).some((r) => r.attention), false);
  assert.equal(readingNextStep(tessera), 'confirm');
});

test('la carta d\'identità mostra numero e scadenza (m07), i dati non verificati da guardare', () => {
  const cie: DocumentReading = {
    kind: 'identity_card',
    mrz: { documentKind: 'identity_card', fullyChecked: false },
    findings: [{ code: 'mrz_check_failed', severity: 'notice', message: 'Alcuni dati…' }],
    fields: {
      documentNumber: { value: 'CA12345AB', confidence: 'high', source: 'mrz' },
      expiresAt: { value: '2031-04-12', confidence: 'low', source: 'mrz' },
      lastName: { value: 'Bianchi', confidence: 'medium', source: 'mrz' },
    },
  };
  assert.deepEqual(readingRows(cie), [
    { key: 'documentNumber', label: 'Numero', value: 'CA 12345 AB', attention: false },
    { key: 'expiresAt', label: 'Scade il', value: '12 aprile 2031', attention: true },
  ]);
  assert.deepEqual(studentNotices(cie), []);
});

test('niente di letto: si scrive a mano', () => {
  const empty: DocumentReading = { kind: 'health_card', mrz: null, fields: {}, findings: [] };
  assert.equal(readingNextStep(empty), 'manual');
});

test('avvisi per l\'allievo: errori, cose da guardare e pochi avvisi utili', () => {
  const r: DocumentReading = {
    ...tessera,
    findings: [
      { code: 'tax_code_omocode', severity: 'notice', message: 'Omocodia' },
      { code: 'identity_document_expired', severity: 'error', message: 'Il documento d\'identità è scaduto.' },
      { code: 'document_kind_mismatch', severity: 'notice', message: 'Altro tipo' },
    ],
  };
  assert.deepEqual(studentNotices(r), ['Il documento d\'identità è scaduto.', 'Altro tipo']);
});

test('formati', () => {
  assert.equal(formatItalianDate('2031-01-05'), '5 gennaio 2031');
  assert.equal(formatDocumentNumber('YA1234567'), 'YA 1234567');
  assert.equal(
    formatBirthPlace({ kind: 'municipality', code: 'H579', name: 'Rossano', province: 'CS', today: { code: 'M403', name: 'Corigliano-Rossano', province: 'CS' } }),
    'Rossano (CS), oggi Corigliano-Rossano (CS)',
  );
  assert.equal(formatBirthPlace({ kind: 'country', code: 'Z100', name: 'Albania' }), 'Albania');
});

test('fronte e retro in una sola richiesta, nei limiti del server', () => {
  const merged = mergePages([
    { lines: [' BIANCHI ', ''], barcodes: ['X'] },
    { lines: ['x'.repeat(250)], barcodes: ['X', 'Y'] },
  ]);
  assert.deepEqual(merged.barcodes, ['X', 'Y']);
  assert.equal(merged.lines[0], 'BIANCHI');
  assert.equal(merged.lines[1].length, 200);
});
