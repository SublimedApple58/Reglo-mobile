import React from 'react';
import Svg, { Path } from 'react-native-svg';

/**
 * Il «+» della capsula «Prenota una guida» (Tiziano 16/12/2026: al posto della lente). Stesso set e stesso tratto
 * della lente Ionicons che sostituisce: a parità di `size` ha il tratto 32/512 di `size` e lo stesso ingombro
 * (75% del riquadro), punte tonde. Un `add` di Ionicons alla stessa misura verrebbe più piccolo (56%), e
 * ingrandendolo il tratto si ispessirebbe.
 */
export function PlusGlyph({ size, color }: { size: number; color: string }) {
  const s = (32 / 512) * size;
  const a = size * 0.125;
  const b = size * 0.875;
  const m = size / 2;
  return (
    <Svg width={size} height={size}>
      <Path d={`M${m} ${a}V${b}M${a} ${m}H${b}`} stroke={color} strokeWidth={s} strokeLinecap="round" fill="none" />
    </Svg>
  );
}
