import React, { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import type { CameraRef, LngLat, LngLatBounds, MapRef, ViewPadding, ViewStateChangeEvent } from '@maplibre/maplibre-react-native';

import { loadMapLibre } from '../../road/maplibre';
import {
  ROAD_BEARING,
  ROAD_MAP_STYLE,
  ROAD_MAP_STYLE_FLAT,
  ROAD_MAP_STYLE_NIGHT,
  ROAD_PITCH,
  ROAD_TREES_IMAGE,
  ROUTE_DASH,
  ROUTE_HALO,
} from '../../road/mapStyle';

const DASH_CASING = { color: ROUTE_HALO, width: 6.5 };

/** Gli alberelli del plastico (motivo sui parchi, vedi `mapStyle.ts`). */
const MAP_IMAGES = { [ROAD_TREES_IMAGE]: require('../../../assets/road/map/tree-pattern.png') };

/**
 * Mappa vettoriale di Road (MapLibre, stile «plastico» come la Road web dal
 * 26/12/2026: `relief` = edifici 3D e mappa inclinata, senza = piatta).
 * Solo da montare quando `hasMapLibre()` è vero: chi la usa tiene accanto il
 * ripiego su react-native-maps.
 *
 * Pin = viste React native (`Marker`), messe per coordinate; l'inquadratura
 * si dà come punti da contenere (`fit`) con un margine in pt, oppure centro e
 * zoom. Niente logo né attribuzione in vista: l'attribuzione OpenStreetMap /
 * OpenFreeMap sta in «Informazioni» (obbligo di licenza, vedi reglo-road.md).
 *
 * Linee (`lines`, `VectorLine`): GeoJSON + layer linea, col bordo sotto se
 * c'è. Si disegnano nell'ordine in cui si montano: chi ha linee che vanno e
 * vengono le tiene montate vuote (come i posti fissi del ripiego).
 *
 * La maniglia (`RoadVectorMapRef`) ha anche due metodi come react-native-maps
 * (`animateCamera`, `pointForCoordinate`: le frecce del verso li usano con
 * tutte e due le mappe). ATTENZIONE allo zoom di `animateCamera`: è nella
 * scala di Google (tessere da 256), quella di react-native-maps; MapLibre usa
 * tessere da 512, quindi si toglie 1 (`G_ZOOM`). `fit`, `centerOn` e `initial`
 * parlano lo zoom di MapLibre.
 *
 * La guida in corso (`app/road/index.tsx`) NON usa MapLibre (Tiziano 13/12).
 */
type LatLng = { latitude: number; longitude: number };

export type RoadVectorPin = {
  id: string;
  lng: number;
  lat: number;
  /** Punto della vista che cade sulla coordinata (default centro). */
  anchor?: 'center' | 'bottom';
  node: React.ReactElement;
  /** Tocco sul pin (mappe interattive). La vista dentro tiene `pointerEvents="none"`. */
  onPress?: () => void;
};

/** Linea tratteggiata sulla mappa (es. percorsi d'esame), coordinate [lat, lng]. */
export type RoadVectorLine = { id: string; path: Array<[number, number]> };

/** Linea piena col suo bordo (percorso, giro, tratti). Meno di 2 punti = vuota. */
export type VectorLineSpec = {
  id: string;
  coords: LatLng[];
  color: string;
  width: number;
  casing?: { color: string; width: number };
  dash?: number[];
};

/** Camera nella forma di react-native-maps (zoom in scala Google). */
type MapLikeCamera = { center: LatLng; heading: number; pitch: number; zoom: number };

export type RoadVectorMapRef = {
  fit: (pts: Array<{ lat: number; lng: number }>, padding: ViewPadding, durationMs?: number) => void;
  /** Porta il punto al centro dell'area libera (`padding` = spazio coperto), stesso zoom. */
  centerOn: (pt: { lat: number; lng: number }, padding?: ViewPadding, durationMs?: number) => void;
  // ── come react-native-maps ──
  animateCamera: (c: Partial<MapLikeCamera>, opts?: { duration?: number }) => void;
  pointForCoordinate: (c: LatLng) => Promise<{ x: number; y: number }>;
};

/** Zoom di react-native-maps (Google, tessere 256) → zoom di MapLibre (tessere 512). */
export const G_ZOOM = 1;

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

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

const lngLat = (c: LatLng): [number, number] => [c.longitude, c.latitude];

function lineData(coords: LatLng[]): GeoJSON.FeatureCollection {
  if (coords.length < 2) return EMPTY;
  return { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords.map(lngLat) } }] };
}

/**
 * Una linea dentro `RoadVectorMap` (figlio della mappa). Tenerla montata anche
 * vuota: l'ordine di disegno è quello di montaggio.
 */
export const VectorLine = React.memo(function VectorLine({ id, coords, color, width, casing, dash }: VectorLineSpec) {
  const ML = loadMapLibre();
  const data = useMemo(() => lineData(coords), [coords]);
  if (!ML) return null;
  const { GeoJSONSource, Layer } = ML;
  const layout = { 'line-cap': 'round', 'line-join': 'round' } as const;
  return (
    <GeoJSONSource id={id} data={data}>
      {casing ? (
        <Layer type="line" id={`${id}-case`} layout={layout} paint={{ 'line-color': casing.color, 'line-width': casing.width }} />
      ) : null}
      <Layer
        type="line"
        id={`${id}-core`}
        // Tratteggio a capi dritti come il web: quelli tondi riempiono i buchi.
        layout={dash ? { 'line-cap': 'butt', 'line-join': 'round' } : layout}
        paint={dash ? { 'line-color': color, 'line-width': width, 'line-dasharray': dash } : { 'line-color': color, 'line-width': width }}
      />
    </GeoJSONSource>
  );
});

/** Un pin di `RoadVectorMap`: sempre sopra le linee. */
export function VectorPin({ id, lat, lng, anchor, node, onPress }: RoadVectorPin) {
  const ML = loadMapLibre();
  if (!ML) return null;
  const { Marker } = ML;
  return (
    <Marker id={id} lngLat={[lng, lat]} anchor={anchor ?? 'center'} onPress={onPress ? () => onPress() : undefined}>
      {node}
    </Marker>
  );
}

export const RoadVectorMap = forwardRef<
  RoadVectorMapRef,
  {
    night?: boolean;
    /**
     * Il plastico in rilievo (mappe grandi di Road, come il web): edifici 3D,
     * mappa inclinata `ROAD_PITCH` e ruotata `ROAD_BEARING`. Senza, la stessa
     * città piatta vista dall'alto (mini-mappe, copertine).
     */
    relief?: boolean;
    /**
     * Inquadratura iniziale: punti da contenere (con `padding`) o centro e zoom (zoom MapLibre).
     * `flat`: parte dall'alto anche col rilievo (sotto c'è un disegno piatto da raggiungere senza stacchi);
     * il primo `fit` la inclina.
     */
    initial:
      | { fit: Array<{ lat: number; lng: number }>; padding: ViewPadding; minSpan?: number; flat?: boolean }
      | { center: { lat: number; lng: number }; zoom: number; flat?: boolean };
    pins?: RoadVectorPin[];
    /** Linee piene (sotto le tratteggiate e i pin), nell'ordine dato. */
    lines?: VectorLineSpec[];
    /** Linee tratteggiate nere al 50% (3 pt), sotto i pin. */
    dashedLines?: RoadVectorLine[];
    interactive?: boolean;
    /** Spazio coperto (barra in alto, foglio in basso): l'inquadratura ne tiene conto. */
    inset?: ViewPadding;
    onRegion?: (r: { zoom: number; bounds: LngLatBounds; center: LngLat }) => void;
    /** La mappa si muove sotto un dito (pan, pizzico, rotazione). */
    onUserMove?: () => void;
    /** Tocco sulla mappa fuori dai pin. */
    onPressMap?: () => void;
    onReady?: () => void;
    /** Tessere della prima inquadratura disegnate del tutto (`onDidFinishRenderingMapFully`). */
    onRendered?: () => void;
    style?: StyleProp<ViewStyle>;
    testID?: string;
    children?: React.ReactNode;
  }
>(function RoadVectorMap(
  { night = false, relief: reliefProp = false, initial, pins = [], lines, dashedLines, interactive = false, inset, onRegion, onUserMove, onPressMap, onReady, onRendered, style, testID, children },
  ref,
) {
  const ML = loadMapLibre();
  const camRef = useRef<CameraRef>(null);
  const mapRef = useRef<MapRef>(null);
  // Di notte niente rilievo (stile piatto, come la guida in corso).
  const relief = reliefProp && !night;
  /** L'assetto del plastico: ogni movimento lo tiene (o lo raggiunge, se si partiva dall'alto). */
  // La camera nativa di iOS scarta gli angoli negativi (`heading >= 0`): -14° va dato come 346°.
  const tilt = relief ? { pitch: ROAD_PITCH, bearing: (ROAD_BEARING + 360) % 360 } : { pitch: 0, bearing: 0 };
  useImperativeHandle(ref, () => ({
    fit: (pts, padding, durationMs = 0) => {
      if (!pts.length) return;
      camRef.current?.fitBounds(boundsOf(pts, 0.006), { padding, ...tilt, duration: durationMs, easing: durationMs ? 'ease' : undefined });
    },
    centerOn: (pt, padding, durationMs = 260) => {
      camRef.current?.easeTo({ center: [pt.lng, pt.lat], padding, ...tilt, duration: durationMs });
    },
    animateCamera: (c, o) => {
      const opts = {
        bearing: c.heading ?? tilt.bearing,
        pitch: c.pitch ?? tilt.pitch,
        zoom: c.zoom != null ? c.zoom - G_ZOOM : undefined,
        duration: o?.duration ?? 300,
        easing: 'ease' as const,
      };
      if (c.center) camRef.current?.easeTo({ center: [c.center.longitude, c.center.latitude], ...opts });
      else void camRef.current?.setStop(opts);
    },
    pointForCoordinate: async (c) => {
      const [x, y] = await mapRef.current!.project([c.longitude, c.latitude]);
      return { x, y };
    },
  }));
  const dashed = useMemo(
    () =>
      (dashedLines ?? []).map((l) => ({
        id: `dash-${l.id}`,
        coords: l.path.map(([latitude, longitude]) => ({ latitude, longitude })),
      })),
    [dashedLines],
  );
  if (!ML) return null;
  const { Map, Camera, Images } = ML;
  const startTilt = initial.flat ? { pitch: 0, bearing: 0 } : tilt;
  const initialViewState =
    'fit' in initial
      ? { bounds: boundsOf(initial.fit, initial.minSpan ?? 0.006), padding: initial.padding, ...startTilt }
      : { center: [initial.center.lng, initial.center.lat] as LngLat, zoom: initial.zoom, ...startTilt };
  return (
    <Map
      ref={mapRef}
      style={[StyleSheet.absoluteFill, style]}
      mapStyle={night ? ROAD_MAP_STYLE_NIGHT : relief ? ROAD_MAP_STYLE : ROAD_MAP_STYLE_FLAT}      contentInset={inset}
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
      onDidFinishRenderingMapFully={onRendered}
      onPress={onPressMap ? () => onPressMap() : undefined}
      onRegionIsChanging={
        onUserMove ? (e: { nativeEvent: ViewStateChangeEvent }) => (e.nativeEvent.userInteraction ? onUserMove() : undefined) : undefined
      }
      onRegionDidChange={
        onRegion
          ? (e: { nativeEvent: ViewStateChangeEvent }) => onRegion({ zoom: e.nativeEvent.zoom, bounds: e.nativeEvent.bounds, center: e.nativeEvent.center })
          : undefined
      }
      testID={testID}
    >
      <Camera ref={camRef} initialViewState={initialViewState} />
      {night ? null : <Images images={MAP_IMAGES} />}
      {(lines ?? []).map((l) => (
        <VectorLine key={l.id} {...l} />
      ))}
      {dashed.map((l) => (
        // Percorsi d'esame: tratteggio neutro sull'alone bianco (web `road-stage.ts`, strati «dash»).
        <VectorLine key={l.id} id={l.id} coords={l.coords} color={ROUTE_DASH} width={2.8} casing={DASH_CASING} dash={[2.2, 1.5]} />
      ))}
      {children}
      {pins.map((p) => (
        <VectorPin key={p.id} {...p} />
      ))}
    </Map>
  );
});
