import React, { useEffect } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { V2 } from '../../theme/v2';

/**
 * Skeleton v2 con la FORMA VERA del contenuto: blocchi `Bone` grigi tenui dentro
 * un `SkeletonPulse` che respira lentamente in opacità (nessuno spinner, nessun
 * luccichio che corre). All'arrivo dei dati: dissolvenza di 200 ms.
 */
export function SkeletonPulse({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const o = useSharedValue(1);
  useEffect(() => {
    const t = { duration: 700, reduceMotion: ReduceMotion.Never };
    o.value = withRepeat(withSequence(withTiming(0.55, t), withTiming(1, t)), -1, false, undefined, ReduceMotion.Never);
  }, [o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

export function Bone({ w, h, r = 8, style }: { w: number | `${number}%`; h: number; r?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ width: w, height: h, borderRadius: r, backgroundColor: V2.fill }, style]} />;
}
