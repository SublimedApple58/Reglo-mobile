import React from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { V2, V2_GUTTER, V2_HEADER_INSET, V2_ICON_BUTTON, V2_SHADOW } from '../../theme/v2';

/**
 * L'UNICA freccia «indietro» della v2 (Tiziano 15/12/2026): chevron a linea
 * NUDO, senza il tondo grigio dietro, come la X dei fogli (`CloseX`). Glifo
 * 7 × 13, tratto 1,75 con le punte tonde, `#222`; bersaglio tattile 44 pt.
 *
 * Il glifo sta sul bordo SINISTRO del bersaglio e il bersaglio rientra di 8
 * (margine del titolo 24 − rientro delle testate 16): messo dove stava il
 * tondo (a 16 dal bordo) il glifo si allinea al titolo; il bersaglio si
 * allarga a destra (e `hitSlop` a sinistra).
 *
 * `onImage`: sopra una foto il glifo nudo non si legge, quindi lì resta il
 * tondo bianco 40 con l'ombra `float` (glifo al centro).
 */
export function BackArrow({
  onPress,
  label = 'Indietro',
  onImage = false,
  place = 'page',
  disabled,
  style,
  testID,
}: {
  onPress: () => void;
  label?: string;
  onImage?: boolean;
  /** `sheet`: nella testata di un foglio, glifo al centro dei 44 come la `CloseX` di fronte (a 36 dal bordo). */
  place?: 'page' | 'sheet';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={{ left: 12, top: 0, bottom: 0, right: 0 }}
      style={({ pressed }) => [onImage ? [s.round, V2_SHADOW.fab] : place === 'sheet' ? s.sheet : s.hit, pressed && s.pressed, style]}
      testID={testID}
    >
      <Svg width={GLYPH_W} height={GLYPH_H} viewBox="0 0 9 15">
        <Path d="M8 1 L1.5 7.5 L8 14" stroke={V2.ink} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </Pressable>
  );
}

const GLYPH_W = 9;
const GLYPH_H = 15;
export const BACK_ARROW_HIT = 44;

const s = StyleSheet.create({
  hit: {
    width: BACK_ARROW_HIT,
    height: BACK_ARROW_HIT,
    marginLeft: V2_GUTTER - V2_HEADER_INSET,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  sheet: { width: BACK_ARROW_HIT, height: BACK_ARROW_HIT, alignItems: 'center', justifyContent: 'center' },
  round: {
    width: V2_ICON_BUTTON,
    height: V2_ICON_BUTTON,
    borderRadius: V2_ICON_BUTTON / 2,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.5 },
});
