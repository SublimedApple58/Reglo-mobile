import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_BANDS, DEFAULT_RULES, everyBand, isEveryBand } from '../../src/utils/studentAvailability';
import {
  cellFull,
  cellParts,
  momentsCount,
  preciseList,
  preciseOf,
  removePrecise,
  setPrecise,
  subtractRange,
  toggleBandRow,
  toggleCell,
  toggleDay,
} from '../../src/utils/studentGrid';

const [M, A, E] = DEFAULT_BANDS;
const R4 = { ...DEFAULT_RULES, maxPerDay: 4 };
const r = (a: number, b: number) => ({ startMinutes: a * 60, endMinutes: b * 60 });

test('un riquadro si riempie e si svuota', () => {
  const on = toggleCell({}, '1', A, R4)!;
  assert.deepEqual(on, { '1': [r(13, 18)] });
  assert.ok(cellFull(on['1'], A));
  assert.deepEqual(toggleCell(on, '1', A, R4), {});
});

test('mattina e pomeriggio si fondono, togliere la mattina lascia il pomeriggio', () => {
  const both = toggleCell(toggleCell({}, '1', M, R4)!, '1', A, R4)!;
  assert.deepEqual(both['1'], [r(8, 18)]);
  assert.equal(momentsCount(both, DEFAULT_BANDS), 2);
  assert.deepEqual(toggleCell(both, '1', M, R4)!['1'], [r(13, 18)]);
});

test('il nome del giorno riempie la colonna, e la svuota se piena', () => {
  const full = toggleDay({ '5': [r(18, 21)] }, '5', DEFAULT_BANDS, R4)!;
  assert.deepEqual(full['5'], [r(8, 21)]);
  assert.deepEqual(toggleDay(full, '5', DEFAULT_BANDS, R4), {});
});

test('il momento riempie la riga, e la svuota se piena', () => {
  const row = toggleBandRow({ '1': [r(8, 13)] }, E, R4)!;
  assert.equal(momentsCount(row, DEFAULT_BANDS), 8);
  assert.deepEqual(row['1'], [r(8, 13), r(18, 21)]);
  const back = toggleBandRow(row, E, R4)!;
  assert.deepEqual(back, { '1': [r(8, 13)] });
});

test('«sempre» è tutte le fasce tutti i giorni', () => {
  const all = everyBand(DEFAULT_BANDS);
  assert.ok(isEveryBand(all, DEFAULT_BANDS));
  assert.equal(momentsCount(all, DEFAULT_BANDS), 21);
  assert.ok(!isEveryBand(toggleCell(all, '3', A, R4)!, DEFAULT_BANDS));
});

test('più orari precisi, nello stesso giorno e in giorni diversi', () => {
  let out = setPrecise({}, '4', r(15, 17), R4);
  assert.ok(out.ok);
  out = setPrecise(out.ok ? out.days : {}, '4', r(9, 11), R4);
  assert.ok(out.ok);
  out = setPrecise(out.ok ? out.days : {}, '2', r(18, 20), R4);
  assert.ok(out.ok);
  const days = out.ok ? out.days : {};
  assert.deepEqual(days['4'], [r(9, 11), r(15, 17)]);
  assert.deepEqual(
    preciseList(days, DEFAULT_BANDS).map((p) => p.day),
    ['2', '4', '4'],
  );
  assert.equal(momentsCount(days, DEFAULT_BANDS), 3);
});

test('un orario preciso accanto a un riquadro pieno resta in lista da solo', () => {
  const out = setPrecise({ '1': [r(8, 13)] }, '1', r(15, 17), R4);
  assert.ok(out.ok);
  const days = out.ok ? out.days : {};
  assert.deepEqual(preciseOf(days['1'], DEFAULT_BANDS), [r(15, 17)]);
  assert.equal(momentsCount(days, DEFAULT_BANDS), 2);
});

test('riempire il riquadro assorbe l’orario preciso che contiene', () => {
  const days = toggleCell({ '4': [r(15, 17)] }, '4', A, R4)!;
  assert.deepEqual(days['4'], [r(13, 18)]);
  assert.deepEqual(preciseOf(days['4'], DEFAULT_BANDS), []);
});

test('cambiare un orario preciso toglie il vecchio, anche su un altro giorno', () => {
  const start = { '4': [r(15, 17)] };
  const moved = setPrecise(start, '5', r(10, 12), R4, { day: '4', range: r(15, 17) });
  assert.ok(moved.ok);
  assert.deepEqual(moved.ok && moved.days, { '5': [r(10, 12)] });
  const same = setPrecise(start, '4', r(15, 17), R4);
  assert.deepEqual(same, { ok: false, reason: 'same' });
});

test('togliere un orario preciso lascia il resto', () => {
  const days = { '4': [r(9, 11), r(15, 17)] };
  assert.deepEqual(removePrecise(days, { day: '4', range: r(9, 11) }, R4), { '4': [r(15, 17)] });
});

test('oltre il massimo di orari distinti al giorno il tocco non passa', () => {
  const two = { '1': [r(8, 13), r(18, 21)] };
  assert.deepEqual(setPrecise(two, '1', r(14, 16), DEFAULT_RULES), { ok: false, reason: 'limit' });
  assert.ok(setPrecise(two, '1', r(14, 16), R4).ok);
  assert.equal(toggleCell({ '1': [r(8, 13), r(14, 15)] }, '1', E, DEFAULT_RULES), null);
});

test('svuotare un riquadro non lascia ritagli più corti di una guida', () => {
  const days = { '1': [{ startMinutes: 8 * 60, endMinutes: 13 * 60 + 30 }] };
  assert.deepEqual(toggleCell(days, '1', M, R4), {});
});

test('subtractRange spezza in due', () => {
  assert.deepEqual(subtractRange([r(10, 20)], r(13, 18)), [r(10, 13), r(18, 20)]);
});

test('disegno del riquadro: pezzo in proporzione, anche fuori dalle fasce', () => {
  const afternoon = cellParts([r(15, 17)], DEFAULT_BANDS, 1, R4);
  assert.equal(afternoon.full, false);
  assert.deepEqual(afternoon.parts.map((p) => [p.top, p.height]), [[0.4, 0.4]]);
  const early = cellParts([r(6, 8)], DEFAULT_BANDS, 0, R4);
  assert.equal(early.parts.length, 1);
  assert.equal(cellParts([r(8, 13)], DEFAULT_BANDS, 0, R4).full, true);
});
