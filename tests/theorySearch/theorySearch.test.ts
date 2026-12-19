/**
 * Ricerca della teoria (piano 027, fase 2): testo, motore e gruppi. La fixture è l'elenco vero di argomenti e temi
 * (`/api/autoscuole/quiz/teoria`, senza progressi né figure). `npm run test:theory-search`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import overview from './overview.fixture.json';
import { distance, normalize, stem } from '../../src/features/theorySearch/text';
import { buildIndex, queryTerms, search } from '../../src/features/theorySearch/engine';
import { buildTheoryIndex, searchRows, searchTheory, GROUP_LIMIT } from '../../src/features/theorySearch/theoryIndex';
import type { TheoryOverview } from '../../src/types/regloApi';

const index = buildTheoryIndex(overview as TheoryOverview);
const titles = (q: string) => {
  const r = searchTheory(index, q);
  return { chapters: r.chapters.map((c) => c.title), topics: r.topics.map((t) => t.title) };
};

test('normalizza: minuscole, accenti, apostrofi', () => {
  assert.equal(normalize("Segnali d'Obbligo"), 'segnali d obbligo');
  assert.equal(normalize('Velocità  e   PRECEDENZA!'), 'velocita e precedenza');
  assert.equal(normalize('l’ostacolo'), 'l ostacolo');
});

test('radice: singolare e plurale, derivati', () => {
  assert.equal(stem('segnali'), stem('segnale'));
  assert.equal(stem('segnaletica'), stem('segnale'));
  assert.equal(stem('obbligo'), stem('obblighi'));
  assert.equal(stem('obbligatoria'), stem('obbligo'));
  assert.equal(stem('bianco'), stem('bianchi'));
  assert.equal(stem('parcheggio'), stem('parcheggi'));
  assert.equal(stem('direzione'), stem('direzioni'));
  assert.equal(stem('auto'), 'aut');
  assert.equal(stem('alt'), 'alt');
});

test('distanza con tetto', () => {
  assert.equal(distance('agirar', 'aggirar', 1), 1);
  assert.equal(distance('precendenz', 'precedenz', 2), 1);
  assert.equal(distance('sorpaso', 'sorpass', 1), 1);
  assert.equal(distance('abc', 'xyz', 1), 2);
  assert.equal(distance('ab', 'ba', 1), 1); // lettere scambiate
});

test('parole vuote: «d» e «di» non contano, l’ultima resta se è l’unica', () => {
  assert.deepEqual(queryTerms("segnali d'obbligo").terms, ['segnali', 'obbligo']);
  assert.deepEqual(queryTerms('segnali di obbligo ').terms, ['segnali', 'obbligo']);
  assert.deepEqual(queryTerms('s'), { terms: ['s'], lastIsPrefix: true });
  assert.equal(queryTerms('segnali d').lastIsPrefix, false);
  assert.equal(queryTerms('segnali ').lastIsPrefix, false);
});

test('«segnali d’obbligo» trova il capitolo per primo e poi i suoi temi', () => {
  const r = titles("segnali d'obbligo");
  assert.equal(r.chapters[0], 'Segnali di obbligo');
  assert.ok(r.topics.slice(0, 3).includes('Direzione obbligatoria'), r.topics.join(' | '));
  const r2 = searchTheory(index, "segnali d'obbligo");
  assert.ok(r2.topics.slice(0, 7).every((t) => t.chapterTitle === 'Segnali di obbligo'));
});

test('mentre si scrive: l’ultima parola vale come inizio', () => {
  assert.equal(titles("segnali d'obbl").chapters[0], 'Segnali di obbligo');
  assert.equal(titles('segn').chapters.length > 0, true);
  assert.ok(titles('precede').chapters.some((t) => /precedenza/i.test(t)));
});

test('errori di battitura: una lettera da 5, due da 9', () => {
  assert.ok(titles('precedneza').chapters.some((t) => /precedenza/i.test(t)));
  assert.ok(titles('sorpaso').topics.some((t) => /sorpass/i.test(t)) || titles('sorpaso').chapters.some((t) => /sorpass/i.test(t)));
  assert.equal(titles('xqzv').chapters.length + titles('xqzv').topics.length, 0);
});

test('plurali: «segnale obbligatorio» = «segnali di obbligo»', () => {
  assert.equal(titles('segnale obbligatorio').chapters[0], 'Segnali di obbligo');
});

test('tutte le parole devono esserci', () => {
  const r = searchTheory(index, 'rotatoria precedenza');
  for (const t of r.topics) assert.match(`${t.title} ${t.chapterTitle}`.toLowerCase(), /rotator/);
});

test('titolo prima del contesto', () => {
  const r = searchTheory(index, 'obbligatoria');
  assert.equal(r.topics[0].title, 'Direzione obbligatoria');
});

test('motore generico: ordine stabile a parità di punteggio', () => {
  const idx = buildIndex([
    { item: 'a', title: 'Luci di posizione' },
    { item: 'b', title: 'Luci di posizione' },
  ]);
  assert.deepEqual(search(idx, 'luci').map((h) => h.item), ['a', 'b']);
});

test('gruppi: Argomenti, Temi, «Mostra tutti» oltre il limite, chiavi stabili', () => {
  const r = searchTheory(index, "segnali d'obbligo");
  const rows = searchRows(r, new Set());
  assert.equal(rows[0].type, 'section');
  assert.equal(rows[0].type === 'section' && rows[0].title, 'Argomenti');
  const temi = rows.findIndex((x) => x.type === 'section' && x.title === 'Temi');
  const shownTopics = rows.filter((x) => x.type === 'topic').length;
  assert.equal(shownTopics, Math.min(GROUP_LIMIT, r.topics.length));
  const more = rows.find((x) => x.type === 'more');
  assert.ok(temi > 0 && more && more.type === 'more' && more.label === `Mostra tutti i ${r.topics.length} temi`);
  const open = searchRows(r, new Set(['topics']));
  assert.equal(open.filter((x) => x.type === 'topic').length, r.topics.length);
  assert.ok(!open.some((x) => x.type === 'more' && x.group === 'topics'));
  const keys = open.map((x) => x.key);
  assert.equal(new Set(keys).size, keys.length);
  // La stessa riga ha la stessa chiave a gruppo chiuso e aperto.
  assert.deepEqual(rows.filter((x) => x.type === 'topic').map((x) => x.key), keys.filter((k) => k.startsWith('t-')).slice(0, GROUP_LIMIT));
});

test('gruppo vuoto: non compare', () => {
  const rows = searchRows({ chapters: [], topics: searchTheory(index, 'rotatoria').topics }, new Set());
  assert.ok(!rows.some((x) => x.type === 'section' && x.title === 'Argomenti'));
});

test('velocità: 229 temi, 100 ricerche lettera per lettera sotto i 200 ms', () => {
  const q = "segnali d'obbligo agirare precedenza sorpasso";
  const t0 = performance.now();
  for (let k = 0; k < 2; k++) for (let i = 1; i <= q.length; i++) searchTheory(index, q.slice(0, i));
  assert.ok(performance.now() - t0 < 200);
});
