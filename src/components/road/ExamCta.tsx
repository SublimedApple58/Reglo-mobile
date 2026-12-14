import { BusyLabel } from '../v2/LoadingDots';
import React from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { CLAY_EXAM } from '../../theme/clay';
import { V2_FONT } from '../../theme/fonts';
import { V2_CTA_HEIGHT, V2_CTA_RADIUS } from '../../theme/v2';

/**
 * R4 Road Exam — CTA nel viola scuro dell'esame (anteprime approvate il
 * 10/11/2026): «Avvia Road Exam» nel foglio esame e «Termina registrazione»
 * nel pannello in guida (variante B). Piatta come la CTA v2 (raggio 12, piano 006),
 * tre puntini al posto del testo mentre attende.
 */
export function ExamCta({
  title,
  onPress,
  loading,
  height = V2_CTA_HEIGHT,
  style,
  testID,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  height?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      accessibilityState={{ busy: !!loading }}
      testID={testID}
      style={({ pressed }) => [s.cta, { height }, pressed && s.pressed, style]}
    >
      <BusyLabel busy={!!loading} color={'#FFFFFF'}><Text style={s.tx}>{title}</Text></BusyLabel>
    </Pressable>
  );
}

const s = StyleSheet.create({
  cta: {
    alignItems: 'center',
    justifyContent: 'center',
    // v2 (piano 006 fase 3): piatta come la CTA v2, raggio 12, niente volume clay; resta il viola dell'esame.
    borderRadius: V2_CTA_RADIUS,
    backgroundColor: CLAY_EXAM.ink,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  tx: { fontSize: 16, fontFamily: V2_FONT.semibold, color: '#FFFFFF', letterSpacing: -0.2 },
});
