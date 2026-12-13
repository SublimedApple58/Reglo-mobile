import React, { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ROAD_MAP_DAY } from '../../road/mapStyle';
import { useSheetNight } from '../../theme/night';
import type { RoadRouteMapProps } from './RoadMiniMap';
import { useRouteScene } from './RoadRouteVectorMap';

/**
 * Copertina della guida fatta senza stacchi (Tiziano 13/12/2026: «l'utente non
 * deve mai vedere il cambio» fra anteprima e mappa).
 *
 * `coverCamera` calcola UNA camera (Mercatore, tessere da 512 come MapLibre):
 * la mappa vera la riceve così com'è (`RoadRouteMap camera`) e `RouteCoverArt`
 * disegna con la stessa proiezione le stesse linee e gli stessi pin della
 * mappa (`useRouteScene`), sul colore di fondo della mappa. Finché le tessere
 * non sono disegnate si vede il disegno; poi la mappa entra in dissolvenza
 * sopra, e cambiano solo le strade sotto il percorso.
 */

type LatLng = { latitude: number; longitude: number };
export type CoverCamera = {
  center: { lat: number; lng: number };
  /** Zoom MapLibre (tessere da 512). */
  zoom: number;
  /** Coordinata → punto in pt dentro la copertina. */
  project: (lat: number, lng: number) => readonly [number, number];
};

const TILE = 512;
const mx = (lng: number) => (lng + 180) / 360;
const my = (lat: number) => {
  const r = (lat * Math.PI) / 180;
  return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2;
};
const unY = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;

/** I punti da contenere in `w × h` con il margine `pad`; `minSpan` in gradi (come `boundsOf`). */
export function coverCamera(
  points: LatLng[],
  w: number,
  h: number,
  pad: { top: number; right: number; bottom: number; left: number },
  minSpan = 0.006,
): CoverCamera | null {
  if (points.length < 2 || w <= 0 || h <= 0) return null;
  let n = -90;
  let s = 90;
  let e = -180;
  let wst = 180;
  for (const p of points) {
    n = Math.max(n, p.latitude);
    s = Math.min(s, p.latitude);
    e = Math.max(e, p.longitude);
    wst = Math.min(wst, p.longitude);
  }
  if (n - s < minSpan) {
    const c = (n + s) / 2;
    n = c + minSpan / 2;
    s = c - minSpan / 2;
  }
  if (e - wst < minSpan) {
    const c = (e + wst) / 2;
    e = c + minSpan / 2;
    wst = c - minSpan / 2;
  }
  const x0 = mx(wst);
  const x1 = mx(e);
  const y0 = my(n);
  const y1 = my(s);
  const aw = Math.max(1, w - pad.left - pad.right);
  const ah = Math.max(1, h - pad.top - pad.bottom);
  const scale = Math.min(aw / (x1 - x0), ah / (y1 - y0)); // pt per unità del mondo
  // Il centro del riquadro dei punti cade al centro dell'area libera.
  const cx = (x0 + x1) / 2 + (w / 2 - (pad.left + aw / 2)) / scale;
  const cy = (y0 + y1) / 2 + (h / 2 - (pad.top + ah / 2)) / scale;
  return {
    center: { lat: unY(cy), lng: cx * 360 - 180 },
    zoom: Math.log2(scale / TILE),
    project: (lat, lng) => [(mx(lng) - cx) * scale + w / 2, (my(lat) - cy) * scale + h / 2] as const,
  };
}

type ArtProps = Pick<RoadRouteMapProps, 'track' | 'markers' | 'stops' | 'segments' | 'ghost' | 'under'> & {
  camera: CoverCamera;
  width: number;
  height: number;
};

/** Il percorso disegnato come lo disegna la mappa, alla stessa camera. */
export const RouteCoverArt = memo(function RouteCoverArt({ camera, width, height, ...scene }: ArtProps) {
  const night = useSheetNight();
  const { lines, pins } = useRouteScene({ ...scene, night });
  const paths = useMemo(
    () =>
      lines.map((l) => ({
        ...l,
        d: l.coords
          .map((c, i) => {
            const [x, y] = camera.project(c.latitude, c.longitude);
            return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
          })
          .join(''),
      })),
    [lines, camera],
  );
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: ROAD_MAP_DAY.bg }]} pointerEvents="none">
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        {paths.map((l) => (
          <React.Fragment key={l.id}>
            {l.casing ? (
              <Path d={l.d} stroke={l.casing.color} strokeWidth={l.casing.width} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            ) : null}
            <Path
              d={l.d}
              stroke={l.color}
              strokeWidth={l.width}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={l.dash}
            />
          </React.Fragment>
        ))}
      </Svg>
      {pins.map((p) => {
        const [x, y] = camera.project(p.lat, p.lng);
        return (
          <View key={p.id} style={[st.pin, { left: x, top: y }, p.anchor === 'bottom' ? st.bottom : st.center]}>
            {p.node}
          </View>
        );
      })}
    </View>
  );
});

const st = StyleSheet.create({
  // Contenitore da 0 pt sul punto: il pin ci sta centrato (o appoggiato col fondo), come il Marker di MapLibre.
  pin: { position: 'absolute', width: 0, height: 0, alignItems: 'center', overflow: 'visible' },
  center: { justifyContent: 'center' },
  bottom: { justifyContent: 'flex-end' },
});
