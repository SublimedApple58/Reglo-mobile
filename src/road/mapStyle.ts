import type { StyleSpecification } from '@maplibre/maplibre-react-native';

/**
 * Stile delle mappe di Road, «il plastico» (26/12/2026, come la Road web:
 * `reglo/components/pages/Autoscuole/road/road-map-style.ts`, piano web
 * road/012 direzione A scelta da Tiziano il 25/12). Una città in miniatura
 * color panna: strade bianche col bordino caldo, verdi e acqua tenui, edifici
 * in rilievo con l'ombra e alberelli nei parchi. Niente negozi, niente blu.
 * I nomi delle vie compaiono solo da vicino.
 *
 * Due varianti, come sul web:
 * - `ROAD_MAP_STYLE` (relief): mappe grandi di Road, edifici 3D e alberelli,
 *   la mappa la inclina chi la monta (`RoadVectorMap relief`);
 * - `ROAD_MAP_STYLE_FLAT`: mini-mappe e copertine, la stessa città vista
 *   dall'alto e piatta (costa poco).
 * La notte (fogli scuri) resta piatta e senza edifici.
 *
 * Gli alberelli: MapLibre RN non ha `querySourceFeatures` per piantarli uno a
 * uno come il web, quindi sono un motivo (`fill-pattern`) sui parchi e sui
 * boschi, immagine `road-trees` (`assets/road/map/tree-pattern.png`) che
 * `RoadVectorMap` registra con `<Images>`.
 *
 * Tile vettoriali OpenFreeMap (schema OpenMapTiles, gratis e senza chiave).
 */
const TILES = 'https://tiles.openfreemap.org/planet';
const GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';

/** I valori dell'anteprima approvata sul web (`proto/app.js`). */
export const ROAD_MAP_DAY = {
  bg: '#F4EBDC',
  park: '#CBE2A8',
  wood: '#B2D48E',
  water: '#A9DAD5',
  shore: '#93CBC5',
  road: '#FFFFFF',
  casing: '#E2D2B8',
  major: '#FFFDF8',
  majorCasing: '#DCC8A6',
  building: '#FBF5EA',
  shade: '#7A5A28',
  rail: '#D9CBB2',
  label: '#8B7750',
} as const;

/** Notte di Road (fogli scuri): stesse forme, tinte scure tenui, niente rilievo. */
export const ROAD_MAP_NIGHT = {
  bg: '#1F1E1C',
  park: '#26302A',
  wood: '#26302A',
  water: '#1F2A2E',
  shore: '#1F2A2E',
  road: '#3A3936',
  casing: '#2A2927',
  major: '#3A3936',
  majorCasing: '#2A2927',
  building: '#262523',
  shade: '#000000',
  rail: '#2A2927',
  label: '#6E6A62',
} as const;

/** Nome dell'immagine degli alberelli (registrata da `RoadVectorMap`). */
export const ROAD_TREES_IMAGE = 'road-trees';

/** Inquadratura del plastico (come il web): inclinazione e rotazione. */
export const ROAD_PITCH = 42;
export const ROAD_BEARING = -14;

type Palette = { [K in keyof typeof ROAD_MAP_DAY]: string };
type Layer = Record<string, unknown>;

const SRC = 'osm';
const cls = (...c: string[]) => ['match', ['get', 'class'], c, true, false];
const ramp = (...stops: number[]) => ['interpolate', ['linear'], ['zoom'], ...stops];
const roadWidth = (k: number) => ['interpolate', ['exponential', 1.5], ['zoom'], 10, 0.7 * k, 13, 2.6 * k, 15, 8 * k, 17, 24 * k];

function fill(id: string, layer: string, color: string, filter?: unknown, opacity?: number): Layer {
  return {
    id,
    type: 'fill',
    source: SRC,
    'source-layer': layer,
    ...(filter ? { filter } : {}),
    paint: { 'fill-color': color, ...(opacity != null ? { 'fill-opacity': opacity } : {}) },
  };
}

function line(id: string, layer: string, filter: unknown, color: string, width: unknown, extra: { minzoom?: number; dash?: number[] } = {}): Layer {
  return {
    id,
    type: 'line',
    source: SRC,
    'source-layer': layer,
    filter,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': color, 'line-width': width, ...(extra.dash ? { 'line-dasharray': extra.dash } : {}) },
    ...(extra.minzoom ? { minzoom: extra.minzoom } : {}),
  };
}

function names(c: Palette): Layer[] {
  return [
    { id: 'road-names-major', filter: cls('primary', 'secondary', 'tertiary', 'trunk'), minzoom: 14.2 },
    { id: 'road-names-minor', filter: cls('minor'), minzoom: 15.6 },
  ].map(({ id, filter, minzoom }) => ({
    id,
    type: 'symbol',
    source: SRC,
    'source-layer': 'transportation_name',
    minzoom,
    filter,
    layout: {
      'symbol-placement': 'line',
      'text-field': ['coalesce', ['get', 'name:it'], ['get', 'name']],
      'text-font': ['Noto Sans Regular'],
      'text-size': ramp(14, 11, 17, 14),
      'symbol-spacing': 420,
      'text-padding': 18,
    },
    paint: { 'text-color': c.label, 'text-halo-color': c.major, 'text-halo-width': 1.6 },
  }));
}

/** Edifici in rilievo: bassi (il 62% del vero, al massimo 43 m) per non coprire le vie strette. */
const BUILDINGS_3D: Layer = {
  id: 'road-buildings',
  type: 'fill-extrusion',
  source: SRC,
  'source-layer': 'building',
  minzoom: 13.6,
  paint: {
    'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 10], 0, '#FDF8EF', 25, '#F9EFDD', 80, '#F2DFC2'],
    'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13.6, 0, 14.6, ['*', 0.62, ['min', 70, ['coalesce', ['get', 'render_height'], 10]]]],
    'fill-extrusion-opacity': 0.96,
    'fill-extrusion-vertical-gradient': true,
  },
};

function build(c: Palette, { relief, trees, night }: { relief: boolean; trees: boolean; night?: boolean }): StyleSpecification {
  const MAJOR = cls('motorway', 'trunk', 'primary');
  const SECOND = cls('secondary', 'tertiary');
  const MINOR = cls('minor', 'service');
  const layers: Layer[] = [
    { id: 'background', type: 'background', paint: { 'background-color': c.bg } },
    fill('park', 'park', c.park),
    fill('grass', 'landcover', c.park, cls('grass')),
    fill('wood', 'landcover', c.wood, cls('wood')),
    fill('pitch', 'landuse', c.wood, cls('pitch', 'cemetery'), 0.55),
    ...(trees
      ? [
          // alberelli: motivo sopra il verde, entrano avvicinandosi
          {
            id: 'road-trees-park',
            type: 'fill',
            source: SRC,
            'source-layer': 'park',
            minzoom: 13,
            paint: { 'fill-pattern': ROAD_TREES_IMAGE, 'fill-opacity': ramp(13, 0, 14.2, 1) },
          },
          {
            id: 'road-trees-wood',
            type: 'fill',
            source: SRC,
            'source-layer': 'landcover',
            filter: cls('wood', 'grass'),
            minzoom: 13,
            paint: { 'fill-pattern': ROAD_TREES_IMAGE, 'fill-opacity': ramp(13, 0, 14.2, 1) },
          },
        ]
      : []),
    { ...fill('water', 'water', c.water), paint: { 'fill-color': c.water, 'fill-outline-color': c.shore } },
    line('waterway', 'waterway', cls('river', 'canal'), c.water, ramp(11, 2, 16, 14)),
    line('road-minor-c', 'transportation', MINOR, c.casing, roadWidth(0.62), { minzoom: 13.2 }),
    line('road-second-c', 'transportation', SECOND, c.casing, roadWidth(1.22)),
    line('road-major-c', 'transportation', MAJOR, c.majorCasing, roadWidth(1.62)),
    line('road-minor', 'transportation', MINOR, c.road, roadWidth(0.46), { minzoom: 12 }),
    line('road-second', 'transportation', SECOND, c.road, roadWidth(1)),
    line('road-major', 'transportation', MAJOR, c.major, roadWidth(1.36)),
    line('rail', 'transportation', cls('rail', 'transit'), c.rail, 1.6, { minzoom: 12, dash: [3, 2] }),
    ...(night
      ? []
      : [
          // l'ombra degli edifici: una copia spostata, che cresce avvicinandosi
          {
            id: 'road-buildings-shade',
            type: 'fill',
            source: SRC,
            'source-layer': 'building',
            minzoom: 13.6,
            paint: {
              'fill-color': c.shade,
              'fill-opacity': ramp(13.6, 0, 14.6, relief ? 0.17 : 0.1),
              'fill-translate': relief ? ['interpolate', ['linear'], ['zoom'], 14, ['literal', [2, 2]], 17, ['literal', [13, 11]]] : [1.5, 2],
            },
          },
          relief
            ? BUILDINGS_3D
            : { ...fill('road-buildings', 'building', c.building), minzoom: 13.4, paint: { 'fill-color': c.building, 'fill-opacity': ramp(13.4, 0, 14.6, 1) } },
        ]),
    ...names(c),
  ];
  return {
    version: 8,
    glyphs: GLYPHS,
    sources: { [SRC]: { type: 'vector', url: TILES } },
    ...(relief ? { light: { anchor: 'map', position: [1.3, 215, 42], color: '#fff3df', intensity: 0.3 } } : {}),
    layers,
  } as unknown as StyleSpecification;
}

/** Mappe grandi di Road: edifici in rilievo e alberelli. */
export const ROAD_MAP_STYLE = build(ROAD_MAP_DAY, { relief: true, trees: true });
/** Mini-mappe e copertine: la stessa città, piatta, con gli alberelli. */
export const ROAD_MAP_STYLE_FLAT = build(ROAD_MAP_DAY, { relief: false, trees: true });
export const ROAD_MAP_STYLE_NIGHT = build(ROAD_MAP_NIGHT, { relief: false, trees: false, night: true });

/* ── tracciati (come il web, `road-map.ts`, Tiziano 25/12/2026) ─────────── */

/**
 * Il percorso di cui si parla: grafite morbida con l'alone bianco. Il lime sta
 * solo negli accenti piccoli (posizione attuale, scelta, alone del punto
 * critico), sempre separato dalla grafite da un bordo bianco.
 */
export const ROUTE_INK = '#5B5A57';
/** Percorsi che fanno da sfondo: gli altri dell'elenco, il resto dell'uscita. */
export const ROUTE_SOFT = '#ABA69B';
/** Percorsi d'esame: tratteggio neutro. */
export const ROUTE_DASH = '#8A857B';
export const ROUTE_HALO = '#FFFFFF';
/** Tratti delle segnalazioni «zona». */
export const ROUTE_EXTENT = '#C13515';
