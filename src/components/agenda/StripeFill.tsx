import React from 'react';
import { StyleSheet, type ViewStyle } from 'react-native';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';

/**
 * Righine grigie a 45° (le pause e i blocchi istruttore dell'Agenda, v2
 * 13/12/2026): come `.pause` della tavola 31, niente bordo. Riempie il
 * genitore, che deve avere `overflow: 'hidden'` e il raggio.
 */
/**
 * Contorno della pausa (e dei blocchi istruttore) in Giorno e Settimana: senza, non si capiva dove iniziava e
 * finiva (Tiziano 14/12/2026). Due varianti in prova: filo grigio tenue 1 pt o ombra morbida.
 */
const PAUSE_EDGE_KIND: 'border' | 'shadow' = 'border';
export const PAUSE_EDGE: ViewStyle = PAUSE_EDGE_KIND === 'border'
  ? { borderWidth: 1, borderColor: '#E2E2E2' }
  : {
      overflow: 'visible',
      boxShadow: [
        { offsetX: 0, offsetY: 0, blurRadius: 2, spreadDistance: 0, color: 'rgba(17,17,17,0.10)' },
        { offsetX: 0, offsetY: 3, blurRadius: 10, spreadDistance: 0, color: 'rgba(17,17,17,0.10)' },
      ],
    };

export function StripeFill({ stripe = '#EFEFEF', bg = '#FFFFFF', radius = 0 }: { stripe?: string; bg?: string; radius?: number }) {
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <Pattern id="agenda-stripes" width={8} height={8} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <Rect width={4} height={8} fill={stripe} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" rx={radius} ry={radius} fill={bg} />
      <Rect width="100%" height="100%" rx={radius} ry={radius} fill="url(#agenda-stripes)" />
    </Svg>
  );
}
