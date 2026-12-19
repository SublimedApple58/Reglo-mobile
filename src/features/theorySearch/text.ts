/*
 * Testo per la ricerca della teoria (piano 027, fase 2): normalizzazione, parole vuote e radice leggera italiana.
 * Puro, senza React: lo provano i test in `tests/theorySearch/`.
 */

/** Minuscole, accenti tolti, apostrofi e segni come spazi: «Segnali d'Obbligo» → «segnali d obbligo». */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Le parole di un testo già normalizzato. */
export const words = (norm: string): string[] => (norm ? norm.split(' ') : []);

/**
 * Parole che non contano: articoli, preposizioni semplici e articolate, congiunzioni, le elisioni («d'», «l'»,
 * «un'», «all'»…) e poco altro di vuoto. Non c'è «non»: in una domanda del quiz cambia il senso.
 */
export const STOPWORDS: ReadonlySet<string> = new Set([
  // articoli ed elisioni
  'il', 'lo', 'la', 'i', 'gli', 'le', 'l', 'un', 'uno', 'una', 'd', 'c', 's', 'n', 'm', 't', 'v',
  // preposizioni semplici
  'di', 'a', 'da', 'in', 'con', 'su', 'per', 'tra', 'fra',
  // preposizioni articolate
  'del', 'dello', 'della', 'dei', 'degli', 'delle', 'dell',
  'al', 'allo', 'alla', 'ai', 'agli', 'alle', 'all',
  'dal', 'dallo', 'dalla', 'dai', 'dagli', 'dalle', 'dall',
  'nel', 'nello', 'nella', 'nei', 'negli', 'nelle', 'nell',
  'col', 'coi',
  'sul', 'sullo', 'sulla', 'sui', 'sugli', 'sulle', 'sull',
  // congiunzioni e altro di vuoto
  'e', 'ed', 'o', 'od', 'che', 'ne', 'ci', 'si', 'se', 'ma',
]);

/**
 * Suffissi di derivazione, dal più lungo: si tolgono (o si accorciano) solo se resta una radice di almeno 4 lettere.
 * «obbligatoria» → «obblig», «segnaletica» → «segnal», «direzioni» → «direzion».
 */
const DERIVATIONS: ReadonlyArray<readonly [string, string]> = [
  ['amente', ''],
  ['atorie', ''],
  ['atoria', ''],
  ['atorio', ''],
  ['atori', ''],
  ['etiche', ''],
  ['etica', ''],
  ['etici', ''],
  ['etico', ''],
  ['mente', ''],
  ['zione', 'zion'],
  ['zioni', 'zion'],
  ['sione', 'sion'],
  ['sioni', 'sion'],
];

/**
 * Radice leggera: niente dizionario, solo le desinenze che cambiano fra singolare e plurale, maschile e femminile.
 * «segnali/segnale» → «segnal», «obbligo/obblighi» → «obblig», «bianco/bianchi» → «bianc», «parcheggio/parcheggi» →
 * «parchegg». Le parole corte (fino a 3 lettere) restano come sono.
 */
export function stem(word: string): string {
  if (word.length <= 3 || /^\d+$/.test(word)) return word;
  let w = word;
  for (const [suffix, repl] of DERIVATIONS) {
    if (w.endsWith(suffix) && w.length - suffix.length + repl.length >= 4) {
      w = w.slice(0, w.length - suffix.length) + repl;
      break;
    }
  }
  if (w.length >= 5 && /(?:ch|gh)[eio]$/.test(w)) return w.slice(0, -2); // bianchi, obblighi
  if (w.length >= 5 && /i[oi]$/.test(w)) return w.slice(0, -2); // parcheggio, parcheggi
  if (w.length >= 4 && /[aeio]$/.test(w)) return w.slice(0, -1);
  return w;
}

/**
 * Distanza fra due parole (inserimenti, cancellazioni, sostituzioni e lettere scambiate), fermandosi appena supera
 * `max`: restituisce `max + 1` in quel caso.
 */
export function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  if (a === b) return 0;
  const n = b.length;
  let prev2 = new Array<number>(n + 1).fill(0);
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  let cur = new Array<number>(n + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i;
    let rowMin = cur[0];
    for (let j = 1; j <= n; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    const t = prev2;
    prev2 = prev;
    prev = cur;
    cur = t;
  }
  return prev[n];
}

/** Errori ammessi su una parola: uno da 5 lettere, due da 9 (piano 027). */
export const allowedTypos = (len: number): number => (len >= 9 ? 2 : len >= 5 ? 1 : 0);
