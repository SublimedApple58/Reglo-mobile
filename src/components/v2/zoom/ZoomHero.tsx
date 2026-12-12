import React, { type ReactNode } from 'react';
import { View } from 'react-native';
import { useZoomGeometry } from './zoomState';

/**
 * Copertina alla misura del dettaglio, scalata e ritagliata nel riquadro
 * `w × h`: la scala è quella che lo RIEMPIE (come `cover`), così va bene sia
 * per la card larga sia per le card quasi quadrate dei caroselli.
 */
export function ZoomHero({ children, w, h }: { children: ReactNode; w: number; h: number }) {
  const { W, heroH } = useZoomGeometry();
  const k = Math.max(w / W, h / heroH);
  return (
    <View style={{ width: w, height: h, overflow: 'hidden' }}>
      <View
        style={{
          position: 'absolute',
          width: W,
          height: heroH,
          left: (w - W) / 2,
          top: (h - heroH) / 2,
          transform: [{ scale: k }],
        }}
      >
        {children}
      </View>
    </View>
  );
}
