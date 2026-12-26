import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import type { CameraRef, LngLat, LngLatBounds, MapRef, ViewPadding, ViewStateChangeEvent } from '@maplibre/maplibre-react-native';

import { loadMapLibre } from '../../road/maplibre';
import { BURST_MS, fitAim, FLY_OVER, glideMs, pitchedZoom, SETTLE_MS, travel, type Pad, type Size } from '../../road/camera';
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
 * Camera unica (piano road/001 fase 3, come `RoadCamera` del web): `fit`,
 * `centerOn` e `animateCamera` passano tutti dal regista qui dentro. Un
 * movimento alla volta: una richiesta nuova prende il posto di quella in corso
 * e la camera nativa riparte da dove si trova (mai da dove doveva arrivare);
 * a raffica (< 170 ms l'una dall'altra) la prima muove subito e poi si va
 * solo all'ultima, 110 ms dopo che le dita si fermano; la mano sulla mappa
 * vince e cancella ciò che aspettava. Durata dalla strada da fare (320–800
 * ms), oltre 2,5 schermi si vola. L'inquadratura si calcola in JS
 * (`src/road/camera.ts`) con la compensazione della pitch: la camera iOS
 * calcola la distanza alla pitch di partenza e da piatta a 42° arrivava 0,43
 * di zoom troppo lontana.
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

/**
 * Un pin di `RoadVectorMap`: sempre sopra le linee. In memo: chi tiene gli
 * oggetti dei pin fermi (stesso `node`, stesso `onPress`) fa sì che accendere
 * una scelta ridisegni solo i due segnaposti che cambiano, non tutti.
 */
export const VectorPin = React.memo(function VectorPin({ id, lat, lng, anchor, node, onPress }: RoadVectorPin) {
  const ML = loadMapLibre();
  const press = useMemo(() => (onPress ? () => onPress() : undefined), [onPress]);
  const at = useMemo<[number, number]>(() => [lng, lat], [lng, lat]);
  if (!ML) return null;
  const { Marker } = ML;
  return (
    <Marker id={id} lngLat={at} anchor={anchor ?? 'center'} onPress={press}>
      {node}
    </Marker>
  );
});

/** Dove sta (o sta andando) la camera: centro, zoom MapLibre, pitch, rotazione. */
type Pose = { lng: number; lat: number; zoom: number; pitch: number; bearing: number };

const NO_PAD: Pad = { top: 0, right: 0, bottom: 0, left: 0 };
const padOf = (p?: ViewPadding): Pad => ({ ...NO_PAD, ...(p as Partial<Pad> | undefined) });
const addPad = (a: Pad, b: Pad): Pad => ({ top: a.top + b.top, right: a.right + b.right, bottom: a.bottom + b.bottom, left: a.left + b.left });
const toLngLat = (p: { lat: number; lng: number }): [number, number] => [p.lng, p.lat];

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
  const tiltRef = useRef(tilt);
  tiltRef.current = tilt;
  const insetRef = useRef(padOf(inset));
  insetRef.current = padOf(inset);
  const startTilt = initial.flat ? { pitch: 0, bearing: 0 } : tilt;

  // ── misura: serve per inquadrare in JS. Una partenza con `fit` (piatta o inclinata) aspetta la prima misura:
  // così il regista sa da dove parte. Senza posa prendeva per buona la prima posa finta della mappa (0,0 a zoom
  // 0,77, prima dell'inquadratura iniziale) e il «rise» partiva come un `fly` da mezzo mondo: la mappa restava
  // piatta (fase 5, piano road/001). ──
  const sizeRef = useRef<Size>({ w: 0, h: 0 });
  const needsSize = 'fit' in initial;
  const [measured, setMeasured] = useState(!needsSize);
  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const { width: w, height: h } = e.nativeEvent.layout;
      sizeRef.current = { w, h };
      if (needsSize && w > 0 && h > 0) setMeasured(true);
    },
    [needsSize],
  );

  // ── il regista ──
  /** Dove la camera sta andando (ultimo ordine) o, dopo un gesto, dove l'ha lasciata il dito. */
  const pose = useRef<Pose | null>(null);
  /** La pitch di adesso: la camera nativa calcola la distanza su questa (vedi `pitchedZoom`). */
  const pitchNow = useRef(startTilt.pitch);
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null);
  const asked = useRef(-Infinity);
  const stopWaiting = useCallback(() => {
    if (wait.current) clearTimeout(wait.current);
    wait.current = null;
  }, []);
  useEffect(() => stopWaiting, [stopWaiting]);

  /**
   * Manda la camera lì, dal punto in cui si trova. `build` si calcola quando si
   * parte davvero (dopo l'attesa di una raffica: misure e margini di quel momento).
   * Zoom `NaN` = resta quello di adesso.
   */
  const glide = useCallback(
    (build: () => { to: Pose; padding?: ViewPadding } | null, instant: boolean) => {
      const run = () => {
        wait.current = null;
        const next = build();
        if (!next) return;
        const { to, padding } = next;
        const from = pose.current;
        const keepZoom = Number.isNaN(to.zoom);
        const len = from && !keepZoom ? travel(from, to, sizeRef.current) : 0;
        const duration = instant ? 0 : glideMs(len);
        // La camera iOS trova il centro proiettando il punto sullo schermo di ADESSO: con la mappa
        // inclinata un punto lontano «dietro» la camera dà numeri senza senso e il centro resta
        // quello di prima (zoom giusto, mappa ferma altrove). Nei salti istantanei si passa prima
        // dalla mappa piatta, nello stesso fotogramma: invisibile, e da piatta la proiezione regge ovunque.
        if (instant && pitchNow.current !== 0) {
          void camRef.current?.setStop({ pitch: 0, duration: 0 });
          pitchNow.current = 0;
        }
        void camRef.current?.setStop({
          center: [to.lng, to.lat],
          ...(keepZoom ? null : { zoom: pitchedZoom(to.zoom, pitchNow.current, to.pitch) }),
          pitch: to.pitch,
          bearing: to.bearing,
          padding,
          duration,
          easing: instant ? undefined : len > FLY_OVER ? 'fly' : 'ease',
        });
        pose.current = keepZoom ? (from ? { ...to, zoom: from.zoom } : null) : to;
        pitchNow.current = to.pitch;
      };
      stopWaiting();
      if (instant) {
        asked.current = -Infinity;
        run();
        return;
      }
      const now = Date.now();
      const burst = now - asked.current < BURST_MS;
      asked.current = now;
      if (burst) wait.current = setTimeout(run, SETTLE_MS);
      else run();
    },
    [stopWaiting],
  );

  useImperativeHandle(
    ref,
    () => ({
      fit: (pts, padding, durationMs = 0) => {
        if (!pts.length) return;
        if (sizeRef.current.w <= 0) {
          // Non ancora misurata: la camera nativa (succede solo prima del primo disegno).
          camRef.current?.fitBounds(boundsOf(pts, 0.006), { padding, ...tiltRef.current, duration: 0, easing: undefined });
          return;
        }
        glide(() => {
          const t = tiltRef.current;
          const aim = fitAim(pts, sizeRef.current, addPad(padOf(padding), insetRef.current), t.bearing, { minSpan: 0.006 });
          return aim ? { to: { ...aim, ...t }, padding } : null;
        }, durationMs === 0);
      },
      centerOn: (pt, padding, durationMs = 260) => {
        glide(() => ({ to: { lng: pt.lng, lat: pt.lat, zoom: pose.current?.zoom ?? NaN, ...tiltRef.current }, padding }), durationMs === 0);
      },
      animateCamera: (c, o) => {
        const t = tiltRef.current;
        const center = c.center ? { lng: c.center.longitude, lat: c.center.latitude } : pose.current;
        if (!center) return;
        const zoom = c.zoom != null ? c.zoom - G_ZOOM : pose.current?.zoom ?? NaN;
        glide(() => ({ to: { lng: center.lng, lat: center.lat, zoom, pitch: c.pitch ?? t.pitch, bearing: c.heading ?? t.bearing } }), o?.duration === 0);
      },
      pointForCoordinate: async (c) => {
        const [x, y] = await mapRef.current!.project([c.longitude, c.latitude]);
        return { x, y };
      },
    }),
    [glide],
  );

  // Inquadratura di partenza: calcolata una volta (con la misura, se serve).
  const start = useRef<{ view: InitialView; pose: Pose | null } | null>(null);
  if (!start.current && measured) {
    if ('fit' in initial) {
      const aim = needsSize
        ? fitAim(initial.fit, sizeRef.current, addPad(padOf(initial.padding), insetRef.current), startTilt.bearing, { minSpan: initial.minSpan ?? 0.006 })
        : null;
      start.current = aim
        ? {
            view: { center: [aim.lng, aim.lat], zoom: pitchedZoom(aim.zoom, 0, startTilt.pitch), padding: initial.padding, ...startTilt },
            pose: { ...aim, ...startTilt },
          }
        : { view: { bounds: boundsOf(initial.fit, initial.minSpan ?? 0.006), padding: initial.padding, ...startTilt }, pose: null };
    } else {
      start.current = {
        view: { center: toLngLat(initial.center), zoom: pitchedZoom(initial.zoom, 0, startTilt.pitch), ...startTilt },
        pose: { ...initial.center, zoom: initial.zoom, ...startTilt },
      };
    }
    pose.current = start.current.pose;
  }

  const onWillChange = useCallback(
    (e: { nativeEvent: ViewStateChangeEvent }) => {
      // La mano sulla mappa vince: ciò che aspettava la fine di una raffica non parte più.
      if (e.nativeEvent.userInteraction) stopWaiting();
    },
    [stopWaiting],
  );
  const onRegionRef = useRef(onRegion);
  onRegionRef.current = onRegion;
  const onDidChange = useCallback((e: { nativeEvent: ViewStateChangeEvent }) => {
    const v = e.nativeEvent;
    // Si crede alla mappa solo dopo un gesto (o se non si sa dov'è): i nostri movimenti
    // arrivano dove li si manda, e un movimento interrotto non deve sporcare la meta nuova.
    if (v.userInteraction || !pose.current) {
      pose.current = { lng: v.center[0], lat: v.center[1], zoom: v.zoom, pitch: v.pitch, bearing: v.bearing };
      pitchNow.current = v.pitch;
    }
    onRegionRef.current?.({ zoom: v.zoom, bounds: v.bounds, center: v.center });
  }, []);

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
  return (
    <View style={[StyleSheet.absoluteFill, style]} onLayout={onLayout}>
      {start.current ? (
        <Map
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          mapStyle={night ? ROAD_MAP_STYLE_NIGHT : relief ? ROAD_MAP_STYLE : ROAD_MAP_STYLE_FLAT}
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
          onDidFinishRenderingMapFully={onRendered}
          onPress={onPressMap ? () => onPressMap() : undefined}
          onRegionWillChange={interactive ? onWillChange : undefined}
          onRegionIsChanging={
            onUserMove ? (e: { nativeEvent: ViewStateChangeEvent }) => (e.nativeEvent.userInteraction ? onUserMove() : undefined) : undefined
          }
          onRegionDidChange={onDidChange}
          testID={testID}
        >
          <Camera ref={camRef} initialViewState={start.current.view} />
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
      ) : null}
    </View>
  );
});

type InitialView =
  | { center: LngLat; zoom: number; padding?: ViewPadding; pitch: number; bearing: number }
  | { bounds: LngLatBounds; padding?: ViewPadding; pitch: number; bearing: number };
