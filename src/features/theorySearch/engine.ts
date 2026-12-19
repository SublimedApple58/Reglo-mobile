import { STOPWORDS, allowedTypos, distance, normalize, stem, words } from './text';

/*
 * Motore della ricerca della teoria (piano 027, fase 2), puro e senza React.
 *
 * Ogni elemento ha un titolo (pesa di più) e un contesto (es. l'argomento di un tema, pesa meno). L'indice è inverso:
 * radice → elementi; si costruisce una volta. A ogni lettera:
 * - le parole vuote non contano («segnali d'obbligo» = «segnali obbligo»);
 * - ogni parola cercata si risolve in radici del vocabolario: uguale, oppure con uno o due errori (calcolati sul
 *   vocabolario, non sugli elementi); l'ultima parola, mentre la si scrive, vale anche come inizio di parola;
 * - restano gli elementi che coprono TUTTE le parole, ordinati per punteggio: dove cadono (titolo > contesto), come
 *   (uguale > inizio > errore), frase esatta, titolo che comincia così, titolo più corto, ordine originale.
 */

export type SearchDoc<T> = { item: T; title: string; context?: string };
export type SearchHit<T> = { item: T; score: number };

/**
 * `content`: il titolo normalizzato senza parole vuote (inizio, lunghezza); `stems`: le sue radici in ordine (frase:
 * parole cercate una dopo l'altra, anche con un errore).
 */
type Doc<T> = { item: T; content: string; stems: string[]; order: number };

export type SearchIndex<T> = {
  docs: Doc<T>[];
  /** radice → (elemento → peso del campo dove compare: 2 titolo, 1 contesto). */
  postings: Map<string, Map<number, number>>;
  /** Le parole del vocabolario con la loro radice, per l'inizio di parola. */
  vocab: [word: string, stem: string][];
  /** Le radici del vocabolario per prima lettera, per gli errori. */
  stemsByInitial: Map<string, string[]>;
  /** Parole cercate già risolte (si riscrivono a ogni lettera). */
  cache: Map<string, Map<string, number>>;
};

const TITLE = 2;
const CONTEXT = 1;
const EXACT = 3;
const PREFIX = 2;
const TYPO = 1;

export function buildIndex<T>(input: readonly SearchDoc<T>[]): SearchIndex<T> {
  const b = createIndexBuilder<T>();
  for (const d of input) b.add(d);
  return b.finish();
}

/**
 * Costruzione a pezzi (le ~7.000 domande, fase 4): chi la usa aggiunge un blocco di elementi per giro e cede il
 * thread JS fra un blocco e l'altro, così tocchi e lettere non aspettano mai l'indice.
 */
export function createIndexBuilder<T>(): { add: (d: SearchDoc<T>) => void; finish: () => SearchIndex<T> } {
  const postings = new Map<string, Map<number, number>>();
  const wordStem = new Map<string, string>();
  const docs: Doc<T>[] = [];
  const index = (text: string, docId: number, weight: number) => {
    for (const w of words(normalize(text))) {
      if (STOPWORDS.has(w)) continue;
      let s = wordStem.get(w);
      if (s === undefined) {
        s = stem(w);
        wordStem.set(w, s);
      }
      let m = postings.get(s);
      if (!m) postings.set(s, (m = new Map()));
      if ((m.get(docId) ?? 0) < weight) m.set(docId, weight);
    }
  };
  const add = (d: SearchDoc<T>) => {
    const i = docs.length;
    const kept = words(normalize(d.title)).filter((w) => !STOPWORDS.has(w));
    const stems = kept.map((w) => {
      let s = wordStem.get(w);
      if (s === undefined) {
        s = stem(w);
        wordStem.set(w, s);
      }
      return s;
    });
    docs.push({ item: d.item, content: kept.join(' '), stems, order: i });
    index(d.title, i, TITLE);
    if (d.context) index(d.context, i, CONTEXT);
  };
  const finish = (): SearchIndex<T> => {
    const stemsByInitial = new Map<string, string[]>();
    for (const s of postings.keys()) {
      const k = s[0];
      const list = stemsByInitial.get(k);
      if (list) list.push(s);
      else stemsByInitial.set(k, [s]);
    }
    return { docs, postings, vocab: [...wordStem.entries()], stemsByInitial, cache: new Map() };
  };
  return { add, finish };
}

/** Le parole della ricerca: senza parole vuote, tranne l'ultima se è l'unica e la si sta ancora scrivendo. */
export function queryTerms(query: string): { terms: string[]; lastIsPrefix: boolean } {
  const norm = normalize(query);
  const lastIsPrefix = norm.length > 0 && /[\p{L}\p{N}]$/u.test(query.trimStart());
  const all = words(norm);
  const terms = all.filter((w) => !STOPWORDS.has(w));
  if (terms.length === 0 && lastIsPrefix && all.length === 1) return { terms: all, lastIsPrefix };
  // Se l'ultima parola scritta era vuota, l'ultima rimasta è già finita.
  const lastKept = terms.length > 0 && all[all.length - 1] === terms[terms.length - 1];
  return { terms, lastIsPrefix: lastIsPrefix && lastKept };
}

/** Le radici del vocabolario che valgono per una parola cercata, con la qualità della corrispondenza. */
function resolve<T>(index: SearchIndex<T>, term: string, prefix: boolean): Map<string, number> {
  const key = prefix ? `${term}*` : term;
  const hit = index.cache.get(key);
  if (hit) return hit;
  const out = new Map<string, number>();
  const put = (s: string, q: number) => {
    if ((out.get(s) ?? 0) < q) out.set(s, q);
  };
  const st = stem(term);
  if (index.postings.has(st)) put(st, EXACT);
  if (index.postings.has(term)) put(term, EXACT);
  if (prefix) {
    for (const [w, s] of index.vocab) if (w.startsWith(term)) put(s, PREFIX);
  }
  const k = allowedTypos(term.length);
  if (k > 0) {
    for (const s of index.stemsByInitial.get(st[0]) ?? []) {
      if (out.has(s)) continue;
      if (distance(st, s, k) <= k) put(s, TYPO);
    }
  }
  if (index.cache.size > 400) index.cache.clear();
  index.cache.set(key, out);
  return out;
}

export function search<T>(index: SearchIndex<T>, query: string): SearchHit<T>[] {
  const { terms, lastIsPrefix } = queryTerms(query);
  if (terms.length === 0) return [];
  // Per ogni parola: elemento → miglior punteggio (qualità × peso del campo).
  const resolved = terms.map((t, i) => resolve(index, t, lastIsPrefix && i === terms.length - 1));
  const perTerm: Map<number, number>[] = resolved.map((stems) => {
    const best = new Map<number, number>();
    for (const [s, q] of stems) {
      const m = index.postings.get(s);
      if (!m) continue;
      for (const [doc, weight] of m) {
        const v = q * weight;
        if ((best.get(doc) ?? 0) < v) best.set(doc, v);
      }
    }
    return best;
  });
  // Tutte le parole devono esserci: si parte dalla lista più corta.
  const sorted = [...perTerm].sort((a, b) => a.size - b.size);
  // Frase: le parole cercate di fila nel titolo (radici risolte, quindi vale anche con un errore).
  const inPhrase = (st: string[]) => {
    if (resolved.length < 2) return false;
    for (let i = 0; i + resolved.length <= st.length; i++) {
      let k = 0;
      while (k < resolved.length && resolved[k].has(st[i + k])) k++;
      if (k === resolved.length) return true;
    }
    return false;
  };
  const hits: (SearchHit<T> & { len: number; order: number })[] = [];
  for (const [doc, first] of sorted[0]) {
    let score = first;
    let ok = true;
    for (let i = 1; i < sorted.length; i++) {
      const v = sorted[i].get(doc);
      if (v === undefined) {
        ok = false;
        break;
      }
      score += v;
    }
    if (!ok) continue;
    const d = index.docs[doc];
    if (terms.length === 1 ? d.content.includes(terms[0]) : inPhrase(d.stems)) score += 4;
    if (d.content.startsWith(terms[0])) score += 1;
    hits.push({ item: d.item, score, len: d.content.length, order: d.order });
  }
  hits.sort((a, b) => b.score - a.score || a.len - b.len || a.order - b.order);
  return hits.map(({ item, score }) => ({ item, score }));
}
