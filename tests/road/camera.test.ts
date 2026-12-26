import { test } from 'node:test';
import assert from 'node:assert/strict';

import { fitAim, glideMs, mercX, mercY, pitchedZoom, travel, worldPx } from '../../src/road/camera';

const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test('fitAim senza rotazione: i punti riempiono l’area libera sul lato più stretto', () => {
  const pts = [
    { lat: 45.06, lng: 7.68 },
    { lat: 45.08, lng: 7.7 },
  ];
  const size = { w: 400, h: 800 };
  const pad = { top: 50, right: 20, bottom: 50, left: 20 };
  const aim = fitAim(pts, size, pad, 0)!;
  const ex = (mercX(7.7) - mercX(7.68)) * worldPx(aim.zoom);
  const ey = (mercY(45.06) - mercY(45.08)) * worldPx(aim.zoom);
  assert.ok(ex <= 360 + 1e-6 && ey <= 700 + 1e-6);
  near(Math.max(ex / 360, ey / 700), 1);
  near(mercX(aim.lng), (mercX(7.68) + mercX(7.7)) / 2);
  near(mercY(aim.lat), (mercY(45.06) + mercY(45.08)) / 2);
});

test('fitAim ruotato: una linea est-ovest a 90° occupa l’altezza', () => {
  const pts = [
    { lat: 45, lng: 7.6 },
    { lat: 45, lng: 7.7 },
  ];
  const size = { w: 300, h: 600 };
  const pad = { top: 0, right: 0, bottom: 0, left: 0 };
  const flat = fitAim(pts, size, pad, 0)!;
  const turned = fitAim(pts, size, pad, 90)!;
  near(turned.zoom - flat.zoom, 1, 1e-3);
  near(turned.lng, flat.lng, 1e-9);
});

test('fitAim con un punto solo: il riquadro minimo, non zoom infinito', () => {
  const aim = fitAim([{ lat: 45, lng: 7 }], { w: 390, h: 400 }, { top: 0, right: 0, bottom: 0, left: 0 }, 0, { minSpan: 0.006 })!;
  assert.ok(aim.zoom > 14 && aim.zoom < 18);
  const capped = fitAim([{ lat: 45, lng: 7 }], { w: 390, h: 400 }, { top: 0, right: 0, bottom: 0, left: 0 }, 0, { maxZoom: 16 })!;
  assert.equal(capped.zoom, 16);
});

test('pitchedZoom: da piatta a 42° si manda ~0,43 in più, pitch uguale niente', () => {
  near(pitchedZoom(15, 0, 42), 15 + Math.log2(1 / Math.cos((42 * Math.PI) / 180)));
  near(pitchedZoom(15, 0, 42) - 15, 0.4285, 1e-3);
  assert.equal(pitchedZoom(15, 42, 42), 15);
  near(pitchedZoom(15, 42, 0), 15 - 0.4285, 1e-3);
});

test('travel e glideMs: vicino corto, lontano mai oltre 800 ms', () => {
  const size = { w: 390, h: 844 };
  const a = { lng: 7.68, lat: 45.07, zoom: 15 };
  assert.equal(travel(a, a, size), 0);
  assert.equal(glideMs(0), 320);
  const far = travel(a, { lng: 7.9, lat: 45.2, zoom: 12 }, size);
  assert.ok(far > 2);
  assert.equal(glideMs(far * 10), 800);
});
