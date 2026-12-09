/**
 * REG-860 — genitore dei minorenni (anteprima m11). Logica pura del passo:
 * gli stessi controlli del server (`lib/autoscuole/enrollment/guardian.ts`),
 * così «Manda il link» si accende solo quando il server accetterebbe. Dal 9/12
 * basta il nome: il link lo manda l'allievo con la condivisione del telefono.
 */

/** Nome e cognome: almeno due parole con lettere, quattro lettere in tutto. */
export function guardianNameValid(raw: string): boolean {
  const parts = raw.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return false;
  return parts.every((p) => /[A-Za-zÀ-ÿ]/.test(p)) && parts.join('').replace(/[^A-Za-zÀ-ÿ]/g, '').length >= 4;
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? '';
