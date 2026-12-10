import type { StudentDocumentItem, StudentDocumentPatch } from '../types/regloApi';

/**
 * Flusso unico (10/12/2026) — il passo di caricamento dei documenti che non
 * hanno una schermata loro: il **permesso di soggiorno** (cittadini extra-UE)
 * e i **documenti in più** chiesti dall'autoscuola (`other:<chiave>`, es.
 * «Patente B già posseduta»). Una o due foto e, per il permesso, numero e
 * scadenza. Serve sia al primo caricamento sia quando la segreteria rimanda
 * indietro il documento («Da sistemare»). File puro: `npm run test:dossier`.
 */
export type ExtraSide = 'front' | 'back';
export type ExtraImage = { uri?: string | null; url?: string | null };

export type ExtraDraft = {
  front: ExtraImage | null;
  back: ExtraImage | null;
  number: string;
  /** `YYYY-MM-DD` */
  expiresAt: string | null;
};

export const EMPTY_EXTRA: ExtraDraft = { front: null, back: null, number: '', expiresAt: null };

/** La voce del server (`GET /api/students/me/documents`) per questo documento. */
export const PERMIT_KEY = 'residence_permit';

/** Numero e scadenza si chiedono solo per il permesso di soggiorno. */
export const extraAsksDetails = (requirementKey: string) => requirementKey === PERMIT_KEY;

export const extraSides = (twoSided: boolean): ExtraSide[] => (twoSided ? ['front', 'back'] : ['front']);

export function extraDraftFrom(item: StudentDocumentItem | null | undefined): ExtraDraft {
  const doc = item?.document;
  if (!doc) return EMPTY_EXTRA;
  return {
    front: doc.front ? { url: doc.front } : null,
    back: doc.back ? { url: doc.back } : null,
    number: doc.number ?? '',
    expiresAt: doc.expiresAt ? doc.expiresAt.slice(0, 10) : null,
  };
}

export const extraNextSide = (d: ExtraDraft, twoSided: boolean): ExtraSide | null =>
  extraSides(twoSided).find((side) => !d[side]) ?? null;

const clean = (n: string) => n.replace(/\s+/g, '').toUpperCase();

/** Le foto ci sono (e, per il permesso, numero e scadenza). */
export const extraComplete = (d: ExtraDraft, twoSided: boolean, details: boolean) =>
  extraNextSide(d, twoSided) === null && (!details || (clean(d.number).length >= 5 && Boolean(d.expiresAt)));

/** È cambiato qualcosa rispetto a quello salvato? («Salva» del passo rimandato.) */
export const extraChanged = (d: ExtraDraft, saved: ExtraDraft) =>
  Boolean(d.front?.uri || d.back?.uri) || clean(d.number) !== clean(saved.number) || (d.expiresAt ?? null) !== (saved.expiresAt ?? null);

export function extraCta(d: ExtraDraft, twoSided: boolean): string {
  const side = extraNextSide(d, twoSided);
  if (side === 'front') return twoSided ? 'Fotografa il davanti' : 'Fotografa il documento';
  if (side === 'back') return 'Fotografa il retro';
  return 'Salva';
}

/** Il PUT della voce: le chiavi solo delle foto nuove; sempre confermato. */
export function extraPatch(d: ExtraDraft, keys: Partial<Record<ExtraSide, string>>, details: boolean): StudentDocumentPatch {
  return {
    ...(keys.front ? { frontKey: keys.front } : {}),
    ...(keys.back ? { backKey: keys.back } : {}),
    ...(details ? { number: clean(d.number), expiresAt: d.expiresAt } : {}),
    confirm: true,
  };
}

/** `other:patente_b` → la chiave per il nome del passo nel percorso. */
export const isExtraStep = (step: string): step is `other:${string}` => step.startsWith('other:');
