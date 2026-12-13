import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import type { CameraRef, LngLat, LngLatBounds, ViewPadding, ViewStateChangeEvent } from '@maplibre/maplibre-react-native';

import { loadMapLibre } from '../../road/maplibre';
import { ROAD_MAP_STYLE, ROAD_MAP_STYLE_NIGHT } from '../../road/mapStyle';

/**
 * Mappa vettoriale di Road (MapLibre, stile «pastello» della tavola 49 A).
 * Solo da montare quando `hasMapLibre()` è vero: chi la usa tiene accanto il
 * ripiego su react-native-maps.
 *
 * Pin = viste React native (`Marker`), messe per coordinate; l'inquadratura
 * si dà come punti da contenere (`fit`) con un margine in pt, oppure centro e
 * zoom. Niente logo né attribuzione in vista: l'attribuzione OpenStreetMap /
 * OpenFreeMap sta in «Informazioni» (obbligo di licenza, vedi reglo-road.md).
 */
export type RoadVectorPin = {
  id: string;
  lng: number;
  lat: number;
  /** Punto della vista che cade sulla coordinata (default centro). */
  anchor?: 'center' | 'bottom';
  node: React.ReactElement;
};

export type RoadVectorMapRef = {
  fit: (pts: Array<{ lat: number; lng: number }>, padding: ViewPadding, durationMs?: number) => void;
};

export function boundsOf(pts: Array<{ lat: number; lng: number }>, minSpan = 0): LngLatBounds {
  const lats = pts.map((p) => p.lat);
  const lngs = pts.map((p) => p.lng);
  let [s, n, w, e] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  if (n - s < minSpan) {
    const c = (n + s) / 2;
    s = c - minSpan / 2;
    n = c + minSpan / 2;
  }
  if (e - w < minSpan) {
    const c = (e + w) / 2;
    w = c - minSpan / 2;
    e = c + minSpan / 2;
  }
  return [w, s, e, n];
}

export const RoadVectorMap = forwardRef<
  RoadVectorMapRef,
  {
    night?: boolean;
    /** Inquadratura iniziale: punti da contenere (con `padding`) o centro e zoom. */
    initial: { fit: Array<{ lat: number; lng: number }>; padding: ViewPadding; minSpan?: number } | { center: { lat: number; lng: number }; zoom: number };
    pins?: RoadVectorPin[];
    interactive?: boolean;
    /** Spazio coperto (barra in alto, foglio in basso): l'inquadratura ne tiene conto. */
    inset?: ViewPadding;
    onRegion?: (r: { zoom: number; bounds: LngLatBounds; center: LngLat }) => void;
    onReady?: () => void;
    style?: StyleProp<ViewStyle>;
    testID?: string;
    children?: React.ReactNode;
  }
>(function RoadVectorMap({ night = false, initial, pins = [], interactive = false, inset, onRegion, onReady, style, testID, children }, ref) {
  const ML = loadMapLibre();
  const camRef = useRef<CameraRef>(null);
  useImperativeHandle(ref, () => ({
    fit: (pts, padding, durationMs = 0) => {
      if (!pts.length) return;
      camRef.current?.fitBounds(boundsOf(pts, 0.006), { padding, duration: durationMs, easing: durationMs ? 'ease' : undefined });
    },
  }));
  if (!ML) return null;
  const { Map, Camera, Marker } = ML;
  const initialViewState =
    'fit' in initial
      ? { bounds: boundsOf(initial.fit, initial.minSpan ?? 0.006), padding: initial.padding }
      : { center: [initial.center.lng, initial.center.lat] as LngLat, zoom: initial.zoom };
  return (
    <Map
      style={[StyleSheet.absoluteFill, style]}
      mapStyle={night ? ROAD_MAP_STYLE_NIGHT : ROAD_MAP_STYLE}
      contentInset={inset}
      dragPan={interactive}
      touchZoom={interactive}
      doubleTapZoom={interactive}
      doubleTapHoldZoom={interactive}
      touchRotate={false}
      touchPitch={false}
      logo={false}
      attribution={false}
      compass={false}
      scaleBar={false}
      onDidFinishLoadingMap={onReady}
      onRegionDidChange={
        onRegion
          ? (e: { nativeEvent: ViewStateChangeEvent }) => onRegion({ zoom: e.nativeEvent.zoom, bounds: e.nativeEvent.bounds, center: e.nativeEvent.center })
          : undefined
      }
      testID={testID}
    >
      <Camera ref={camRef} initialViewState={initialViewState} />
      {pins.map((p) => (
        <Marker key={p.id} id={p.id} lngLat={[p.lng, p.lat]} anchor={p.anchor ?? 'center'}>
          {p.node}
        </Marker>
      ))}
      {children}
    </Map>
  );
});
