import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';

/**
 * Righine grigie a 45° (le pause e i blocchi istruttore dell'Agenda, v2
 * 13/12/2026): come `.pause` della tavola 31, niente bordo. Riempie il
 * genitore, che deve avere `overflow: 'hidden'` e il raggio.
 */
export function StripeFill({ stripe = '#EFEFEF', bg = '#FFFFFF' }: { stripe?: string; bg?: string }) {
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <Pattern id="agenda-stripes" width={8} height={8} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <Rect width={4} height={8} fill={stripe} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={bg} />
      <Rect width="100%" height="100%" fill="url(#agenda-stripes)" />
    </Svg>
  );
}
