/**
 * Matematica della camera di Road (piano road/001 fase 3), senza React né
 * MapLibre: la usa il regista di `RoadVectorMap` ed è provata in
 * `tests/road/camera.test.ts`.
 *
 * Perché la si calcola qui e non con `fitBounds` nativo: la camera iOS di
 * MapLibre RN (`CameraUpdateItem.m`) calcola la distanza alla pitch ATTUALE
 * (`altitudeFromZoom … atPitch:` e `fittingCoordinateBounds` sulla camera di
 * adesso) e solo dopo mette la pitch nuova. L'altitudine vale `A(zoom)·cos(pitch)`,
 * quindi passando da 0° a 42° si arriva log2(1/cos 42°) ≈ 0,43 di zoom più
 * lontani (il percorso a tutto schermo restava piccolo al centro). Qui:
 * l'inquadratura si calcola come `cameraForBounds` del web (piatta, alla
 * rotazione d'arrivo) e lo zoom da mandare si corregge con `pitchedZoom`.
 */

export type Pad = { top: number; right: number; bottom: number; left: number };
export type Size = { w: number; h: number };
export type Aim = { lng: number; lat: number; zoom: number };

/** Mondo di MapLibre: tessere da 512 pt. */
export const worldPx = (zoom: number) => 512 * 2 ** zoom;

const rad = (d: number) => (d * Math.PI) / 180;
export const mercX = (lng: number) => (lng + 180) / 360;
export const mercY = (lat: number) => (1 - Math.log(Math.tan(Math.PI / 4 + rad(lat) / 2)) / Math.PI) / 2;
const lngOf = (x: number) => x * 360 - 180;
const latOf = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;

/**
 * Centro e zoom che fanno stare i punti nell'area libera (`size` meno `pad`),
 * alla rotazione `bearing` (gradi, come la camera). Il centro è quello dei
 * punti: lo spostamento dovuto al margine lo fa la camera nativa col suo
 * `padding`. `minSpan` (gradi) = il riquadro più piccolo, come `boundsOf`.
 */
export function fitAim(
  pts: Array<{ lat: number; lng: number }>,
  size: Size,
  pad: Pad,
  bearing: number,
  { minSpan = 0, maxZoom = 18 }: { minSpan?: number; maxZoom?: number } = {},
): Aim | null {
  if (!pts.length || size.w <= 0 || size.h <= 0) return null;
  const xs = pts.map((p) => mercX(p.lng));
  const ys = pts.map((p) => mercY(p.lat));
  // Riquadro minimo attorno al centro (in gradi, come prima con `boundsOf`).
  const lats = pts.map((p) => p.lat);
  const lngs = pts.map((p) => p.lng);
  const cLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const cLng = (Math.min(...lngs) + Math.max(...lngs)) / 2;
  if (minSpan > 0) {
    for (const [dLat, dLng] of [
      [-1, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
    ]) {
      xs.push(mercX(cLng + (dLng * minSpan) / 2));
      ys.push(mercY(cLat + (dLat * minSpan) / 2));
    }
  }
  // Nel riferimento dello schermo: con la rotazione b il vettore (est, sud) si vede ruotato di -b.
  const b = rad(bearing);
  const cos = Math.cos(b);
  const sin = Math.sin(b);
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < xs.length; i++) {
    const sx = xs[i] * cos + ys[i] * sin;
    const sy = -xs[i] * sin + ys[i] * cos;
    x0 = Math.min(x0, sx);
    x1 = Math.max(x1, sx);
    y0 = Math.min(y0, sy);
    y1 = Math.max(y1, sy);
  }
  const sx = (x0 + x1) / 2;
  const sy = (y0 + y1) / 2;
  const cx = sx * cos - sy * sin;
  const cy = sx * sin + sy * cos;
  const freeW = Math.max(1, size.w - pad.left - pad.right);
  const freeH = Math.max(1, size.h - pad.top - pad.bottom);
  const ex = Math.max(x1 - x0, 1e-12);
  const ey = Math.max(y1 - y0, 1e-12);
  const zoom = Math.min(maxZoom, Math.log2(Math.min(freeW / ex, freeH / ey) / 512));
  return { lng: lngOf(cx), lat: latOf(cy), zoom };
}

/**
 * Lo zoom da mandare alla camera nativa perché, passando dalla pitch `from`
 * alla pitch `to`, si arrivi davvero a `zoom` (vedi in cima).
 */
export function pitchedZoom(zoom: number, from: number, to: number): number {
  if (Math.abs(from - to) < 0.01) return zoom;
  return zoom + Math.log2(Math.cos(rad(Math.min(from, 85))) / Math.cos(rad(Math.min(to, 85))));
}

/**
 * Quanto è lunga la strada fra due inquadrature, in «schermi» (spostamento
 * misurato allo zoom più lontano dei due) più gli scatti di zoom: la misura
 * con cui il web (`road-stage.ts`, van Wijk) decide la durata.
 */
export function travel(a: Aim, b: Aim, size: Size): number {
  const span = Math.max(size.w, size.h, 1);
  const px = worldPx(Math.min(a.zoom, b.zoom));
  const d = (Math.hypot(mercX(b.lng) - mercX(a.lng), mercY(b.lat) - mercY(a.lat)) * px) / span;
  return Math.hypot(d, b.zoom - a.zoom);
}

/** Durata del movimento: corta da vicino, mai oltre 800 ms (web: 400 + 170·lunghezza, max 900). */
export const glideMs = (len: number) => Math.round(Math.min(800, 320 + 160 * len));

/** Oltre questa lunghezza si vola (ci si alza e si ridiscende) invece di scorrere. */
export const FLY_OVER = 2.5;

/** Richieste a raffica: la prima muove subito, poi si aspetta che le dita si fermino (come il web). */
export const BURST_MS = 170;
export const SETTLE_MS = 110;
