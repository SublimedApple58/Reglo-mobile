import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { V2, V2_RADIUS, V2_SHADOW } from '../../theme/v2';
import { PressableScale } from './PressableScale';

/**
 * Card v2 — tre toni, scelti per ruolo e non per gusto:
 * - `hero` (default): bianca con l'ombra morbida `card` (Airbnb), senza bordo.
 *   Solo per contenuti toccabili o per l'unica protagonista con contenuto vero:
 *   mai una card fatta solo per un'icona o un riassunto (quello è una riga).
 * - `fill`: superficie tenue piatta, per raggruppare senza dare rilievo.
 * - `plain`: nessun fondo né ombra.
 * Mai ombra sulle righe.
 * Una `hero` toccabile apre il dettaglio con un push nativo da destra, MAI con
 * lo zoom: lo zoom è solo delle card piatte (`ZoomCard`, §V2.6 punto 6).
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
