/**
 * Impaginazione del titolo di un blocco istruttore in agenda (segnalazione
 * Ricca, 11/12/2026). Regole:
 * - si va a capo SOLO tra parole, mai dentro una parola;
 * - se la parola più lunga non entra nella larghezza, il testo si
 *   rimpicciolisce (fino a `minScale`) per farla entrare;
 * - oltre quel limite la riga si tronca con «…» (lo fa il <Text> a riga
 *   singola che la disegna), e se le righe non bastano l'ultima raccoglie il
 *   resto e si tronca.
 *
 * Funzione pura: le larghezze arrivano misurate alla dimensione piena.
 */
export type BlockTitleLayout = { scale: number; lines: string[] };

export function layoutBlockTitle(input: {
  words: string[];
  /** Larghezza di ogni parola alla dimensione piena. */
  widths: number[];
  /** Larghezza di uno spazio alla dimensione piena. */
  spaceWidth: number;
  /** Spazio orizzontale disponibile. */
  available: number;
  /** Altezza disponibile e interlinea alla dimensione piena. */
  availableHeight: number;
  lineHeight: number;
  minScale?: number;
}): BlockTitleLayout {
  const { words, widths, spaceWidth, available, availableHeight, lineHeight } = input;
  const minScale = input.minScale ?? 0.75;
  if (words.length === 0) return { scale: 1, lines: [] };
  const widest = Math.max(...widths);
  const scale = widest > available && widest > 0 ? Math.max(minScale, available / widest) : 1;
  const maxLines = Math.max(1, Math.floor(availableHeight / (lineHeight * scale)));

  const lines: string[] = [];
  let current: string[] = [];
  let currentWidth = 0;
  words.forEach((word, i) => {
    const w = widths[i] * scale;
    if (current.length === 0) {
      current = [word];
      currentWidth = w;
      return;
    }
    const next = currentWidth + spaceWidth * scale + w;
    if (next <= available) {
      current.push(word);
      currentWidth = next;
    } else {
      lines.push(current.join(' '));
      current = [word];
      currentWidth = w;
    }
  });
  if (current.length) lines.push(current.join(' '));

  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines - 1);
    kept.push(lines.slice(maxLines - 1).join(' '));
    return { scale, lines: kept };
  }
  return { scale, lines };
}
