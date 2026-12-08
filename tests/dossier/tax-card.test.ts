import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EMPTY_TAX_CARD,
  draftComplete,
  draftFromPersonalData,
  draftFromReading,
  patchFromDraft,
  taxCardRows,
  taxCodeLooksRight,
} from '../../src/fascicolo/taxCard';
import type { DocumentReading, PersonalDataView } from '../../src/types/regloApi';

const tessera: DocumentReading = {
  kind: 'health_card',
  mrz: null,
  findings: [],
  fields: {
    taxCode: { value: 'BNCSRA10D52F205Z', confidence: 'high', source: 'barcode' },
    lastName: { value: 'Bianchi', confidence: 'high', source: 'text' },
    firstName: { value: 'Sara', confidence: 'high', source: 'text' },
    birthDate: { value: '2010-04-12', confidence: 'high', source: 'tax_code' },
    sex: { value: 'F', confidence: 'high', source: 'tax_code' },
    birthPlace: {
      value: { kind: 'municipality', code: 'F205', name: 'Milano', province: 'MI', today: null },
      confidence: 'high',
      source: 'tax_code',
    },
  },
};

const saved: PersonalDataView = {
  userId: 'u1',
  displayName: 'Sara Bianchi',
  fields: {
    firstName: null,
    lastName: null,
    taxCode: null,
    sex: null,
    birthDate: '2010-04-12',
    birthMunicipality: null,
    birthCountry: { code: 'Z100', name: 'Albania' },
    birthForeignPlace: null,
    citizenship: null,
    residence: { municipality: null, streetType: null, street: null, number: null, postalCode: null },
  },
  confirmedAt: null,
  suggestedSplit: { firstName: 'Sara', lastName: 'Bianchi' },
};

test('le righe di «Sono giusti?» nell’ordine dell’anteprima m06', () => {
  const rows = taxCardRows(draftFromReading(tessera));
  assert.deepEqual(
    rows.map((r) => [r.label, r.value]),
    [
      ['Nome', 'Sara'],
      ['Cognome', 'Bianchi'],
      ['Codice fiscale', 'BNCSRA10D52F205Z'],
      ['Nata il', '12 aprile 2010'],
      ['A', 'Milano (MI)'],
      ['Sesso', 'Femmina'],
    ],
  );
});

test('dall’anagrafica salvata: nome diviso proposto, stato estero', () => {
  const d = draftFromPersonalData(saved);
  assert.equal(d.firstName, 'Sara');
  assert.equal(d.lastName, 'Bianchi');
  assert.deepEqual(d.birthPlace, { kind: 'country', code: 'Z100', name: 'Albania' });
  assert.equal(draftComplete(d), false);
});

test('la lettura vince, il resto resta', () => {
  const partial: DocumentReading = { ...tessera, fields: { taxCode: tessera.fields.taxCode } };
  const d = draftFromReading(partial, draftFromPersonalData(saved));
  assert.equal(d.taxCode, 'BNCSRA10D52F205Z');
  assert.equal(d.firstName, 'Sara');
  assert.equal(d.birthPlace?.kind, 'country');
});

test('PATCH: comune o stato, mai tutti e due; sempre confermato', () => {
  const d = draftFromReading(tessera);
  assert.equal(draftComplete(d), true);
  assert.deepEqual(patchFromDraft({ ...d, taxCode: 'bncsra10d52 f205z' }), {
    firstName: 'Sara',
    lastName: 'Bianchi',
    taxCode: 'BNCSRA10D52F205Z',
    sex: 'F',
    birthDate: '2010-04-12',
    birthMunicipalityCode: 'F205',
    confirm: true,
  });
  const abroad = patchFromDraft({ ...d, birthPlace: { kind: 'country', code: 'Z100', name: 'Albania' } });
  assert.equal(abroad.birthCountry, 'Z100');
  assert.equal('birthMunicipalityCode' in abroad, false);
});

test('forma del codice fiscale', () => {
  assert.equal(taxCodeLooksRight('BNCSRA10D52F205Z'), true);
  assert.equal(taxCodeLooksRight('bncsra10d52f205z'), true);
  assert.equal(taxCodeLooksRight('BNCSRA10D52F205'), false);
  assert.equal(draftComplete(EMPTY_TAX_CARD), false);
});
