import React from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { V2 } from '../../theme/v2';

/**
 * La X di chiusura dei fogli (Tiziano 14/12/2026, foglio «Come arrivare» di
 * Airbnb misurato @3x): X nera SENZA tondo, glifo 12 pt, tratto 1,5 con le
 * punte tonde; bersaglio tattile 44 pt. Nella testata dei fogli il centro sta a
 * 36 pt dal bordo destro e a 30 dal bordo alto, come in Airbnb.
 */
export function CloseX({
  onPress,
  label = 'Chiudi',
  color = V2.ink,
  style,
  testID,
}: {
  onPress: () => void;
  label?: string;
  color?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [s.hit, pressed && s.pressed, style]}
      testID={testID}
    >
      <Svg width={GLYPH} height={GLYPH} viewBox="0 0 12 12">
        <Path d="M1 1 L11 11 M11 1 L1 11" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
      </Svg>
    </Pressable>
  );
}

const GLYPH = 12;
export const CLOSE_X_HIT = 44;

const s = StyleSheet.create({
  hit: { width: CLOSE_X_HIT, height: CLOSE_X_HIT, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.5 },
});
