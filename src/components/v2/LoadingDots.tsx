import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

/** Tre puntini che respirano, al posto dell'etichetta di un bottone in attesa. */
export function LoadingDots({ color }: { color: string }) {
  return (
    <View style={s.row}>
      {[0, 1, 2].map((i) => (
        <Dot key={i} i={i} color={color} />
      ))}
    </View>
  );
}

function Dot({ i, color }: { i: number; color: string }) {
  const o = useSharedValue(0.3);
  useEffect(() => {
    o.value = withDelay(
      i * 140,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 360, reduceMotion: ReduceMotion.Never }),
          withTiming(0.3, { duration: 360, reduceMotion: ReduceMotion.Never }),
        ),
        -1,
        false,
        undefined,
        ReduceMotion.Never,
      ),
      ReduceMotion.Never,
    );
  }, [i, o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[s.dot, { backgroundColor: color }, a]} />;
}

const s = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
});
