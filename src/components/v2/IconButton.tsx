import React from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { V2, V2_ICON_BUTTON, V2_PRESS_SCALE, V2_SHADOW } from '../../theme/v2';
import { PressableScale } from './PressableScale';

/**
 * Bottone tondo v2 (X, indietro, azioni in testata), glifo monocromatico `#222`:
 * - sul bianco: cerchio grigio tenue `V2.fill`, piatto;
 * - `onImage` (sopra una foto o una copertina): cerchio bianco con l'ombra
 *   `float`, perché sta in primo piano.
 */
export function IconButton({
  icon,
  onPress,
  onImage,
  label,
  style,
  testID,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  onImage?: boolean;
  label: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <PressableScale
      scale={V2_PRESS_SCALE.small}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      testID={testID}
      style={[s.btn, onImage ? [s.onImage, V2_SHADOW.float] : s.onWhite, style]}
    >
      <Ionicons name={icon} size={18} color={V2.ink} />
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
  onImage: { backgroundColor: '#FFFFFF' },
  onWhite: { backgroundColor: V2.fill },
});
