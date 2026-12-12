import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { V2 } from '../../theme/v2';

/**
 * Casella v2 (24, raggio 6, filo 1.5 grigio): il nero entra in dissolvenza
 * mentre la spunta bianca si traccia (200 ms, niente rimbalzo), e così esce.
 * Alla prima comparsa è già nello stato giusto.
 */
export function Checkbox({ on }: { on: boolean }) {
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(on ? 1 : 0, { duration: 200, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
  }, [on, p]);
  const fill = useAnimatedStyle(() => ({ opacity: p.value }));
  const stroke = useAnimatedProps(() => ({ strokeDashoffset: CHECK_LEN * (1 - p.value) }));
  return (
    <View style={s.box}>
      <Animated.View style={[s.fill, fill]}>
        <Svg width={24} height={24} viewBox="0 0 24 24">
          <AnimatedPath
            d={CHECK_PATH}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={[CHECK_LEN, CHECK_LEN]}
            animatedProps={stroke}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const CHECK_PATH = 'M6.6 12.6 L10.4 16.3 L17.6 8.2';
const CHECK_LEN = 17.4;
const AnimatedPath = Animated.createAnimatedComponent(Path);

const s = StyleSheet.create({
  box: {
    width: 24, height: 24, borderRadius: 6, overflow: 'hidden',
    borderWidth: 1.5, borderColor: V2.ink3, alignItems: 'center', justifyContent: 'center',
  },
  fill: { ...StyleSheet.absoluteFillObject, backgroundColor: V2.ink, alignItems: 'center', justifyContent: 'center' },
});
