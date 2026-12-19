import type { TheorySource } from '../../types/regloApi';

/**
 * Parole comuni della teoria (piano 025): le fonti dette in breve, come le dice un istruttore («CdS art. 141»).
 */

const SHORT: { match: RegExp; short: string }[] = [
  { match: /^D\.Lgs\.\s*285\/1992\b/i, short: 'CdS' },
  { match: /^D\.P\.R\.\s*495\/1992\b/i, short: 'Reg.' },
];

/** Nome breve della legge di una fonte («CdS», «Reg.»); null se non ne ha uno (si usa il riferimento intero). */
export function lawShort(ref: string): string | null {
  return SHORT.find((x) => x.match.test(ref))?.short ?? null;
}

/**
 * Riga delle fonti in fondo alla lezione: «Reg. artt. 81, 84, 86 · CdS artt. 141, 143». Gli articoli della stessa
 * legge si raccolgono in ordine; una fonte senza nome breve resta col suo riferimento.
 */
export function sourcesLine(sources: TheorySource[]): string {
  const groups = new Map<string, number[]>();
  const loose: string[] = [];
  for (const src of sources) {
    const short = lawShort(src.ref);
    const art = /art\.\s*(\d+)/i.exec(src.ref)?.[1];
    if (short && art) {
      const list = groups.get(short) ?? [];
      if (!list.includes(Number(art))) list.push(Number(art));
      groups.set(short, list);
    } else if (!loose.includes(src.ref)) {
      loose.push(src.ref);
    }
  }
  const parts = Array.from(groups, ([short, arts]) => {
    arts.sort((a, b) => a - b);
    return `${short} ${arts.length > 1 ? 'artt.' : 'art.'} ${arts.join(', ')}`;
  });
  return [...parts, ...loose].join(' · ');
}

/** Riferimento di una citazione con la sua legge: «art. 141 c. 2 CdS». */
export function quoteLabel(ref: string, source: TheorySource | undefined): string {
  const short = source ? lawShort(source.ref) : null;
  return short ? `${ref} ${short}` : ref;
}

/** «2026-12-17» → «17/12/2026». */
export function italianDay(iso: string): string {
  const [y, m, d] = iso.split('-');
  return d && m && y ? `${Number(d)}/${Number(m)}/${y}` : iso;
}

/** Riga grigia sotto il quiz del tema: «3 di 103 domande fatte» o «103 domande». */
export function topicQuestionsLine(questionCount: number, attempted: number | null | undefined): string {
  if (!questionCount) return 'Quiz in arrivo';
  if (attempted) return `${attempted} di ${questionCount} domande fatte`;
  return questionCount === 1 ? '1 domanda' : `${questionCount} domande`;
}
