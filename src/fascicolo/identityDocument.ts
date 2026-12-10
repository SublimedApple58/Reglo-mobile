/**
 * REG-854 — documento d'identità (anteprima m07,
 * plans/gestionale/anteprime-approvate/reg-844): tipo sul segmentato
 * (carta, patente, passaporto), davanti e dietro, numero e scadenza letti dal
 * telefono (REG-850) o scritti a mano. File puro: si prova con
 * `npm run test:dossier`.
 */
import { formatDocumentNumber } from '../dossier/documentReading';
import type {
  DocumentReading,
  IdentityDocumentType,
  ReadableDocumentKind,
  StudentDocumentItem,
  StudentDocumentPatch,
} from '../types/regloApi';

/** Il segmentato di m07. */
export const IDENTITY_TYPES: ReadonlyArray<{ value: IdentityDocumentType; label: string }> = [
  { value: 'identity_card', label: "Carta d'identità" },
  { value: 'driving_license', label: 'Patente' },
  { value: 'passport', label: 'Passaporto' },
];

/** Come lo legge il server (`POST /api/documents/read`). */
export const READING_KIND: Record<IdentityDocumentType, ReadableDocumentKind> = {
  identity_card: 'identity_card',
  paper_identity_card: 'paper_identity_card',
  driving_license: 'driving_license',
  passport: 'passport',
};

export type Side = 'front' | 'back';

/** Il passaporto ha una pagina sola (quella con la foto); gli altri davanti e dietro. */
export const sidesFor = (type: IdentityDocumentType): Side[] => (type === 'passport' ? ['front'] : ['front', 'back']);

export const SIDE_LABEL: Record<IdentityDocumentType, Record<Side, string>> = {
  identity_card: { front: 'Davanti', back: 'Dietro' },
  paper_identity_card: { front: 'Davanti', back: 'Dietro' },
  driving_license: { front: 'Davanti', back: 'Dietro' },
  passport: { front: 'Pagina con la foto', back: '' },
};

/** Una faccia: foto nuova sul telefono (`uri`), foto già salvata (`url`), o niente. */
export type SideImage = { uri?: string | null; url?: string | null };

export type IdentityDraft = {
  type: IdentityDocumentType;
  front: SideImage | null;
  back: SideImage | null;
  /** «CA12345AB» (senza spazi). */
  number: string;
  /** `YYYY-MM-DD` */
  expiresAt: string | null;
};

export const EMPTY_IDENTITY: IdentityDraft = { type: 'identity_card', front: null, back: null, number: '', expiresAt: null };

const asType = (v: string | null | undefined): IdentityDocumentType =>
  v === 'passport' || v === 'driving_license' || v === 'paper_identity_card' || v === 'identity_card' ? v : 'identity_card';

/** Dal documento già salvato (se c'è) alla bozza. */
export function draftFromDocument(item: StudentDocumentItem | null | undefined): IdentityDraft {
  const doc = item?.document;
  if (!doc) return EMPTY_IDENTITY;
  return {
    type: asType(doc.documentType),
    front: doc.front ? { url: doc.front } : null,
    back: doc.back ? { url: doc.back } : null,
    number: doc.number ?? '',
    expiresAt: doc.expiresAt ? doc.expiresAt.slice(0, 10) : null,
  };
}

/** Numero e scadenza letti da una faccia: quello che si è letto vince, il resto resta. */
export function applyReading(d: IdentityDraft, reading: DocumentReading | null): IdentityDraft {
  if (!reading) return d;
  return {
    ...d,
    number: reading.fields.documentNumber?.value ?? d.number,
    expiresAt: reading.fields.expiresAt?.value ?? d.expiresAt,
  };
}

/** La prossima faccia da fotografare, o `null` se ci sono tutte. */
export const nextSide = (d: IdentityDraft): Side | null => sidesFor(d.type).find((side) => !d[side]) ?? null;

/** Le foto ci sono, numero e scadenza anche. */
export const identityComplete = (d: IdentityDraft) =>
  nextSide(d) === null && d.number.replace(/\s+/g, '').length >= 5 && Boolean(d.expiresAt);

/**
 * È cambiato qualcosa rispetto al documento salvato? Serve nel passo rimandato
 * dalla segreteria («Da sistemare»): rimandare gli stessi identici dati non
 * chiude la richiesta, quindi «Salva» si accende solo con una foto nuova, o con
 * tipo, numero o scadenza diversi.
 */
export function identityChanged(d: IdentityDraft, saved: IdentityDraft): boolean {
  const clean = (n: string) => n.replace(/\s+/g, '').toUpperCase();
  return (
    Boolean(d.front?.uri || d.back?.uri) ||
    d.type !== saved.type ||
    clean(d.number) !== clean(saved.number) ||
    (d.expiresAt ?? null) !== (saved.expiresAt ?? null)
  );
}

/** Testo della CTA (m07: «Fotografa il retro»). */
export function identityCta(d: IdentityDraft): string {
  const side = nextSide(d);
  if (side === 'front') return d.type === 'passport' ? 'Fotografa la pagina' : 'Fotografa il davanti';
  if (side === 'back') return 'Fotografa il retro';
  return 'Salva';
}

/** Il numero com'è stampato («CA 12345 AB»). */
export const shownNumber = (n: string) => formatDocumentNumber(n.replace(/\s+/g, '').toUpperCase());

/** Il PUT della voce `identity`: le chiavi solo delle foto nuove; sempre confermato. */
export function identityPatch(
  d: IdentityDraft,
  keys: Partial<Record<Side, string>>,
  readData?: unknown,
): StudentDocumentPatch {
  return {
    documentType: d.type,
    ...(keys.front ? { frontKey: keys.front } : {}),
    ...(keys.back ? { backKey: keys.back } : {}),
    ...(d.type === 'passport' && !d.back ? { backKey: null } : {}),
    number: d.number.replace(/\s+/g, '').toUpperCase(),
    expiresAt: d.expiresAt,
    ...(readData !== undefined ? { readData } : {}),
    confirm: true,
  };
}
