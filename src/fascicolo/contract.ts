/**
 * REG-858 — contratto e informativa dell'autoscuola, in «Markdown semplice»
 * (editor REG-864): titoli (#), elenchi (-), paragrafi. Si legge riga per riga
 * come la pagina del genitore (REG-861), così i titoli non finiscono attaccati
 * al paragrafo.
 */
export type ContractBlock = { kind: 'h' | 'p'; text: string } | { kind: 'ul'; items: string[] };

export function parseContract(body: string): ContractBlock[] {
  const out: ContractBlock[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push({ kind: 'p', text: para.join(' ') });
    para = [];
  };
  for (const raw of body.replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    if (!line) {
      flush();
    } else if (line.startsWith('#')) {
      flush();
      out.push({ kind: 'h', text: line.replace(/^#+\s*/, '') });
    } else if (/^[-*]\s/.test(line)) {
      flush();
      const last = out[out.length - 1];
      const item = line.replace(/^[-*]\s/, '');
      if (last?.kind === 'ul') last.items.push(item);
      else out.push({ kind: 'ul', items: [item] });
    } else {
      para.push(line);
    }
  }
  flush();
  return out;
}

/** La casella del passo (variante dell'allievo della casella approvata per il genitore). */
export const STUDENT_CONSENT_TEXT = "Ho letto il contratto e l'informativa privacy e li accetto.";

/** Piano 008, tavola 8: la casella accanto alla pagina del contratto. */
export const STUDENT_CONSENT_TEXT_SHORT = 'Ho letto e accetto';

/** Sottotitolo del passo: al minorenne si dice che firma la sua parte. */
export const contractSubtitle = (minor: boolean) =>
  minor ? 'Leggilo e conferma: tu firmi la tua parte, il genitore la sua.' : 'Leggilo e conferma.';
