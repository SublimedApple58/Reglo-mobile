import React from 'react';
import { Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { V2_MOTION, V2_PRESS_SCALE } from '../../theme/v2';

const APressable = Animated.createAnimatedComponent(Pressable);

/**
 * Tocco v2: la superficie scala appena sul thread UI (solo transform, mai
 * ombre né colori animati). Base di bottoni, card e righe toccabili.
 */
export function PressableScale({
  scale = V2_PRESS_SCALE.card,
  style,
  children,
  onPressIn,
  onPressOut,
  ...rest
}: PressableProps & { scale?: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const p = useSharedValue(0);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(p.value, [0, 1], [1, scale]) }] }));
  return (
    <APressable
      {...rest}
      onPressIn={(e) => {
        p.value = withTiming(1, V2_MOTION.press);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        p.value = withTiming(0, V2_MOTION.press);
        onPressOut?.(e);
      }}
      style={[style, a]}
    >
      {children}
    </APressable>
  );
}
