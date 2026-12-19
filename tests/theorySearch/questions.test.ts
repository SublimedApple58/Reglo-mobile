/**
 * Domande nella ricerca della teoria (piano 027, fase 4): pacchetto → indice a blocchi, righe del gruppo Domande,
 * ossi solo mentre il pacchetto non c'è. Pacchetto di prova con domande vere del listato.
 * `npm run test:theory-search`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildQuestionIndex, isQuizSearchPack, questionLine, searchQuestions, type QuizSearchPack } from '../../src/features/theorySearch/questions';
import { GROUP_LIMIT, searchRows } from '../../src/features/theorySearch/theoryIndex';

const pack: QuizSearchPack = {
  version: 'v1',
  mediaBase: 'https://media.example/',
  figures: { 'quiz/images/094.gif': { crop: [10, 20, 100, 100, 250, 250], composite: false } },
  questions: [
    [1, "Il segnale raffigurato significa che bisogna aggirare l'ostacolo a sinistra", 0, 6, 'direzione-obbligatoria', 'quiz/images/094.gif', 7],
    [2, 'Il segnale raffigurato preannuncia un ostacolo da aggirare a sinistra', 0, 2, null, null, null],
    [3, 'Il segnale raffigurato obbliga i conducenti a passare a sinistra di un ostacolo', 1, 6, null, null, null],
    [4, "Il delineatore raffigurato viene posto all'interno della carreggiata, in presenza di un ostacolo", 1, 9, null, null, null],
    [5, 'Il segnale raffigurato, posto prima di un incrocio, obbliga a proseguire diritto', 1, 6, null, null, null],
    [6, 'In presenza del segnale raffigurato si deve dare precedenza', 1, 4, null, null, null],
  ],
  hints: [[7, 'Direzione obbligatoria', "È un segnale di obbligo: l'unica direzione consentita è a sinistra."]],
};

test('pacchetto: forma riconosciuta, il resto scartato', () => {
  assert.ok(isQuizSearchPack(pack));
  assert.ok(!isQuizSearchPack(null));
  assert.ok(!isQuizSearchPack({ version: 'x', questions: 'no' }));
});

test('indice a blocchi: figura con origine e riquadro, spiegazione, risposta', async () => {
  let yields = 0;
  const q = await buildQuestionIndex(pack, async () => void yields++, () => false, 2);
  assert.ok(q);
  assert.equal(yields, 3);
  const first = q.byId.get(1)!;
  assert.equal(first.answer, false);
  assert.equal(first.media?.url, 'https://media.example/quiz/images/094.gif');
  assert.deepEqual(first.media?.crop, [10, 20, 100, 100, 250, 250]);
  assert.equal(first.hint?.text.startsWith('È un segnale'), true);
  assert.equal(q.byId.get(2)!.media, null);
});

test('indice interrotto: pacchetto nuovo o altra autoscuola', async () => {
  assert.equal(await buildQuestionIndex(pack, async () => {}, () => true, 2), null);
});

test('«agirare l’ostacolo»: una frase con un errore trova le domande', async () => {
  const q = (await buildQuestionIndex(pack))!;
  const ids = searchQuestions(q, "agirare l'ostacolo").map((r) => r.id);
  assert.deepEqual(ids.slice(0, 2).sort(), [1, 2]);
  // «aggirare l'ostacolo» di fila (con l'errore) viene prima di «ostacolo da aggirare».
  assert.equal(ids[0], 1);
  assert.ok(!ids.includes(6));
});

test('«segnali d’obbligo»: le domande col testo che lo dice, non tutto il capitolo', async () => {
  const q = (await buildQuestionIndex(pack))!;
  const ids = searchQuestions(q, "segnali d'obbligo").map((r) => r.id);
  assert.ok(ids.includes(3) && ids.includes(5));
  assert.ok(!ids.includes(1));
});

test('righe: gruppo Domande dopo i temi, «Falso · …», «Mostra tutte le N domande»', async () => {
  const q = (await buildQuestionIndex(pack))!;
  const items = searchQuestions(q, 'segnale raffigurato');
  const titles = (n: number) => (n === 6 ? 'Segnali di obbligo' : n === 2 ? 'Segnali di pericolo' : null);
  const rows = searchRows({ chapters: [], topics: [] }, new Set(), { state: 'ready', items, chapterTitle: titles });
  assert.equal(rows[0].type === 'section' && rows[0].title, 'Domande');
  const shown = rows.filter((r) => r.type === 'question');
  assert.equal(shown.length, GROUP_LIMIT);
  const more = rows.find((r) => r.type === 'more');
  assert.ok(more && more.type === 'more' && more.label === `Mostra tutte le ${items.length} domande`);
  const one = shown.find((r) => r.type === 'question' && r.item.id === 1);
  if (one && one.type === 'question') assert.equal(one.line, 'Falso · Segnali di obbligo');
  const open = searchRows({ chapters: [], topics: [] }, new Set(['questions']), { state: 'ready', items, chapterTitle: titles });
  assert.equal(open.filter((r) => r.type === 'question').length, items.length);
});

test('argomento trovato: prima le sue domande (e dei suoi temi), poi le altre', async () => {
  // Due domande di pericolo (capitolo 2) col punteggio più alto delle due di obbligo (capitolo 6).
  const p: QuizSearchPack = {
    ...pack,
    questions: [
      [10, "Segnale d'obbligo", 0, 2, null, null, null],
      [11, "Segnali d'obbligo", 1, 2, null, null, null],
      [12, "Il segnale raffigurato è un segnale d'obbligo generico per i conducenti dei veicoli", 1, 6, 'direzione-obbligatoria', null, null],
      [13, "I segnali d'obbligo hanno forma circolare e fondo blu, come prescrive il codice", 1, 6, null, null, null],
    ],
  };
  const q = (await buildQuestionIndex(p))!;
  const plain = searchQuestions(q, "segnali d'obbligo").map((r) => r.chapter);
  assert.equal(plain[0], 2);
  const focused = searchQuestions(q, "segnali d'obbligo", new Set([6]));
  assert.deepEqual(focused.map((r) => r.chapter), [6, 6, 2, 2]);
  // L'ordine del punteggio resta dentro ciascun gruppo.
  const plainIds = searchQuestions(q, "segnali d'obbligo").map((r) => r.id);
  assert.deepEqual(focused.map((r) => r.id), [...plainIds.filter((id) => id >= 12), ...plainIds.filter((id) => id < 12)]);
  // Nessun argomento trovato: ordine invariato.
  assert.deepEqual(searchQuestions(q, "segnali d'obbligo", new Set()).map((r) => r.id), plainIds);
});

test('domande dalla terza lettera', async () => {
  const q = (await buildQuestionIndex(pack))!;
  assert.equal(searchQuestions(q, 'se').length, 0);
  assert.equal(searchQuestions(q, "d'o").length, 0);
  assert.ok(searchQuestions(q, 'seg').length > 0);
});

test('ossi solo mentre il pacchetto non c’è; nessun gruppo se non arriva', () => {
  const loading = searchRows({ chapters: [], topics: [] }, new Set(), { state: 'loading' });
  assert.deepEqual(loading.map((r) => r.type), ['section', 'bones']);
  assert.equal(searchRows({ chapters: [], topics: [] }, new Set(), { state: 'none' }).length, 0);
});

test('migliaia con il punto', () => {
  const items = Array.from({ length: 1234 }, (_, i) => ({ kind: 'question' as const, key: `q-${i}`, id: i, text: 't', answer: true, chapter: 1, topic: null, media: null, hint: null }));
  const rows = searchRows({ chapters: [], topics: [] }, new Set(), { state: 'ready', items, chapterTitle: () => null });
  const more = rows.find((r) => r.type === 'more');
  assert.ok(more && more.type === 'more' && more.label === 'Mostra tutte le 1.234 domande');
  assert.equal(questionLine(true, null), 'Vero');
});

test('velocità: 7.000 domande, indice e ricerche lettera per lettera', async () => {
  const words = ['segnale', 'raffigurato', 'ostacolo', 'precedenza', 'sorpasso', 'curva', 'incrocio', 'veicolo', 'carreggiata', 'sinistra', 'destra', 'pedoni', 'velocità', 'limite', 'autostrada'];
  const big: QuizSearchPack = { ...pack, questions: [] };
  for (let i = 0; i < 7000; i++) {
    const t = Array.from({ length: 12 }, (_, k) => words[(i * 7 + k * 3 + (i % 5) * k) % words.length]).join(' ');
    big.questions.push([i, `${t} ${i}`, (i % 2) as 0 | 1, (i % 25) + 1, null, null, null]);
  }
  const t0 = performance.now();
  const q = (await buildQuestionIndex(big))!;
  const built = performance.now() - t0;
  const phrase = "segnali d'obbligo agirare l'ostacolo precedenza";
  const t1 = performance.now();
  for (let i = 1; i <= phrase.length; i++) searchQuestions(q, phrase.slice(0, i));
  const typed = performance.now() - t1;
  assert.ok(built < 1500, `indice ${built.toFixed(0)} ms`);
  assert.ok(typed / phrase.length < 40, `per lettera ${(typed / phrase.length).toFixed(1)} ms`);
});
