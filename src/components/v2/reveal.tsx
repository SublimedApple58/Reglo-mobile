import React, { useEffect, useRef, useState } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import Animated, { runOnJS, SharedValue, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { V2_MOTION } from '../../theme/v2';

/**
 * Dati che arrivano (§V2.3, fase 4 «zero spinner»): lo skeleton e il contenuto
 * si incrociano in 200 ms, SOLO in opacità sul thread UI (niente `entering`,
 * niente layout transitions: vanno bene anche su contenitori con ombre).
 *
 * - `pending` = non c'è ancora niente da mostrare (né cache né rete).
 * - Se i dati ci sono già al primo disegno (cache), niente animazione.
 * - `skeleton` resta montato finché la dissolvenza non è finita, così il
 *   contenuto entra SOPRA lo skeleton che sfuma: mai un vuoto, mai di botto.
 * - `progress` (0 → 1) per chi compone l'opacità da sé (righe di una lista).
 * «Riduci movimento» non spegne niente (`V2_MOTION.fade` ha `ReduceMotion.Never`).
 */
export function useReveal(pending: boolean): {
  content: ReturnType<typeof useAnimatedStyle>;
  bones: ReturnType<typeof useAnimatedStyle>;
  skeleton: boolean;
  progress: SharedValue<number>;
} {
  const progress = useSharedValue(pending ? 0 : 1);
  const [skeleton, setSkeleton] = useState(pending);
  const was = useRef(pending);
  useEffect(() => {
    if (was.current === pending) return;
    was.current = pending;
    if (pending) {
      progress.value = 0;
      setSkeleton(true);
      return;
    }
    progress.value = withTiming(1, V2_MOTION.fade, (done) => {
      if (done) runOnJS(setSkeleton)(false);
    });
  }, [pending, progress]);
  const content = useAnimatedStyle(() => ({ opacity: progress.value }));
  const bones = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));
  return { content, bones, skeleton, progress };
}

/**
 * Qualcosa che compare dopo (una card che arriva coi dati, una striscia di
 * volti): entra in dissolvenza di 200 ms al montaggio, in opacità. Al posto di
 * `entering={FadeIn}`, che è una layout animation.
 */
export function FadeInView({
  children,
  style,
  pointerEvents,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  pointerEvents?: 'box-none' | 'none' | 'auto' | 'box-only';
}) {
  const o = useSharedValue(0);
  useEffect(() => {
    o.value = withTiming(1, V2_MOTION.fade);
  }, [o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View style={[style, a]} pointerEvents={pointerEvents}>
      {children}
    </Animated.View>
  );
}
