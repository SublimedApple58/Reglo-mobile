import React from 'react';
import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { V2, ab } from '../../theme/v2';

/**
 * Dissolvenza sotto un header fisso (principio, Tiziano 13/12/2026): il
 * contenuto che scorre sotto una fascia bianca ferma non viene tagliato di
 * netto ma svanisce in 20 pt, dal bianco pieno al trasparente. Va messa
 * appena sotto la fascia (`top` = altezza della fascia), mai sopra i comandi.
 */
export const HEADER_FADE = ab(20);

export function HeaderFade({ top }: { top: number }) {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={[V2.bg, 'rgba(255,255,255,0)']}
      style={[s.fade, { top, height: HEADER_FADE }]}
    />
  );
}

const s = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0 },
});
