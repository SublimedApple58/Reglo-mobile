/**
 * REG-850 — dalla lettura del documento alle righe «Sono giusti?» (anteprime
 * m06 e m07, plans/gestionale/anteprime-approvate/reg-844). File puro: si
 * prova con `npm run test:dossier`.
 *
 * Una riga è «da guardare» quando l'affidabilità non è `high`: il dato si
 * mostra lo stesso, l'allievo lo conferma o lo corregge.
 */
import type {
  DocumentReading,
  DocumentReadFields,
  ReadableDocumentKind,
  ReadBirthPlace,
} from '../types/regloApi';

const MONTHS = [
  'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
  'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
];

/** `2010-04-12` → «12 aprile 2010». */
export function formatItalianDate(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1] ?? ''} ${m[1]}`.trim();
}

/** «CA12345AB» → «CA 12345 AB»: spazi dove si passa da lettere a cifre. */
export function formatDocumentNumber(value: string): string {
  return value.replace(/([A-Z])(?=\d)|(\d)(?=[A-Z])/g, '$1$2 ');
}

/** «Milano (MI)», «Albania»; per un comune soppresso anche com'è oggi. */
export function formatBirthPlace(place: ReadBirthPlace): string {
  if (place.kind === 'country') return place.name ?? place.code;
  const base = place.province ? `${place.name} (${place.province})` : place.name;
  if (!place.today) return base;
  const now = place.today.province ? `${place.today.name} (${place.today.province})` : place.today.name;
  return `${base}, oggi ${now}`;
}

export type ReadingRowKey =
  | 'firstName'
  | 'lastName'
  | 'taxCode'
  | 'birthDate'
  | 'birthPlace'
  | 'sex'
  | 'citizenship'
  | 'documentNumber'
  | 'issuedAt'
  | 'expiresAt'
  | 'issuer';

export type ReadingRow = {
  key: ReadingRowKey;
  label: string;
  value: string;
  /** Da guardare: letto ma non verificato (o in contrasto con altri dati). */
  attention: boolean;
};

/** Le righe di ogni documento, nell'ordine delle anteprime. */
const ROWS: Record<ReadableDocumentKind, ReadingRowKey[]> = {
  health_card: ['firstName', 'lastName', 'taxCode', 'birthDate', 'birthPlace', 'sex'],
  identity_card: ['documentNumber', 'expiresAt'],
  paper_identity_card: ['documentNumber', 'expiresAt'],
  passport: ['documentNumber', 'expiresAt'],
  residence_permit: ['documentNumber', 'expiresAt'],
  driving_license: ['documentNumber', 'issuedAt', 'expiresAt', 'issuer'],
};

function rowFor(key: ReadingRowKey, fields: DocumentReadFields): ReadingRow | null {
  const female = fields.sex?.value === 'F';
  switch (key) {
    case 'firstName':
    case 'lastName':
    case 'taxCode':
    case 'issuer': {
      const f = fields[key];
      if (!f) return null;
      const label = { firstName: 'Nome', lastName: 'Cognome', taxCode: 'Codice fiscale', issuer: 'Rilasciata da' }[key];
      return { key, label, value: f.value, attention: f.confidence !== 'high' };
    }
    case 'birthDate': {
      const f = fields.birthDate;
      if (!f) return null;
      return { key, label: female ? 'Nata il' : 'Nato il', value: formatItalianDate(f.value), attention: f.confidence !== 'high' };
    }
    case 'birthPlace': {
      const f = fields.birthPlace;
      if (!f) return null;
      return { key, label: 'A', value: formatBirthPlace(f.value), attention: f.confidence !== 'high' };
    }
    case 'sex': {
      const f = fields.sex;
      if (!f) return null;
      return { key, label: 'Sesso', value: f.value === 'F' ? 'Femmina' : 'Maschio', attention: f.confidence !== 'high' };
    }
    case 'citizenship': {
      const f = fields.citizenship;
      if (!f) return null;
      return { key, label: 'Cittadinanza', value: f.value, attention: f.confidence !== 'high' };
    }
    case 'documentNumber': {
      const f = fields.documentNumber;
      if (!f) return null;
      return { key, label: 'Numero', value: formatDocumentNumber(f.value), attention: f.confidence !== 'high' };
    }
    case 'issuedAt': {
      const f = fields.issuedAt;
      if (!f) return null;
      return { key, label: 'Rilasciata il', value: formatItalianDate(f.value), attention: f.confidence !== 'high' };
    }
    case 'expiresAt': {
      const f = fields.expiresAt;
      if (!f) return null;
      return { key, label: 'Scade il', value: formatItalianDate(f.value), attention: f.confidence !== 'high' };
    }
  }
}

/** Le righe da mostrare per il documento letto (solo quelle che si sono lette). */
export function readingRows(reading: DocumentReading): ReadingRow[] {
  return ROWS[reading.kind]
    .map((key) => rowFor(key, reading.fields))
    .filter((row): row is ReadingRow => row !== null);
}

/**
 * Cosa fare dopo la lettura:
 * - `confirm`: si è letto quanto serve, si mostra «Sono giusti?»;
 * - `manual`: non si è letto niente di utile, si passa a «Scrivi i dati a mano»
 *   con la foto accanto (mai un errore: la scansione resta valida).
 */
export function readingNextStep(reading: DocumentReading): 'confirm' | 'manual' {
  return readingRows(reading).length > 0 ? 'confirm' : 'manual';
}

/** Gli avvisi da mostrare all'allievo: solo quelli che lo riguardano, uno per tipo. */
export function studentNotices(reading: DocumentReading): string[] {
  const seen = new Set<string>();
  return reading.findings
    .filter((f) => f.severity !== 'notice' || f.code === 'document_kind_mismatch' || f.code === 'tax_code_not_read')
    .map((f) => f.message)
    .filter((m) => (seen.has(m) ? false : (seen.add(m), true)));
}

/** Testo e codici a barre di più pagine (fronte e retro) in una sola richiesta. */
export function mergePages(pages: ReadonlyArray<{ lines: string[]; barcodes: string[] }>): {
  lines: string[];
  barcodes: string[];
} {
  const lines = pages.flatMap((p) => p.lines).map((l) => l.trim()).filter(Boolean).slice(0, 400);
  const barcodes = [...new Set(pages.flatMap((p) => p.barcodes).map((b) => b.trim()).filter(Boolean))].slice(0, 20);
  return { lines: lines.map((l) => l.slice(0, 200)), barcodes: barcodes.map((b) => b.slice(0, 200)) };
}

/** Il segmentato di m07: «Carta d'identità · Patente · Passaporto». */
export const IDENTITY_DOCUMENT_OPTIONS: ReadonlyArray<{ kind: ReadableDocumentKind; label: string }> = [
  { kind: 'identity_card', label: "Carta d'identità" },
  { kind: 'driving_license', label: 'Patente' },
  { kind: 'passport', label: 'Passaporto' },
];
