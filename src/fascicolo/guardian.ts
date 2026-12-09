/**
 * REG-860 — genitore dei minorenni (anteprima m11). Logica pura del passo:
 * gli stessi controlli del server (`lib/autoscuole/enrollment/guardian.ts`),
 * così «Manda il link» si accende solo quando il server accetterebbe.
 */

export type GuardianDraft = { name: string; phone: string };

export const EMPTY_GUARDIAN: GuardianDraft = { name: '', phone: '' };

/** Nome e cognome: almeno due parole con lettere, quattro lettere in tutto. */
export function guardianNameValid(raw: string): boolean {
  const parts = raw.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return false;
  return parts.every((p) => /[A-Za-zÀ-ÿ]/.test(p)) && parts.join('').replace(/[^A-Za-zÀ-ÿ]/g, '').length >= 4;
}

/** Il campo mostra «+39» davanti finché non si scrive un altro prefisso. */
export const hasOwnPrefix = (raw: string) => /^\s*(\+|00)/.test(raw);

/** Numero da mandare al server: con +39 se non c'è un prefisso. */
export function guardianPhoneE164(raw: string): string | null {
  const digits = raw.replace(/[\s.\-()]/g, '');
  if (hasOwnPrefix(raw)) {
    const n = digits.startsWith('00') ? `+${digits.slice(2)}` : digits;
    return /^\+\d{8,15}$/.test(n) ? n : null;
  }
  if (!/^\d+$/.test(digits)) return null;
  const n = `+39${digits.replace(/^39(?=3\d{8,9}$)/, '')}`;
  // Solo cellulari italiani (3xx): un fisso non riceve SMS.
  return /^\+393\d{8,9}$/.test(n) ? n : null;
}

export const guardianReady = (d: GuardianDraft) => guardianNameValid(d.name) && guardianPhoneE164(d.phone) !== null;

/** «+39 333 456 7890» → «333 ••• ••90» (come la firma col codice, m12). */
export function maskedPhone(e164: string | null | undefined): string {
  if (!e164) return '';
  const local = e164.startsWith('+39') ? e164.slice(3) : e164;
  if (local.length < 6) return local;
  return `${local.slice(0, 3)} ••• ••${local.slice(-2)}`;
}

/** Il campo cellulare riaperto da un numero salvato: senza +39 (lo mostra il campo). */
export const phoneForField = (e164: string | null | undefined) =>
  !e164 ? '' : e164.startsWith('+39') ? e164.slice(3).replace(/^(\d{3})(\d{3})(\d+)$/, '$1 $2 $3') : e164;

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? '';

/** Cellulare italiano mentre si scrive: «333 456 7890» (come nell'anteprima m11). Altri prefissi restano come sono. */
export function formatPhoneInput(raw: string): string {
  if (hasOwnPrefix(raw)) return raw;
  const d = raw.replace(/\D/g, '').slice(0, 11);
  return [d.slice(0, 3), d.slice(3, 6), d.slice(6)].filter(Boolean).join(' ');
}
