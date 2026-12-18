import React, { startTransition, useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Animated, { runOnJS, SharedValue, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';
import { V2, V2_MOTION, V2_SHADOW, V2_TYPE } from '../../theme/v2';
import { SHEET_NIGHT, useSheetNight } from '../../theme/night';

/**
 * Segmentato v2 (§V2.0, misurato sui selettori di Esplora): capsula alta 40,
 * binario `#F2F2F2`, cursore bianco a capsula, etichette 13 (caption) — grigie,
 * nera semibold quella scelta. Binario grigio tenue, cursore bianco con un'ombra appena
 * accennata. Trascinabile come quello di iOS (il cursore segue il dito e si
 * posa sulla voce più vicina), tocco diretto, haptic a ogni cambio di voce.
 * Tutto sul thread UI; `onChange` parte al rilascio.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  testID,
}: {
  options: Array<{ value: T; label: string; testID?: string }>;
  /** `null` = niente scelto ancora: binario vuoto, il cursore compare alla prima scelta. */
  value: T | null;
  onChange: (v: T) => void;
  testID?: string;
}) {
  // Sopra Road di notte (`SheetNightContext`): binario grigio scuro, cursore grigio, testo chiaro.
  const night = useSheetNight();
  const n = options.length;
  const [w, setW] = useState(0);
  const seg = w > 0 ? (w - 4) / n : 0;
  const found = options.findIndex((o) => o.value === value);
  const idx = Math.max(0, found);
  const has = useSharedValue(found >= 0 ? 1 : 0);
  const x = useSharedValue(0);
  const ready = useSharedValue(0);
  const start = useSharedValue(0);
  const last = useSharedValue(found);

  useEffect(() => {
    if (!seg) return;
    if (found < 0) {
      has.value = withTiming(0, V2_MOTION.segment);
      last.value = -1;
      ready.value = 1;
      return;
    }
    if (ready.value === 0 || has.value === 0) {
      // Primo valore (o primo dopo il vuoto): il cursore compare lì, in dissolvenza.
      x.value = idx * seg;
      ready.value = 1;
      has.value = withTiming(1, V2_MOTION.segment);
    } else {
      x.value = withTiming(idx * seg, V2_MOTION.segment);
    }
    last.value = idx;
  }, [found, idx, seg, x, ready, last, has]);

  const tick = () => Haptics.selectionAsync().catch(() => undefined);
  // Fluidità (Tiziano 18/12/2026): il cursore corre da solo sul thread della UI; chi ascolta (che spesso ridisegna o
  // ricarica il contenuto) lo sa a cursore FERMO, non urgente: mai un ridisegno di React durante la corsa.
  const commit = (i: number) => {
    const o = options[i];
    if (o) startTransition(() => onChange(o.value));
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .failOffsetY([-12, 12])
    .onBegin(() => {
      start.value = x.value;
    })
    .onUpdate((e) => {
      const nx = Math.min(Math.max(start.value + e.translationX, 0), seg * (n - 1));
      x.value = nx;
      const i = Math.round(nx / seg);
      if (i !== last.value) {
        last.value = i;
        runOnJS(tick)();
      }
    })
    .onEnd(() => {
      const i = Math.round(x.value / seg);
      x.value = withTiming(i * seg, V2_MOTION.segment, (done) => {
        if (done) runOnJS(commit)(i);
      });
    });

  const tap = Gesture.Tap().onEnd((e) => {
    const i = Math.min(n - 1, Math.max(0, Math.floor((e.x - 2) / seg)));
    if (i !== last.value) {
      last.value = i;
      runOnJS(tick)();
      x.value = withTiming(i * seg, V2_MOTION.segment, (done) => {
        if (done) runOnJS(commit)(i);
      });
    }
  });

  const thumb = useAnimatedStyle(() => ({ opacity: ready.value * has.value, transform: [{ translateX: x.value }] }));

  return (
    <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
      <View style={[s.track, night && sn.track]} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} accessibilityRole="tablist" testID={testID}>
        {seg ? <Animated.View style={[s.thumb, night ? sn.thumb : V2_SHADOW.thumb, { width: seg }, thumb]} /> : null}
        {options.map((o, i) => (
          <SegLabel key={o.value} label={o.label} i={i} seg={seg} x={x} has={has} testID={o.testID} night={night} />
        ))}
      </View>
    </GestureDetector>
  );
}

function SegLabel({ label, i, seg, x, has, testID, night }: { label: string; i: number; seg: number; x: SharedValue<number>; has: SharedValue<number>; testID?: string; night?: boolean }) {
  // Il peso non si anima: si incrociano due testi (normale → forte) guidati dal cursore.
  const strong = useAnimatedStyle(() => ({
    opacity: has.value * (seg ? Math.max(0, 1 - Math.abs(x.value / seg - i)) : i === 0 ? 1 : 0),
  }));
  const normal = useAnimatedStyle(() => ({
    opacity: 1 - has.value * (seg ? Math.max(0, 1 - Math.abs(x.value / seg - i)) : i === 0 ? 1 : 0),
  }));
  return (
    <View style={s.segItem} accessibilityRole="tab" accessibilityLabel={label} testID={testID}>
      <Animated.Text style={[s.segText, night && sn.text, normal]}>{label}</Animated.Text>
      <Animated.Text style={[s.segText, s.segTextOn, night && sn.textOn, StyleSheet.absoluteFill, strong]}>{label}</Animated.Text>
    </View>
  );
}

const s = StyleSheet.create({
  track: {
    height: 40,
    borderRadius: 20,
    backgroundColor: V2.fill,
    flexDirection: 'row',
    padding: 2,
  },
  thumb: {
    position: 'absolute',
    top: 2,
    left: 2,
    bottom: 2,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
  },
  segItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  segText: { ...V2_TYPE.footnote, letterSpacing: 0, textAlign: 'center', textAlignVertical: 'center', lineHeight: 36 },
  segTextOn: { ...V2_TYPE.caption, lineHeight: 36 },
});

const sn = StyleSheet.create({
  track: { backgroundColor: SHEET_NIGHT.surface },
  thumb: { backgroundColor: '#48484A' },
  text: { color: SHEET_NIGHT.ink3 },
  textOn: { color: SHEET_NIGHT.ink },
});
