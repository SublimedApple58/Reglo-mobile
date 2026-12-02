import React, { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import Svg, { Path, Polyline, Rect } from 'react-native-svg';

import { trackRegion } from './RoadTabParts';

/**
 * REG-826 — miniatura del percorso per le RIGHE di una lista (storico guide).
 *
 * Il tracciato disegnato in SVG su un fondo chiaro con un reticolo di strade
 * decorativo (anteprima A approvata il 2/12/2026): nessuna mappa, né
 * per riga né nascosta (§15), niente rete, niente file su disco. Uguale su iOS
 * e Android, nella scheda e in «Tutte le guide».
 *
 * Perché non lo snapshot della mappa (provato il 2/12/2026): la mappa Apple
 * non sa nascondere i nomi dei luoghi da JS (solo i POI), e a 44 pt nella
 * miniatura restavano pezzi di etichette («orino», «Fiume»); l'inquadratura la
 * decide la mappa e il tracciato usciva piccolo. Qui il percorso è sempre al
 * centro e riempie la miniatura con lo stesso margine.
 */

const PAD = 9;
const ENTER = FadeIn.duration(180).reduceMotion(ReduceMotion.Never);

/** I punti [lat, lng] portati nel quadrato `size`, centrati, con `PAD` di margine. */
function fit(thumb: Array<[number, number]>, size: number): string {
  let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
  for (const [lat, lng] of thumb) {
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
    minLng = Math.min(minLng, lng);
    maxLng = Math.max(maxLng, lng);
  }
  // Un grado di longitudine è più corto di uno di latitudine: senza questa
  // correzione il percorso uscirebbe schiacciato.
  const kx = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const w = (maxLng - minLng) * kx;
  const h = maxLat - minLat;
  const scale = (size - PAD * 2) / Math.max(w, h, 1e-9);
  const ox = (size - w * scale) / 2;
  const oy = (size - h * scale) / 2;
  return thumb
    .map(([lat, lng]) => `${(ox + (lng - minLng) * kx * scale).toFixed(1)},${(oy + (maxLat - lat) * scale).toFixed(1)}`)
    .join(' ');
}

/**
 * La miniatura nella riga. Senza un percorso da disegnare (`trackRegion` null)
 * non disegna niente.
 */
export const RouteThumbStatic = React.memo(function RouteThumbStatic({
  thumb,
  size = 44,
}: {
  thumb: Array<[number, number]>;
  size?: number;
}) {
  const points = useMemo(() => (trackRegion(thumb) ? fit(thumb, size) : null), [thumb, size]);
  if (!points) return null;
  return (
    <Animated.View
      entering={ENTER}
      style={[s.box, { width: size, height: size, borderRadius: size / 4 }]}
      pointerEvents="none"
      testID="route-thumb-static"
    >
      {/* Fondo: reticolo di strade DECORATIVO, uguale per tutte le miniature (non è la mappa vera). */}
      <Svg width={size} height={size} viewBox="0 0 44 44" style={StyleSheet.absoluteFill}>
        <Rect width={44} height={44} fill="#EEF0EE" />
        <Path d="M-2 31 L46 22 M-2 12 L46 6 M12 -2 L18 46 M31 -2 L35 46 M-2 40 L24 46" stroke="#FFFFFF" strokeWidth={3.2} />
        <Path d="M-2 21 L46 14 M23 -2 L27 46" stroke="#FFFFFF" strokeWidth={1.6} />
        <Rect x={34} y={27} width={12} height={10} fill="#E2EBDF" />
      </Svg>
      <Svg width={size} height={size}>
        <Polyline points={points} fill="none" stroke="#111111" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Animated.View>
  );
});

const s = StyleSheet.create({
  box: {
    overflow: 'hidden',
    backgroundColor: '#EEF0EE',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(17,17,17,0.10)',
  },
});
