import assert from 'node:assert/strict';
import { test } from 'node:test';
import { doneMomentLine, firstWord, shouldShowDoneMoment, studentOpenCount, studentProgress } from '../../src/fascicolo/doneMoment';

type It = { key: 'guardian' | 'contract' | 'residence'; state: 'done' | 'todo' | 'waiting' | 'review' };
const items = (...x: It[]) => x;

test('m13: scatta solo da «qualcosa da fare» a «niente»', () => {
  assert.equal(shouldShowDoneMoment(undefined, 0), false); // fascicolo già finito all'apertura
  assert.equal(shouldShowDoneMoment(1, 0), true);
  assert.equal(shouldShowDoneMoment(0, 0), false);
  assert.equal(shouldShowDoneMoment(2, 1), false);
  assert.equal(studentOpenCount(items({ key: 'guardian', state: 'waiting' }, { key: 'residence', state: 'todo' })), 1);
});

test('m13: la riga dice cosa manca a chi', () => {
  assert.equal(
    doneMomentLine(items({ key: 'contract', state: 'done' }, { key: 'guardian', state: 'waiting' }), 'Marco'),
    "Manca solo la firma di Marco. Appena arriva, il fascicolo va da solo all'autoscuola.",
  );
  assert.match(doneMomentLine(items({ key: 'guardian', state: 'waiting' }), null), /la firma del genitore/);
  assert.match(doneMomentLine(items({ key: 'contract', state: 'waiting' }), null), /contratto/);
  assert.match(
    doneMomentLine(items({ key: 'contract', state: 'waiting' }, { key: 'guardian', state: 'waiting' }), 'Marco'),
    /^Mancano la firma di Marco e il contratto/,
  );
  assert.equal(doneMomentLine(items({ key: 'residence', state: 'review' }), null), "Il fascicolo è arrivato all'autoscuola: ora lo controlla.");
  assert.equal(doneMomentLine(items({ key: 'residence', state: 'done' }), null), "Il fascicolo è completo ed è arrivato all'autoscuola.");
  assert.equal(firstWord(' Sara  Mancini '), 'Sara');
});

test('studentProgress: in verifica e in attesa del genitore contano come fatti, il resto manca', () => {
  const items = [
    { state: 'done' as const },
    { state: 'review' as const },
    { state: 'waiting' as const },
    { state: 'todo' as const },
    { state: 'todo' as const },
  ];
  assert.deepEqual(studentProgress(items), { done: 3, total: 5, left: 2 });
  assert.deepEqual(studentProgress([]), { done: 0, total: 0, left: 0 });
});
