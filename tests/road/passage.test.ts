/**
 * REG-832: l'ora di una segnalazione aggiunta a guida finita (`passageNear`).
 * Esecuzione: `npm run test:road`.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { passageNear } from '../../src/road/markerExtent';

const LAT = 42.66;
const STEP = 10 / (111_320 * Math.cos((LAT * Math.PI) / 180));
const line = (n: number, t0 = 0) =>
  Array.from({ length: n }, (_, i) => [LAT, 13.7 + i * STEP, t0 + i * 1000] as [number, number, number]);

describe('passageNear', () => {
  it("dà l'ora del passaggio più vicino e la distanza dal percorso", () => {
    const p = passageNear(line(60, 1_000_000), LAT, 13.7 + 30.5 * STEP)!;
    assert.ok(Math.abs(p.ms - 1_030_500) < 60);
    assert.ok(p.off < 1);
  });
  it('di lato alla strada la distanza cresce', () => {
    const p = passageNear(line(60), LAT + 80 / 111_320, 13.7 + 12 * STEP)!;
    assert.ok(Math.abs(p.ms - 12_000) < 200);
    assert.ok(p.off > 70 && p.off < 90);
  });
  it('strada fatta due volte: il primo passaggio', () => {
    const back = [...line(40)].reverse().map((q, i) => [q[0], q[1], 40_000 + i * 1000] as [number, number, number]);
    const p = passageNear([...line(40), ...back], LAT, 13.7 + 10 * STEP)!;
    assert.ok(Math.abs(p.ms - 10_000) < 200);
  });
  it('senza ore o con un punto solo: niente', () => {
    assert.equal(passageNear([[LAT, 13.7]], LAT, 13.7), null);
    assert.equal(passageNear([[LAT, 13.7], [LAT, 13.701]], LAT, 13.7), null);
  });
});
