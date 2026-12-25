import React, { memo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Ellipse, G, Path, Rect } from 'react-native-svg';

/**
 * Fondo delle miniature di percorso (Tiziano 13/12/2026): una mappa minimale
 * INVENTATA, chiara e fresca come le tessere di Airbnb, al posto del fondo
 * beige piatto che incupiva la sezione. Fondo chiarissimo e tanto vuoto, una
 * strada principale bianca larga e due sottili, una macchia di verde e un
 * angolo d'acqua tenui. Non è la
 * mappa vera (mai mappe né snapshot nelle liste): tre varianti dello stesso
 * disegno, scelte dal percorso (`seed`), così le righe non sono tutte uguali.
 * Il lime dei capi del percorso tocca solo il bianco.
 */
export const MINI_MAP = {
  // Toni del «plastico» (26/12/2026), gli stessi della miniatura web (`RouteTile`).
  bg: '#F5EDE0',
  casing: '#E8DCC6',
  road: '#FFFFFF',
  park: '#CFE4B0',
  water: '#B5DFDA',
} as const;

// Poche strade e tanta aria (Tiziano 13/12/2026: «aria, non una griglia»):
// una principale larga che attraversa in diagonale, due secondarie sottili.
const MAJOR = 'M-6 48C18 42 40 30 70 20';
const MINORS = 'M20 -6C22 20 25 44 28 70M-6 14C20 12 44 8 70 4';

/** Un numero stabile per scegliere la variante (0, 1 o 2) da un percorso. */
export const backdropSeed = (pt?: readonly number[] | null) =>
  pt && pt.length >= 2 ? Math.abs(Math.round(pt[0] * 1e4) + Math.round(pt[1] * 1e4)) % 3 : 0;

export const MiniMapBackdrop = memo(function MiniMapBackdrop({ size, seed = 0 }: { size: number; seed?: number }) {
  // Varianti: com'è, specchiata in orizzontale, specchiata in verticale.
  const flip = seed === 1 ? 'translate(64 0) scale(-1 1)' : seed === 2 ? 'translate(0 64) scale(1 -1)' : undefined;
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Rect width={64} height={64} fill={MINI_MAP.bg} />
      <G transform={flip}>
        <Ellipse cx={50} cy={34} rx={11} ry={8} fill={MINI_MAP.park} />
        <Path d="M-2 66C6 58 16 57 24 66Z" fill={MINI_MAP.water} />
        <Path d={MINORS} stroke={MINI_MAP.casing} strokeWidth={2.6} fill="none" strokeLinecap="round" />
        <Path d={MINORS} stroke={MINI_MAP.road} strokeWidth={1.4} fill="none" strokeLinecap="round" />
        <Path d={MAJOR} stroke={MINI_MAP.casing} strokeWidth={6.4} fill="none" strokeLinecap="round" />
        <Path d={MAJOR} stroke={MINI_MAP.road} strokeWidth={5} fill="none" strokeLinecap="round" />
      </G>
    </Svg>
  );
});
