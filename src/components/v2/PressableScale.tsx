import React from 'react';
import { Pressable, PressableProps, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { V2_MOTION, V2_PRESS_SCALE } from '../../theme/v2';

const APressable = Animated.createAnimatedComponent(Pressable);

/**
 * Tocco v2: la superficie scala appena sul thread UI (solo transform, mai
 * ombre né colori animati). Base di bottoni, card e righe toccabili.
 *
 * `dim` (piano 011, misurato sul video di Airbnb il 16/12/2026): invece della
 * scala, uno strato del colore dato sopra la superficie entra in 60 ms al tocco
 * ed esce in 120 ms al rilascio (solo opacità). È il tocco delle CTA grandi:
 * nel video «Avanti» non cambia misura, si scurisce (fondo da 30 a 20 di
 * luminosità) e torna subito.
 */
export function PressableScale({
  scale = V2_PRESS_SCALE.card,
  dim,
  style,
  children,
  onPressIn,
  onPressOut,
  ...rest
}: PressableProps & {
  scale?: number;
  /** Strato al tocco, es. `rgba(0,0,0,0.33)`: con `dim` la superficie non scala. */
  dim?: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const p = useSharedValue(0);
  const to = dim ? 1 : scale;
  const a = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(p.value, [0, 1], [1, to]) }] }));
  const veil = useAnimatedStyle(() => ({ opacity: p.value }));
  const radius = dim ? (StyleSheet.flatten(style) as ViewStyle | undefined)?.borderRadius : undefined;
  return (
    <APressable
      {...rest}
      onPressIn={(e) => {
        p.value = withTiming(1, dim ? V2_MOTION.pressDimIn : V2_MOTION.press);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        p.value = withTiming(0, dim ? V2_MOTION.pressDimOut : V2_MOTION.press);
        onPressOut?.(e);
      }}
      style={[style, a]}
    >
      {/* Lo strato sta SOTTO il contenuto: si scurisce il fondo, la scritta resta piena. */}
      {dim ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: dim, borderRadius: radius as number | undefined }, veil]}
        />
      ) : null}
      {children}
    </APressable>
  );
}
