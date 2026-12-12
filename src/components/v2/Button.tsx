import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { V2, V2_CTA_HEIGHT, V2_PRESS_SCALE, V2_RADIUS } from '../../theme/v2';
import { PressableScale } from './PressableScale';
import { LoadingDots } from './LoadingDots';

/**
 * Bottone v2, piatto:
 * - `primary`: nero morbido `#222` pieno, testo bianco (UNA per schermata);
 * - `secondary`: grigio tenue `V2.fill`, testo `#222` (un comando secondario
 *   vero, mai un testo grigio);
 * - `plain`: solo testo `#222` sottolineabile, per «Annulla» e simili.
 * Spento = grigio tenue con testo terziario. In attesa: l'etichetta non cambia,
 * compaiono tre puntini al suo posto (mai uno spinner). Mai lime.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  busy,
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'plain';
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const off = disabled && !busy;
  const bg = variant === 'plain' ? 'transparent' : off ? V2.fill : variant === 'primary' ? V2.ink : V2.fill;
  const fg = off ? V2.ink3 : variant === 'primary' ? '#FFFFFF' : V2.ink;
  return (
    <PressableScale
      scale={V2_PRESS_SCALE.cta}
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      testID={testID}
      style={[s.cta, { backgroundColor: bg }, variant === 'plain' && s.plain, style]}
    >
      <Text style={[s.text, { color: fg, opacity: busy ? 0 : 1 }, variant === 'plain' && s.plainText]}>{label}</Text>
      {busy ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <LoadingDots color={fg} />
        </View>
      ) : null}
    </PressableScale>
  );
}

const s = StyleSheet.create({
  cta: {
    height: V2_CTA_HEIGHT,
    borderRadius: V2_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  plain: { height: 44, paddingHorizontal: 8, alignSelf: 'center' },
  text: { fontSize: 17, fontWeight: '600', letterSpacing: -0.2 },
  plainText: { fontWeight: '500', textDecorationLine: 'underline' },
});
