import type { StudentDossierItem } from '../types/regloApi';

/**
 * m13 — il momento finale del fascicolo (REG-862, anteprima approvata).
 * Scatta quando all'allievo non resta più niente da fare: nessuna voce
 * `todo`. Possono restare voci che aspettano altri (la firma del genitore, il
 * contratto che l'autoscuola prepara) o che la segreteria guarda.
 */

/** Le voci che toccano ancora all'allievo. */
export const studentOpenCount = (items: readonly Pick<StudentDossierItem, 'state'>[]) =>
  items.filter((i) => i.state === 'todo').length;

/**
 * Scatta solo nel passaggio da «qualcosa da fare» a «niente»: chi riapre un
 * fascicolo già finito non lo rivede.
 */
export const shouldShowDoneMoment = (before: number | undefined, now: number) =>
  before !== undefined && before > 0 && now === 0;

/** La riga sotto «Fatto, Sara». */
export function doneMomentLine(
  items: readonly Pick<StudentDossierItem, 'key' | 'state'>[],
  guardianFirstName: string | null,
): string {
  const guardianWaiting = items.some((i) => i.key === 'guardian' && i.state === 'waiting');
  const contractWaiting = items.some((i) => i.key === 'contract' && i.state === 'waiting');
  const who = guardianFirstName?.trim() || null;
  const signature = who ? `la firma di ${who}` : 'la firma del genitore';
  if (guardianWaiting && contractWaiting) {
    return `Mancano ${signature} e il contratto, che l'autoscuola sta preparando.`;
  }
  if (guardianWaiting) return `Manca solo ${signature}. Appena arriva, il fascicolo va da solo all'autoscuola.`;
  if (contractWaiting) return "Manca solo il contratto: l'autoscuola lo sta preparando. Lo firmi appena è pronto.";
  if (items.some((i) => i.state === 'review')) return "Il fascicolo è arrivato all'autoscuola: ora lo controlla.";
  return "Il fascicolo è completo ed è arrivato all'autoscuola.";
}

/** «Sara Mancini» → «Sara». */
export const firstWord = (name: string | null | undefined) => name?.trim().split(/\s+/)[0] || null;
