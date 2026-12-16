import React from 'react';
import { Pressable, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { V2, V2_ARROW_BUTTON, V2_ICON_BUTTON, V2_PRESS_SCALE, V2_SHADOW } from '../../theme/v2';
import { PressableScale } from './PressableScale';
import { LineIcon, type LineIconName } from './LineIcon';
import { CLOSE_X_HIT } from './CloseX';

/**
 * Glifi che hanno il loro disegno nel set a linea v2 (`LineIcon`, tratto 1,6 come
 * Airbnb): si usa quello al posto della Ionicon (Tiziano 13/12/2026: la cornetta
 * Ionicons «call-outline» era fuori stile).
 */
const LINE: Partial<Record<string, LineIconName>> = { 'call-outline': 'phoneFill', call: 'phoneFill' };

/**
 * Bottone tondo v2, glifo monocromatico `#222` (misure Airbnb, §V2.0):
 * - `size="md"` (default) 40 pt: X, indietro, campanella in testata;
 * - `size="sm"` 28 pt: la freccia accanto al titolo di sezione.
 * - sul bianco: cerchio grigio tenue `V2.fill`, piatto;
 * - `onImage` (sopra una foto o una copertina): cerchio bianco con l'ombra
 *   `float`, perché sta in primo piano.
 * - `bare`: NUDO come la X (`CloseX`) e la freccia indietro (`BackArrow`): niente
 *   cerchio, glifo 20 `#222`, bersaglio 44 (`CLOSE_X_HIT`), al tocco opacità 0,5
 *   (Tiziano 16/12/2026: la doppia spunta delle Notifiche).
 */
export function IconButton({
  icon,
  onPress,
  onImage,
  bare = false,
  size = 'md',
  label,
  style,
  testID,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  onImage?: boolean;
  bare?: boolean;
  size?: 'md' | 'sm';
  label: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const glyph = LINE[icon] ? (
    <LineIcon name={LINE[icon]!} size={size === 'sm' ? 16 : 20} color={V2.ink} />
  ) : (
    <Ionicons name={icon} size={size === 'sm' ? 16 : 20} color={V2.ink} />
  );
  if (bare) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        testID={testID}
        style={({ pressed }) => [s.bare, pressed && s.barePressed, style]}
      >
        {glyph}
      </Pressable>
    );
  }
  return (
    <PressableScale
      scale={V2_PRESS_SCALE.small}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      testID={testID}
      style={[s.btn, size === 'sm' && s.sm, onImage ? [s.onImage, V2_SHADOW.fab] : s.onWhite, style]}
    >
      {glyph}
    </PressableScale>
  );
}

const s = StyleSheet.create({
  btn: {
    width: V2_ICON_BUTTON,
    height: V2_ICON_BUTTON,
    borderRadius: V2_ICON_BUTTON / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sm: { width: V2_ARROW_BUTTON, height: V2_ARROW_BUTTON, borderRadius: V2_ARROW_BUTTON / 2 },
  onImage: { backgroundColor: '#FFFFFF' },
  onWhite: { backgroundColor: V2.fill },
  bare: { width: CLOSE_X_HIT, height: CLOSE_X_HIT, alignItems: 'center', justifyContent: 'center' },
  barePressed: { opacity: 0.5 },
});
