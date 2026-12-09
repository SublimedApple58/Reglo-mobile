/**
 * REG-855 — residenza e cittadinanza (anteprima m08,
 * plans/gestionale/anteprime-approvate/reg-844). File puro: si prova con
 * `npm run test:dossier`.
 *
 * Limiti del Ministero (li controlla anche il server, REG-845): toponimo ≤ 6,
 * indirizzo ≤ 34, civico ≤ 6, CAP 5 cifre; comune solo tra quelli di oggi.
 */
import type { PersonalDataPatch, PersonalDataView } from '../types/regloApi';

export type ResidenceMunicipality = { code: string; name: string; province: string | null };
export type Citizenship = { iso3: string; label: string };

export type ResidenceDraft = {
  municipality: ResidenceMunicipality | null;
  /** «Via Giuseppe Verdi» (toponimo e nome insieme, come si scrive). */
  address: string;
  number: string;
  postalCode: string;
  citizenship: Citizenship | null;
};

export const EMPTY_RESIDENCE: ResidenceDraft = { municipality: null, address: '', number: '', postalCode: '', citizenship: null };

export const ITALIAN: Citizenship = { iso3: 'ITA', label: 'Italiana' };

/** Toponimi che il Ministero accetta nel campo a parte (≤ 6 caratteri). */
const TOPONYMS = ['via', 'viale', 'piazza', 'corso', 'largo', 'vicolo', 'strada', 'borgo', 'salita', 'calle', 'rione', 'loc.', 'p.zza', 'v.le'];

/** «Via Giuseppe Verdi» → toponimo «Via» e indirizzo «Giuseppe Verdi». */
export function splitAddress(address: string): { streetType: string | null; street: string } {
  const clean = address.replace(/\s+/g, ' ').trim();
  const [first, ...rest] = clean.split(' ');
  if (rest.length && first && TOPONYMS.includes(first.toLowerCase())) {
    return { streetType: first, street: rest.join(' ') };
  }
  return { streetType: null, street: clean };
}

export const municipalityLabel = (m: ResidenceMunicipality) => (m.province ? `${m.name} (${m.province})` : m.name);

/** Dall'anagrafica salvata alla bozza. */
export function draftFromPersonal(view: PersonalDataView | null | undefined, countryName?: string | null): ResidenceDraft {
  if (!view) return EMPTY_RESIDENCE;
  const r = view.fields.residence;
  const c = view.fields.citizenship;
  return {
    municipality: r.municipality
      ? { code: r.municipality.code, name: r.municipality.name ?? r.municipality.code, province: r.municipality.province }
      : null,
    address: [r.streetType, r.street].filter(Boolean).join(' '),
    number: r.number ?? '',
    postalCode: r.postalCode ?? '',
    citizenship: !c ? null : c.toUpperCase() === 'ITA' ? ITALIAN : { iso3: c.toUpperCase(), label: countryName ?? c.toUpperCase() },
  };
}

export type ResidenceProblem = 'municipality' | 'address' | 'number' | 'postalCode' | 'citizenship';

/** Cosa manca o non va (nell'ordine dei campi). */
export function residenceProblems(d: ResidenceDraft): ResidenceProblem[] {
  const out: ResidenceProblem[] = [];
  const { streetType, street } = splitAddress(d.address);
  if (!d.municipality) out.push('municipality');
  if (!street || street.length > 34 || (streetType?.length ?? 0) > 6) out.push('address');
  if (!d.number.trim() || d.number.trim().length > 6) out.push('number');
  if (!/^\d{5}$/.test(d.postalCode.trim())) out.push('postalCode');
  if (!d.citizenship) out.push('citizenship');
  return out;
}

/** Il PATCH di «Continua»: residenza e cittadinanza, confermate. */
export function residencePatch(d: ResidenceDraft): PersonalDataPatch {
  const { streetType, street } = splitAddress(d.address);
  return {
    residenceMunicipalityCode: d.municipality?.code ?? null,
    residenceStreetType: streetType,
    residenceStreet: street,
    residenceNumber: d.number.trim(),
    residencePostalCode: d.postalCode.trim(),
    citizenship: d.citizenship?.iso3 ?? null,
    confirm: true,
  };
}

/** Una parola del nome comincia con quello che si scrive («ita» → Italia, non Arabia Saudita). */
export function wordStartsWith(name: string, query: string): boolean {
  const fold = (v: string) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const q = fold(query.trim());
  return !q || fold(name).split(/[\s'-]+/).some((w) => w.startsWith(q));
}

/** Le lettere che combaciano con la ricerca, per il grassetto dei suggerimenti (m08). */
export function matchPrefix(name: string, query: string): number {
  const fold = (v: string) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const a = fold(name);
  const b = fold(query.trim());
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  return i;
}
