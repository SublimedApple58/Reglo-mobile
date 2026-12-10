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
 * Il conto che vede l'allievo, uguale in home, «In attesa di conferma» e
 * fascicolo: fatto = la sua parte è fatta (anche se la segreteria la sta
 * guardando o aspetta il genitore), manca = tocca ancora a lui. Così «4 di 7 ·
 * mancano 3» corrisponde sempre alle righe di «Da fare» e «Fatti».
 */
export const studentProgress = (items: readonly Pick<StudentDossierItem, 'state'>[]) => {
  const left = studentOpenCount(items);
  return { done: items.length - left, total: items.length, left };
};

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
