import React, { useCallback, useRef, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import * as Haptics from '../../utils/haptics';
import { V2 } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

/**
 * Capsule in cima a una pagina (v2, tavola 31 dell'Agenda e tavola 82 della tab
 * Guide): le «Today · Upcoming» della schermata Oggi di Airbnb Host, misurate:
 * alte 40, centrate, distanza 12, quella scelta #383838 con l'ombra (mai lime),
 * l'altra grigio chiaro. Il colore passa in 160 ms.
 *
 * Trascinabili come il segmentato nativo (13/12/2026): il dito scorre sulle
 * capsule, si accende quella sotto il dito con un haptic leggero a ogni cambio,
 * la scelta vale al rilascio. Il tocco diretto resta.
 *
 * `dot`: il puntino lime «c'è qualcosa di nuovo» (il puntino su «Messaggi» di
 * Airbnb), solo sulla capsula NON scelta.
 */
export function Capsules<T extends string>({
  options,
  value,
  onChange,
  testID,
}: {
  options: Array<{ value: T; label: string; dot?: boolean }>;
  value: T;
  onChange: (v: T) => void;
  testID?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  // Bordi delle capsule nella riga (x di inizio e di fine), per sapere quale sta sotto il dito.
  const edges = useSharedValue<number[]>([]);
  const boxes = useRef<Array<[number, number]>>([]);
  const last = useSharedValue(-1);
  const current = options.findIndex((o) => o.value === value);

  const onBox = useCallback(
    (i: number, e: LayoutChangeEvent) => {
      const { x, width } = e.nativeEvent.layout;
      boxes.current[i] = [x, x + width];
      if (boxes.current.filter(Boolean).length === options.length) edges.value = boxes.current.flat();
    },
    [edges, options.length],
  );

  const tick = () => Haptics.selectionAsync().catch(() => undefined);
  const commit = (i: number) => {
    setHover(null);
    if (i >= 0 && options[i] && options[i].value !== value) onChange(options[i].value);
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-8, 8])
    .failOffsetY([-14, 14])
    .onBegin(() => {
      last.value = current;
    })
    .onUpdate((e) => {
      const ed = edges.value;
      const n = ed.length / 2;
      if (!n) return;
      // La capsula più vicina al dito (fuori dalla riga vale la prima o l'ultima).
      let best = 0;
      let dist = Number.MAX_VALUE;
      for (let i = 0; i < n; i++) {
        const a = ed[i * 2];
        const b = ed[i * 2 + 1];
        const d = e.x < a ? a - e.x : e.x > b ? e.x - b : 0;
        if (d < dist) {
          dist = d;
          best = i;
        }
      }
      if (best !== last.value) {
        last.value = best;
        runOnJS(setHover)(best);
        runOnJS(tick)();
      }
    })
    .onEnd(() => {
      runOnJS(commit)(last.value);
    })
    .onFinalize((_e, ok) => {
      if (!ok) runOnJS(setHover)(null);
    });

  const lit = hover ?? current;
  return (
    <GestureDetector gesture={pan}>
      <View style={s.row} accessibilityRole="tablist" testID={testID}>
        {options.map((o, i) => (
          <View key={o.value} onLayout={(e) => onBox(i, e)}>
            <Capsule
              label={o.label}
              on={i === lit}
              dot={!!o.dot && i !== current}
              onPress={() => {
                if (o.value === value) return;
                tick();
                onChange(o.value);
              }}
              testID={testID ? `${testID}-${o.value}` : undefined}
            />
          </View>
        ))}
      </View>
    </GestureDetector>
  );
}

/** Il nome di prima: l'Agenda le chiama così. */
export const ScopeCapsules = Capsules;

function Capsule({ label, on, dot, onPress, testID }: { label: string; on: boolean; dot: boolean; onPress: () => void; testID?: string }) {
  const bg = useAnimatedStyle(() => ({ backgroundColor: withTiming(on ? '#383838' : V2.fill, { duration: 160, reduceMotion: ReduceMotion.Never }) }), [on]);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      accessibilityLabel={dot ? `${label}, novità` : label}
      testID={testID}
      hitSlop={4}
    >
      {({ pressed }) => (
        <Animated.View style={[s.cap, on && s.capOn, bg, pressed && s.pressed]}>
          <Text style={[s.tx, on && s.txOn]}>{label}</Text>
          {dot ? <NewDot style={s.dot} /> : null}
        </Animated.View>
      )}
    </Pressable>
  );
}

/**
 * Il puntino lime «nuovo» (tavola 82): lime pieno con un filo lime più scuro
 * (`limeEdge`) e l'anello bianco, così si legge anche sul grigio chiaro; mai
 * il filo nero (il lime non tocca il nero, 13/12/2026). Lo usa anche la riga della guida.
 */
export function NewDot({ style }: { style?: object }) {
  return (
    <View style={[d.ring, style]} pointerEvents="none">
      <View style={d.dot} />
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  cap: { height: 40, paddingHorizontal: 20, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  capOn: { boxShadow: [{ offsetX: 0, offsetY: 2, blurRadius: 6, spreadDistance: 0, color: 'rgba(0,0,0,0.18)' }] },
  pressed: { opacity: 0.8 },
  tx: { fontFamily: V2_FONT.medium, fontSize: 15, lineHeight: 20, color: V2.ink },
  txOn: { color: '#FFFFFF' },
  dot: { position: 'absolute', top: 4, right: 6 },
});

const d = StyleSheet.create({
  ring: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  dot: { width: 13, height: 13, borderRadius: 6.5, backgroundColor: V2.lime, borderWidth: 1.5, borderColor: V2.limeEdge },
});
