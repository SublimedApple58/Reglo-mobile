import React, { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { V2, V2_RADIUS_SMALL, V2_THUMB, ab } from '../../theme/v2';
import type { RoadDetail } from '../../types/regloApi';
import { backdropSeed, MINI_MAP, MiniMapBackdrop } from '../road/MiniMapBackdrop';
import { ROUTE_HALO, ROUTE_INK, ROUTE_SOFT } from '../../road/mapStyle';

/**
 * Il tracciato di una guida disegnato (nessuna mappa): la miniatura della
 * lista «Fatte» e, ingrandito, il fondo della copertina della guida fatta
 * durante lo zoom (tavola 91: la mappa vera non vola, vola il disegno).
 * Stesso fondo carta, stesso nero, stessi capi lime ai due estremi.
 */
/** Fondo della miniatura: quello della mappa minimale inventata (`MiniMapBackdrop`), chiaro. */
export const ROUTE_PAPER = MINI_MAP.bg;
const THUMB = V2_THUMB.row;
const THUMB_IN = FadeIn.duration(200).reduceMotion(ReduceMotion.Never);

/** Proiezione piana della traccia dentro `w × h` con `pad` di margine; punti ridotti. */
/** Punti [lat, lng] (o [lat, lng, t] di Road): si usano solo i primi due. */
type TrackPts = Array<[number, number] | [number, number, number]>;

export const routePath = (
  track: TrackPts,
  segments?: RoadDetail['segments'],
  under?: Array<[number, number]>,
  w = THUMB,
  h = THUMB,
  pad = ab(12),
) => {
  const step = Math.max(1, Math.floor(track.length / 80));
  // REG-801: guida di gruppo = i tratti dell'allievo, staccati (ogni tratto riparte con «M»).
  const breaks = new Set<number>();
  let n = 0;
  for (const g of segments ?? []) {
    breaks.add(n);
    n += g.length;
  }
  const keep = track.map((_, i) => i % step === 0 || i === track.length - 1 || breaks.has(i) || breaks.has(i + 1));
  const starts: number[] = [];
  let k2 = 0;
  keep.forEach((on, i) => {
    if (!on) return;
    if (breaks.has(i) && k2 > 0) starts.push(k2);
    k2 += 1;
  });
  const pts = track.filter((_, i) => keep[i]);
  const lat0 = (pts[0][0] * Math.PI) / 180;
  const xy = pts.map(([lat, lng]) => [lng * Math.cos(lat0), -lat] as const);
  // Il giro dell'uscita entra nelle misure: i suoi tratti restano al loro posto dentro il giro.
  const uStep = Math.max(1, Math.floor((under?.length ?? 0) / 80));
  const uxy = (under ?? [])
    .filter((_, i, a) => i % uStep === 0 || i === a.length - 1)
    .map(([lat, lng]) => [lng * Math.cos(lat0), -lat] as const);
  const xs = [...xy, ...uxy].map((p) => p[0]);
  const ys = [...xy, ...uxy].map((p) => p[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const rw = Math.max(...xs) - minX || 1e-6;
  const rh = Math.max(...ys) - minY || 1e-6;
  const bw = w - pad * 2;
  const bh = h - pad * 2;
  const k = Math.min(bw / rw, bh / rh);
  const ox = pad + (bw - rw * k) / 2;
  const oy = pad + (bh - rh * k) / 2;
  const out = xy.map(([x, y]) => [ox + (x - minX) * k, oy + (y - minY) * k] as const);
  const d = out.map(([x, y], i) => `${i && !starts.includes(i) ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const underD =
    uxy.length > 1
      ? uxy.map(([x, y], i) => `${i ? 'L' : 'M'}${(ox + (x - minX) * k).toFixed(1)} ${(oy + (y - minY) * k).toFixed(1)}`).join('')
      : null;
  return { d, under: underD, start: out[0], end: out[out.length - 1] };
};

type RouteProps = {
  track: TrackPts;
  segments?: RoadDetail['segments'];
  /** REG-801: il giro dell'uscita di gruppo, in grigio sotto i tratti dell'allievo. */
  under?: Array<[number, number]>;
};

/** Il disegno, alla misura data; `k` scala tratti e capi (1 = miniatura da 64). */
export const RouteArt = memo(function RouteArt({
  track,
  segments,
  under,
  w,
  h,
  pad,
  k = 1,
}: RouteProps & { w: number; h: number; pad: number; k?: number }) {
  const r = useMemo(() => routePath(track, segments, under, w, h, pad), [track, segments, under, w, h, pad]);
  return (
    <Svg width={w} height={h}>
      {r.under ? <Path d={r.under} stroke={ROUTE_SOFT} strokeWidth={2.4 * k} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
      <Path d={r.d} stroke={ROUTE_HALO} strokeWidth={7 * k} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d={r.d} stroke={ROUTE_INK} strokeWidth={2.6 * k} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {/* I capi come la miniatura web (`RouteTile.tsx`) e i segnaposti delle
          mappe: partenza bianca con l'anello grafite, arrivo lime con l'anello
          bianco che lo stacca dalla grafite (il lime non tocca mai il nero). */}
      <Circle cx={r.start[0]} cy={r.start[1]} r={3.6 * k} fill="#FFFFFF" stroke={ROUTE_INK} strokeWidth={2 * k} />
      <Circle cx={r.end[0]} cy={r.end[1]} r={4.4 * k} fill={V2.brand} stroke="#FFFFFF" strokeWidth={2 * k} />
    </Svg>
  );
});

/** La miniatura 64 della lista «Fatte» (`size` per le altre misure: margine, tratti e capi in proporzione). */
export const RouteThumb = memo(function RouteThumb({ size = THUMB, ...props }: RouteProps & { size?: number }) {
  const k = size / THUMB;
  return (
    <Animated.View entering={THUMB_IN} style={{ width: size, height: size }}>
      <MiniMapBackdrop size={size} seed={backdropSeed(props.track[0])} />
      <RouteArt {...props} w={size} h={size} pad={ab(12) * k} k={k} />
    </Animated.View>
  );
});

/**
 * La stessa miniatura nella sua tessera (angoli 12, fondo carta): quella delle righe dell'allievo, usata uguale in
 * tutta l'app (Tiziano 14/12/2026, piano 007: le miniature dell'istruttore identiche a quelle dell'allievo).
 * Senza almeno due punti non disegna niente.
 */
export const RouteTile = memo(function RouteTile({ size = THUMB, ...props }: RouteProps & { size?: number }) {
  if (props.track.length < 2) return null;
  return (
    <View style={[st.tile, { width: size, height: size }]} pointerEvents="none" testID="route-tile">
      <RouteThumb {...props} size={size} />
    </View>
  );
});

/**
 * Tavola 93 (Tiziano 13/12/2026) — la guida senza percorso Road: una tessera
 * della zona quasi vuota (fondo carta, una strada, un filo di verde) con il pin
 * della casa IDENTICO a quello della mappa di Airbnb: disco #222 Ø 43 con la
 * coda corta e la casa bianca, ombra morbida. Qui scalato con le stesse
 * proporzioni (34 su 64). Un SVG fisso: mai mappe né snapshot nelle liste.
 */
export const ZoneTile = memo(function ZoneTile({ size = THUMB }: { size?: number }) {
  const pin = size * 0.53;
  const pinH = (pin * 50) / 44;
  return (
    <View style={[st.zone, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 46 46" style={StyleSheet.absoluteFill}>
        <Path d="M-4 33C10 30 20 26 50 14" stroke="#FFFFFF" strokeWidth={3} fill="none" strokeLinecap="round" />
        <Path d="M30 -4C28 14 31 30 36 50" stroke="#FFFFFF" strokeWidth={1.6} fill="none" />
        <Ellipse cx={38} cy={38} rx={9} ry={6} fill="#E3ECDC" />
      </Svg>
      <Svg width={pin} height={pinH} viewBox="0 0 44 50" style={{ position: 'absolute', left: (size - pin) / 2, top: size / 2 - (pin * 23) / 44 }}>
        {/* Ombra morbida sotto il pin (0 2 5, nero al 22% su Airbnb): su iOS niente filtri, due copie trasparenti. */}
        <Path d={AB_PIN} fill="rgba(0,0,0,0.10)" transform="translate(0 2.4)" />
        <Path d={AB_PIN} fill="rgba(0,0,0,0.12)" transform="translate(0 1.2)" />
        <Path d={AB_PIN} fill={V2.ink} />
        <Path d={AB_HOUSE} fill="#FFFFFF" fillRule="evenodd" />
      </Svg>
    </View>
  );
});
const AB_PIN = 'M22 0.5A21.5 21.5 0 0 1 25.8 43.2L22 47.3L18.2 43.2A21.5 21.5 0 0 1 22 0.5Z';
const AB_HOUSE =
  'M22 13.2C22.4 13.2 22.8 13.35 23.1 13.6L30.1 19.7C30.6 20.1 30.3 21 29.6 21H28.2V28.6C28.2 29.3 27.6 29.8 27 29.8H17C16.4 29.8 15.8 29.3 15.8 28.6V21H14.4C13.7 21 13.4 20.1 13.9 19.7L20.9 13.6C21.2 13.35 21.6 13.2 22 13.2ZM20.2 29.8V24.6C20.2 24.1 20.6 23.7 21.1 23.7H22.9C23.4 23.7 23.8 24.1 23.8 24.6V29.8Z';

const st = StyleSheet.create({
  tile: { borderRadius: V2_RADIUS_SMALL, overflow: 'hidden', backgroundColor: ROUTE_PAPER },
  zone: { backgroundColor: '#F4F2EE', overflow: 'hidden' },
});
