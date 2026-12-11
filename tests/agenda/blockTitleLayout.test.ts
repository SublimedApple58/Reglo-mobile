import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutBlockTitle } from '../../src/utils/blockTitleLayout';

// Larghezze finte: 6 pt per carattere, spazio 3 pt, interlinea 13.
const measure = (title: string) => {
  const words = title.split(' ');
  return { words, widths: words.map((w) => w.length * 6), spaceWidth: 3, lineHeight: 13 };
};

test('va a capo solo tra parole', () => {
  const r = layoutBlockTitle({ ...measure('Dentista 8.30'), available: 50, availableHeight: 80 });
  assert.deepEqual(r.lines, ['Dentista', '8.30']);
  assert.equal(r.scale, 1); // «Dentista» (48) entra in 50
});

test('una parola troppo larga rimpicciolisce il testo, non si spezza', () => {
  const r = layoutBlockTitle({ ...measure('RITIRO FOGLI ROSA'), available: 30, availableHeight: 80 });
  assert.equal(r.scale, 30 / 36);
  assert.deepEqual(r.lines, ['RITIRO', 'FOGLI', 'ROSA']);
});

test('oltre il 75% non si rimpicciolisce più (poi tronca il <Text>)', () => {
  const r = layoutBlockTitle({ ...measure('Motorizzazione'), available: 40, availableHeight: 80 });
  assert.equal(r.scale, 0.75);
  assert.deepEqual(r.lines, ['Motorizzazione']);
});

test('se le righe non bastano, l\'ultima raccoglie il resto', () => {
  const r = layoutBlockTitle({ ...measure('uno due tre quattro'), available: 24, availableHeight: 26 });
  assert.deepEqual(r.lines, ['uno', 'due tre quattro']);
});

test('parole corte stanno sulla stessa riga', () => {
  const r = layoutBlockTitle({ ...measure('No guida'), available: 100, availableHeight: 13 });
  assert.deepEqual(r.lines, ['No guida']);
  assert.equal(r.scale, 1);
});
