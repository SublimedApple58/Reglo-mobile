/**
 * REG-853 — tessera sanitaria e codice fiscale (anteprime m04–m06,
 * plans/gestionale/anteprime-approvate/reg-844). File puro: dalla lettura
 * della tessera (REG-850) o dall'anagrafica salvata (REG-845) alla bozza che
 * l'allievo conferma o corregge, e dalla bozza al PATCH dell'anagrafica.
 * Si prova con `npm run test:dossier`.
 */
import { formatItalianDate } from '../dossier/documentReading';
import type { DocumentReading, PersonalDataPatch, PersonalDataView } from '../types/regloApi';

/** Luogo di nascita: un comune dell'elenco ufficiale o uno stato estero. */
export type BirthPlace =
  | { kind: 'municipality'; code: string; name: string; province: string | null }
  | { kind: 'country'; code: string; name: string };

export type TaxCardDraft = {
  firstName: string;
  lastName: string;
  taxCode: string;
  /** `YYYY-MM-DD` */
  birthDate: string | null;
  birthPlace: BirthPlace | null;
  sex: 'M' | 'F' | null;
};

export const EMPTY_TAX_CARD: TaxCardDraft = {
  firstName: '',
  lastName: '',
  taxCode: '',
  birthDate: null,
  birthPlace: null,
  sex: null,
};

/** «Milano (MI)», «Albania». */
export const birthPlaceLabel = (place: BirthPlace) =>
  place.kind === 'municipality' && place.province ? `${place.name} (${place.province})` : place.name;

/** Codice fiscale come lo vuole il server: maiuscolo, senza spazi. */
export const cleanTaxCode = (value: string) => value.replace(/\s+/g, '').toUpperCase();

/** Forma del codice fiscale (la lettera di controllo la guarda il server). */
export const taxCodeLooksRight = (value: string) =>
  /^[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/.test(cleanTaxCode(value));

/** Dall'anagrafica salvata (o dal nome di oggi diviso in due) alla bozza. */
export function draftFromPersonalData(view: PersonalDataView | null | undefined): TaxCardDraft {
  if (!view) return EMPTY_TAX_CARD;
  const f = view.fields;
  const split = view.suggestedSplit;
  const place: BirthPlace | null = f.birthMunicipality
    ? {
        kind: 'municipality',
        code: f.birthMunicipality.code,
        name: f.birthMunicipality.name ?? f.birthMunicipality.code,
        province: f.birthMunicipality.province,
      }
    : f.birthCountry
      ? { kind: 'country', code: f.birthCountry.code, name: f.birthCountry.name ?? f.birthCountry.code }
      : null;
  return {
    firstName: f.firstName ?? split?.firstName ?? '',
    lastName: f.lastName ?? split?.lastName ?? '',
    taxCode: f.taxCode ?? '',
    birthDate: f.birthDate,
    birthPlace: place,
    sex: f.sex,
  };
}

/**
 * Dalla lettura della tessera alla bozza: quello che si è letto vince, il
 * resto resta com'era (anagrafica salvata).
 */
export function draftFromReading(reading: DocumentReading, base: TaxCardDraft = EMPTY_TAX_CARD): TaxCardDraft {
  const r = reading.fields;
  const place = r.birthPlace?.value;
  const birthPlace: BirthPlace | null = !place
    ? base.birthPlace
    : place.kind === 'municipality'
      ? { kind: 'municipality', code: place.code, name: place.name, province: place.province }
      : { kind: 'country', code: place.code, name: place.name ?? place.code };
  return {
    firstName: r.firstName?.value ?? base.firstName,
    lastName: r.lastName?.value ?? base.lastName,
    taxCode: r.taxCode?.value ?? base.taxCode,
    birthDate: r.birthDate?.value ?? base.birthDate,
    birthPlace,
    sex: r.sex?.value ?? base.sex,
  };
}

/** Tutto quello che serve per salvare c'è (e il codice fiscale ha la forma giusta). */
export const draftComplete = (d: TaxCardDraft) =>
  Boolean(d.firstName.trim() && d.lastName.trim() && taxCodeLooksRight(d.taxCode) && d.birthDate && d.birthPlace && d.sex);

/** Il PATCH di «Sono giusti» / «Salva»: tutti i campi della tessera, confermati. */
export function patchFromDraft(d: TaxCardDraft): PersonalDataPatch {
  return {
    firstName: d.firstName.trim(),
    lastName: d.lastName.trim(),
    taxCode: cleanTaxCode(d.taxCode),
    sex: d.sex,
    birthDate: d.birthDate,
    ...(d.birthPlace?.kind === 'country'
      ? { birthCountry: d.birthPlace.code }
      : { birthMunicipalityCode: d.birthPlace?.code ?? null }),
    confirm: true,
  };
}

export type TaxCardRow = { key: 'firstName' | 'lastName' | 'taxCode' | 'birthDate' | 'birthPlace' | 'sex'; label: string; value: string };

/** Le righe di «Sono giusti?» (m06), nell'ordine dell'anteprima. */
export function taxCardRows(d: TaxCardDraft): TaxCardRow[] {
  const rows: TaxCardRow[] = [];
  if (d.firstName) rows.push({ key: 'firstName', label: 'Nome', value: d.firstName });
  if (d.lastName) rows.push({ key: 'lastName', label: 'Cognome', value: d.lastName });
  if (d.taxCode) rows.push({ key: 'taxCode', label: 'Codice fiscale', value: cleanTaxCode(d.taxCode) });
  if (d.birthDate) rows.push({ key: 'birthDate', label: birthDateLabel(d.sex), value: formatItalianDate(d.birthDate) });
  if (d.birthPlace) rows.push({ key: 'birthPlace', label: 'A', value: birthPlaceLabel(d.birthPlace) });
  if (d.sex) rows.push({ key: 'sex', label: 'Sesso', value: d.sex === 'F' ? 'Femmina' : 'Maschio' });
  return rows;
}

/** «Nata il» / «Nato il»; senza sesso «Data di nascita». */
export const birthDateLabel = (sex: 'M' | 'F' | null) => (sex === 'F' ? 'Nata il' : sex === 'M' ? 'Nato il' : 'Data di nascita');
