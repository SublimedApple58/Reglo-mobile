import React from 'react';
import Svg, { Circle, Path, Polyline, Rect } from 'react-native-svg';
import { V2 } from '../../../theme/v2';

/**
 * Illustrazione del percorso (design system v2): una pianta di città piatta,
 * disegnata in SVG (niente mappe né foto in lista, §15), col tracciato in nero
 * morbido e la partenza in lime. Viewbox 400×300 riempito con `slice`: lo
 * stesso disegno sta nella card e nella copertina del dettaglio, così lo zoom
 * non cambia immagine.
 */

const BG = '#F1F0EB';
const PARK = '#DCE8D2';
const WATER = '#E4E8E0'; // acqua grigio-verde: niente blu
const ROAD = '#FFFFFF';

const MAPS: Array<{ parks: string[]; water?: string; majors: string; minors: string }> = [
  {
    parks: ['M250 40 h70 v55 h-70 z', 'M30 190 h60 v60 h-60 z'],
    water: 'M-10 262 C 90 240, 180 290, 280 268 S 420 250, 420 250 V 320 H -10 Z',
    majors: 'M-10 230 L 420 205 M -10 95 L 420 70 M 120 -10 L 145 320 M 300 -10 L 285 320',
    minors: 'M-10 150 L 420 132 M 60 -10 L 75 320 M 210 -10 L 222 320 M 360 -10 L 352 320 M -10 40 L 420 22',
  },
  {
    parks: ['M150 150 h80 v70 h-80 z'],
    water: 'M300 -10 C 280 80, 340 160, 310 320 H 420 V -10 Z',
    majors: 'M-10 120 L 420 140 M -10 250 L 420 238 M 90 -10 L 70 320 M 245 -10 L 262 320',
    minors: 'M-10 60 L 420 74 M -10 190 L 420 196 M 30 -10 L 20 320 M 170 -10 L 160 320 M 330 -10 L 345 320',
  },
  {
    parks: ['M40 40 h90 v50 h-90 z', 'M280 200 h70 v70 h-70 z'],
    majors: 'M-10 110 L 420 110 M -10 225 L 420 245 M 160 -10 L 160 320 M 330 -10 L 300 320',
    minors: 'M-10 170 L 420 172 M -10 50 L 420 30 M 80 -10 L 95 320 M 245 -10 L 236 320 M 390 -10 L 380 320',
  },
];

export const ROUTE_ART_W = 400;
export const ROUTE_ART_H = 300;

export const RouteArt = React.memo(function RouteArt({
  route,
  map,
  width,
  height,
}: {
  route: Array<[number, number]>;
  map: number;
  width: number;
  height: number;
}) {
  const m = MAPS[map % MAPS.length];
  const pts = route.map(([x, y]) => `${(x * ROUTE_ART_W).toFixed(1)},${(y * ROUTE_ART_H).toFixed(1)}`).join(' ');
  const [sx, sy] = route[0];
  const [ex, ey] = route[route.length - 1];
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${ROUTE_ART_W} ${ROUTE_ART_H}`} preserveAspectRatio="xMidYMid slice">
      <Rect x={-20} y={-20} width={440} height={340} fill={BG} />
      {m.water ? <Path d={m.water} fill={WATER} /> : null}
      {m.parks.map((d, i) => (
        <Path key={i} d={d} fill={PARK} />
      ))}
      <Path d={m.minors} stroke={ROAD} strokeWidth={5} fill="none" />
      <Path d={m.majors} stroke={ROAD} strokeWidth={10} fill="none" />
      <Polyline points={pts} fill="none" stroke={V2.ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={ex * ROUTE_ART_W} cy={ey * ROUTE_ART_H} r={6.5} fill={V2.ink} />
      <Circle cx={sx * ROUTE_ART_W} cy={sy * ROUTE_ART_H} r={10} fill={V2.brand} stroke="#FFFFFF" strokeWidth={3.5} />
    </Svg>
  );
});
