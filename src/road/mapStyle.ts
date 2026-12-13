import type { StyleSpecification } from '@maplibre/maplibre-react-native';

/**
 * Stile delle mappe di Road (tavola `fase6/49`, variante A scelta da Tiziano il
 * 13/12/2026): un'illustrazione, non una pianta. Fondo crema piatto, solo
 * strade principali (fino alle terziarie) bianche da 9 con il bordino, vie
 * minori bianche sottili senza bordino, verde e acqua in
 * tinte tenui; niente scritte, edifici, viette o marciapiedi. Acque minuscole
 * (fontane, vasche) filtrate per area.
 *
 * Tile vettoriali OpenFreeMap (schema OpenMapTiles, gratis e senza chiave);
 * per passare a tile nostre basta cambiare `TILES`.
 */
const TILES = 'https://tiles.openfreemap.org/planet';

export const ROAD_MAP_DAY = {
  bg: '#F6F0E4',
  park: '#CFE6B4',
  water: '#BFE0E4',
  road: '#FFFFFF',
  casing: '#EADFCC',
} as const;

/** Notte di Road (guida in corso col buio): stesse forme, tinte scure tenui. */
export const ROAD_MAP_NIGHT = {
  bg: '#1F1E1C',
  park: '#26302A',
  water: '#1F2A2E',
  road: '#3A3936',
  casing: '#2A2927',
} as const;

type Palette = { bg: string; park: string; water: string; road: string; casing: string };

const ROADS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'];
/** Larghezza della strada per zoom: 9 pt a zoom 15 (la tavola), più sottile da lontano. */
const roadWidth = (k: number) => ['interpolate', ['exponential', 1.4], ['zoom'], 11, 2 * k, 15, 9 * k, 18, 22 * k];

function build(c: Palette): StyleSpecification {
  const roadFilter = ['match', ['get', 'class'], ROADS, true, false];
  return {
    version: 8,
    sources: { o: { type: 'vector', url: TILES } },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': c.bg } },
      { id: 'park', type: 'fill', source: 'o', 'source-layer': 'park', paint: { 'fill-color': c.park } },
      {
        id: 'green',
        type: 'fill',
        source: 'o',
        'source-layer': 'landcover',
        filter: ['match', ['get', 'class'], ['grass', 'wood'], true, false],
        paint: { 'fill-color': c.park },
      },
      {
        // Le acque piccole (fontane, vasche) sono puntini che sporcano: restano fiumi e laghi.
        id: 'water',
        type: 'fill',
        source: 'o',
        'source-layer': 'water',
        filter: ['match', ['get', 'class'], ['river', 'lake', 'ocean'], true, false],
        paint: { 'fill-color': c.water },
      },
      {
        id: 'river',
        type: 'line',
        source: 'o',
        'source-layer': 'waterway',
        filter: ['==', ['get', 'class'], 'river'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': c.water, 'line-width': 10 },
      },
      {
        // Vie minori (13/12, verifica a schermo): senza, pin e percorsi d'esame
        // finivano su strade non disegnate. Sottili, senza bordino, sotto le
        // principali: la tavola resta leggibile.
        id: 'road-minor',
        type: 'line',
        source: 'o',
        'source-layer': 'transportation',
        filter: ['==', ['get', 'class'], 'minor'],
        minzoom: 13,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': c.road, 'line-width': roadWidth(0.33) },
      },
      {
        id: 'road-casing',
        type: 'line',
        source: 'o',
        'source-layer': 'transportation',
        filter: roadFilter,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': c.casing, 'line-width': roadWidth(12 / 9) },
      },
      {
        id: 'road',
        type: 'line',
        source: 'o',
        'source-layer': 'transportation',
        filter: roadFilter,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': c.road, 'line-width': roadWidth(1) },
      },
    ],
  } as unknown as StyleSpecification;
}

export const ROAD_MAP_STYLE = build(ROAD_MAP_DAY);
export const ROAD_MAP_STYLE_NIGHT = build(ROAD_MAP_NIGHT);
