import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { V2, V2_RADIUS, V2_SHADOW } from '../../theme/v2';
import { PressableScale } from './PressableScale';

/**
 * Card v2 — tre toni, scelti per ruolo e non per gusto:
 * - `hero` (default): la card PROTAGONISTA, una per schermata. Bianca con
 *   l'ombra morbida `card` (Airbnb): si stacca dal fondo senza bordo.
 * - `fill`: superficie tenue piatta, per raggruppare senza dare rilievo.
 * - `plain`: nessun fondo né ombra (card ripetute in lista: foto + testo).
 * Mai più di una `hero` per schermata, mai ombra sulle righe.
 */
export function Card({
  tone = 'hero',
  onPress,
  style,
  children,
  accessibilityLabel,
  testID,
}: {
  tone?: 'hero' | 'fill' | 'plain';
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const look = [s.base, tone === 'hero' && [s.hero, V2_SHADOW.card], tone === 'fill' && s.fill, style];
  if (!onPress) {
    return (
      <View style={look} testID={testID}>
        {children}
      </View>
    );
  }
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} testID={testID} style={look}>
      {children}
    </PressableScale>
  );
}

const s = StyleSheet.create({
  base: { borderRadius: V2_RADIUS },
  hero: { backgroundColor: V2.bg, padding: 20 },
  fill: { backgroundColor: V2.fill, padding: 20 },
});
