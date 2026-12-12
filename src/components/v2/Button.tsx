import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { V2, V2_BUTTON_SMALL, V2_CTA_HEIGHT, V2_PRESS_SCALE, V2_RADIUS_SMALL, V2_TYPE } from '../../theme/v2';
import { PressableScale } from './PressableScale';
import { LoadingDots } from './LoadingDots';

/**
 * Bottone v2, piatto, misure di Airbnb (§V2.0):
 * - `size="large"` (default): CTA a tutta larghezza, alta 48, a capsula,
 *   etichetta 16 medium («Inizia»);
 * - `size="small"`: bottone grigio alto 40, raggio 12, etichetta 13 medium,
 *   largo quanto il testo («Invita ospiti»).
 * Toni:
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
  size = 'large',
  disabled,
  busy,
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'plain';
  size?: 'large' | 'small';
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
      style={[size === 'small' ? s.small : s.cta, { backgroundColor: bg }, variant === 'plain' && s.plain, style]}
    >
      <Text style={[size === 'small' ? s.smallText : s.text, { color: fg, opacity: busy ? 0 : 1 }, variant === 'plain' && s.plainText]}>{label}</Text>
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
    borderRadius: V2_CTA_HEIGHT / 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  small: {
    height: V2_BUTTON_SMALL,
    borderRadius: V2_RADIUS_SMALL,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    alignSelf: 'flex-start',
  },
  plain: { height: 44, paddingHorizontal: 8, alignSelf: 'center' },
  text: { ...V2_TYPE.button },
  smallText: { ...V2_TYPE.caption },
  plainText: { textDecorationLine: 'underline' },
});
