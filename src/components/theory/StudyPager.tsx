import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

/**
 * Le due viste dietro il selettore «Studia | Schede» della pagina argomento (piano 025, scelta di Tiziano 19/12):
 * SEMPRE montate (niente rimontaggi, niente fetch al cambio), dissolvenza incrociata di 180 ms sul thread UI dopo il
 * rilascio del selettore. Il contenitore è alto quanto la più alta delle due: cambiando vista la pagina non accorcia
 * e lo scroll non salta. La vista scelta sta nel flusso, l'altra sopra in assoluto, ferma e senza tocchi.
 */
export function StudyPager({ index, children }: { index: 0 | 1; children: [React.ReactNode, React.ReactNode] }) {
  const p = useSharedValue(index);
  useEffect(() => {
    p.value = withTiming(index, { duration: 180 });
  }, [index, p]);
  const [h, setH] = useState<[number, number]>([0, 0]);
  const onLayout0 = useCallback((e: LayoutChangeEvent) => {
    const v = Math.ceil(e.nativeEvent.layout.height);
    setH((old) => (old[0] === v ? old : [v, old[1]]));
  }, []);
  const onLayout1 = useCallback((e: LayoutChangeEvent) => {
    const v = Math.ceil(e.nativeEvent.layout.height);
    setH((old) => (old[1] === v ? old : [old[0], v]));
  }, []);
  const a0 = useAnimatedStyle(() => ({ opacity: 1 - p.value }));
  const a1 = useAnimatedStyle(() => ({ opacity: p.value }));
  return (
    <View style={{ minHeight: Math.max(h[0], h[1]) }}>
      <Animated.View onLayout={onLayout0} pointerEvents={index === 0 ? 'auto' : 'none'} style={[index === 0 ? null : s.over, a0]}>
        {children[0]}
      </Animated.View>
      <Animated.View onLayout={onLayout1} pointerEvents={index === 1 ? 'auto' : 'none'} style={[index === 1 ? null : s.over, a1]}>
        {children[1]}
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  over: { position: 'absolute', top: 0, left: 0, right: 0 },
});
