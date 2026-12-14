import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { V2, V2_GUTTER, V2_SHADOW, ab } from '../../theme/v2';

/** Altezza della mappa del percorso dentro un foglio. */
export const ROUTE_MAP_H = 236;

/**
 * La mappa del percorso dentro un foglio (piano 007, 14/12/2026): la stessa nell'app allievo (foglio della guida
 * fatta) e nell'app istruttore (foglio «Percorso»). A tutta larghezza (esce dal margine del foglio), alta 236,
 * niente angoli; il tasto «espandi» è il tondo bianco 36 in basso a destra, lo stesso della copertina della guida
 * fatta. Il tocco apre la mappa grande.
 */
export function RouteMapFrame({
  children,
  onPress,
  height = ROUTE_MAP_H,
  gutter = V2_GUTTER,
  style,
  testID,
}: {
  children: React.ReactNode;
  /** Senza, la mappa non si tocca e il tasto «espandi» non c'è. */
  onPress?: () => void;
  height?: number;
  /** Il margine del foglio da cui la mappa esce: 24 nel v2, 22 nei fogli notte della guida in corso. */
  gutter?: number;
  style?: object;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [s.frame, { height, marginHorizontal: -gutter }, style, pressed && s.pressed]}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? 'Apri la mappa del percorso' : undefined}
      testID={testID}
    >
      {children}
      {onPress ? (
        <View pointerEvents="none" style={s.expand}>
          <Ionicons name="expand-outline" size={18} color={V2.ink} />
        </View>
      ) : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  frame: { overflow: 'hidden' },
  pressed: { opacity: 0.85 },
  expand: {
    position: 'absolute',
    right: ab(16),
    bottom: ab(12),
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: V2.bg,
    alignItems: 'center',
    justifyContent: 'center',
    ...V2_SHADOW.float,
  },
});
