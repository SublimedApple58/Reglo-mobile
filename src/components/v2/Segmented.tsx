import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Animated, { runOnJS, SharedValue, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';
import { V2, V2_MOTION, V2_SHADOW, V2_TYPE, ab } from '../../theme/v2';
import { SHEET_NIGHT, useSheetNight } from '../../theme/night';

/**
 * Segmentato v2 (§V2.0, misurato sui selettori di Esplora): capsula alta 40,
 * binario `#F2F2F2`, cursore bianco a capsula, etichette 13 (caption) — grigie,
 * nera semibold quella scelta. Binario grigio tenue, cursore bianco con un'ombra appena
 * accennata. Trascinabile come quello di iOS (il cursore segue il dito e si
 * posa sulla voce più vicina), tocco diretto, haptic a ogni cambio di voce.
 * Tutto sul thread UI; `onChange` parte al rilascio.
 *
 * `look="outline"` (piano 018 fase 5b, foglio «Filtri» di Airbnb, «Tipo di alloggio»): riquadro bianco col bordo
 * `#DDDDDD` alto 53, cursore = riquadro `#F7F7F7` col bordo nero 2, fili verticali fra le voci (spariti accanto al
 * cursore), etichette 16/400 nere. Stesso trascinamento e stessi tocchi.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  look = 'track',
  testID,
}: {
  options: Array<{ value: T; label: string; testID?: string }>;
  /** `null` = niente scelto ancora: binario vuoto, il cursore compare alla prima scelta. */
  value: T | null;
  onChange: (v: T) => void;
  look?: 'track' | 'outline';
  testID?: string;
}) {
  // Sopra Road di notte (`SheetNightContext`): binario grigio scuro, cursore grigio, testo chiaro.
  const night = useSheetNight();
  const outline = look === 'outline';
  // Margine fra il bordo esterno e il cursore (bordo compreso).
  const inset = outline ? OUTLINE_INSET : 2;
  const n = options.length;
  const [w, setW] = useState(0);
  const seg = w > 0 ? (w - inset * 2) / n : 0;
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
  const commit = (i: number) => onChange(options[i].value);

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
      x.value = withTiming(i * seg, V2_MOTION.segment);
      runOnJS(commit)(i);
    });

  const tap = Gesture.Tap().onEnd((e) => {
    const i = Math.min(n - 1, Math.max(0, Math.floor((e.x - inset) / seg)));
    if (i !== last.value) {
      last.value = i;
      x.value = withTiming(i * seg, V2_MOTION.segment);
      runOnJS(tick)();
      runOnJS(commit)(i);
    }
  });

  const thumb = useAnimatedStyle(() => ({ opacity: ready.value * has.value, transform: [{ translateX: x.value }] }));

  if (outline) {
    return (
      <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
        <View style={so.track} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} accessibilityRole="tablist" testID={testID}>
          {seg
            ? options.slice(1).map((o, k) => (
                <OutlineSep key={o.value} at={k + 1} seg={seg} x={x} has={has} />
              ))
            : null}
          {seg ? <Animated.View style={[so.thumb, { width: seg }, thumb]} /> : null}
          {options.map((o) => (
            <View key={o.value} style={s.segItem} accessibilityRole="tab" accessibilityLabel={o.label} accessibilityState={{ selected: o.value === value }} testID={o.testID}>
              <Text style={[so.text, n >= 5 && so.textTight]} numberOfLines={1}>
                {o.label}
              </Text>
            </View>
          ))}
        </View>
      </GestureDetector>
    );
  }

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

/** Filo verticale fra la voce `at - 1` e `at`: sparisce quando il cursore tocca una delle due. */
function OutlineSep({ at, seg, x, has }: { at: number; seg: number; x: SharedValue<number>; has: SharedValue<number> }) {
  const st = useAnimatedStyle(() => {
    const d = Math.abs(x.value / seg - (at - 0.5));
    return { opacity: 1 - has.value * (1 - Math.min(1, Math.max(0, d - 0.5) * 2)) };
  });
  return <Animated.View style={[so.sep, { left: OUTLINE_INSET - 1 + at * seg }, st]} />;
}

/** Bordo 1 + 4 di aria fino al cursore (Airbnb, foglio «Filtri»). */
const OUTLINE_INSET = 5;
const OUTLINE_H = ab(53);

const so = StyleSheet.create({
  track: {
    height: OUTLINE_H,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: V2.lineStrong,
    backgroundColor: V2.bg,
    flexDirection: 'row',
    padding: OUTLINE_INSET - 1,
  },
  thumb: {
    position: 'absolute',
    top: OUTLINE_INSET - 1,
    left: OUTLINE_INSET - 1,
    bottom: OUTLINE_INSET - 1,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: V2.ink,
    backgroundColor: '#F7F7F7',
  },
  sep: { position: 'absolute', top: '22%', bottom: '22%', width: StyleSheet.hairlineWidth * 2, backgroundColor: V2.lineStrong },
  text: { ...V2_TYPE.body, letterSpacing: -0.2, textAlign: 'center' },
  // Cinque voci (Airbnb ne mette al massimo quattro): 14, così «Patentati» e «In attesa» respirano.
  textTight: { fontSize: 14, lineHeight: 18, letterSpacing: -0.3 },
});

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
