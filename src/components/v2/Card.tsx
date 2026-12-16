import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { V2, V2_CARD_PAD, V2_RADIUS, V2_RADIUS_HERO, V2_SHADOW } from '../../theme/v2';
import { PressableScale } from './PressableScale';

/**
 * Card v2 — toni scelti per ruolo e non per gusto (misure Airbnb, §V2.0):
 * - `hero` (default): l'unica protagonista con contenuto vero (card del
 *   Profilo): bianca, ombra `card`, raggio 24, padding 24.
 * - `white`: card bianca con miniatura e testo (card dell'alloggio in
 *   Viaggio): ombra `card`, raggio 20, padding 8 attorno alla miniatura.
 *   Mai una card fatta solo per un'icona o un riassunto (quello è una riga).
 * - `fill`: superficie tenue piatta, per raggruppare senza dare rilievo.
 * - `outline`: card a filo dentro un foglio o una pagina bianca (il «timbro» del
 *   foglio di Airbnb, video del 16/12/2026): filo 1 `lineStrong`, raggio 24,
 *   padding 24, MAI ombra. Nei fogli le card sono sempre così.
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
  tone?: 'hero' | 'white' | 'fill' | 'outline' | 'plain';
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const look = [s.base, tone === 'hero' && [s.hero, V2_SHADOW.card], tone === 'white' && [s.white, V2_SHADOW.card], tone === 'fill' && s.fill, tone === 'outline' && s.outline, style];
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
  hero: { backgroundColor: V2.bg, padding: 24, borderRadius: V2_RADIUS_HERO },
  white: { backgroundColor: V2.bg, padding: V2_CARD_PAD },
  fill: { backgroundColor: V2.fill, padding: 16 },
  outline: { backgroundColor: V2.bg, padding: 24, borderRadius: V2_RADIUS_HERO, borderWidth: 1, borderColor: V2.lineStrong },
});
