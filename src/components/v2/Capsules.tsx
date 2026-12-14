import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import * as Haptics from '../../utils/haptics';
import { V2, V2_GUTTER } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

/**
 * Capsule in cima a una pagina (v2, tavola 31 dell'Agenda e tavola 82 della tab
 * Guide): le «Today · Upcoming» della schermata Oggi di Airbnb Host, misurate:
 * alte 40, centrate, distanza 12, quella scelta #383838 con l'ombra (mai lime),
 * l'altra grigio chiaro. Il colore passa in 160 ms.
 *
 * Trascinabili come il segmentato nativo (13/12/2026, cursore che scivola dal
 * 14/12): il dito scorre sulle capsule, il cursore scuro scivola su quella
 * sotto il dito con un haptic leggero a ogni cambio, la scelta vale al
 * rilascio. Il tocco diretto resta.
 *
 * `dot`: il puntino lime «c'è qualcosa di nuovo» (il puntino su «Messaggi» di
 * Airbnb), solo sulla capsula NON scelta.
 */
export function Capsules<T extends string>({
  options,
  value,
  onChange,
  testID,
  align = 'center',
}: {
  options: Array<{ value: T; label: string; dot?: boolean }>;
  value: T;
  onChange: (v: T) => void;
  testID?: string;
  /** `left`: sotto un titolo grande allineato a sinistra (tab Guide), col margine della pagina. */
  align?: 'center' | 'left';
}) {
  const [hover, setHover] = useState<number | null>(null);
  // Bordi delle capsule nella riga (x di inizio e di fine), per sapere quale sta sotto il dito.
  const edges = useSharedValue<number[]>([]);
  const boxes = useRef<Array<[number, number]>>([]);
  const [measured, setMeasured] = useState<Array<[number, number]> | null>(null);
  const last = useSharedValue(-1);
  const current = options.findIndex((o) => o.value === value);
  const lit = hover ?? current;

  // Il cursore scuro (piano 007, come il segmentato nativo iOS): uno strato solo che scivola da una capsula
  // all'altra seguendo il dito, 220 ms senza overshoot. L'ombra sta su uno strato a parte, fermo sulla capsula
  // scelta, che sparisce durante la corsa e torna a fine corsa (mai un'ombra su una vista che cambia misura).
  const thumbX = useSharedValue(0);
  const thumbW = useSharedValue(0);
  const shadowOn = useSharedValue(1);
  const placed = useRef(false);
  useEffect(() => {
    const box = measured?.[lit];
    if (!box) return;
    const [a, b] = box;
    if (!placed.current) {
      placed.current = true;
      thumbX.value = a;
      thumbW.value = b - a;
      return;
    }
    thumbX.value = withTiming(a, SLIDE);
    thumbW.value = withTiming(b - a, SLIDE);
    shadowOn.value = 0;
    shadowOn.value = withDelay(SLIDE.duration, withTiming(1, { duration: 120, reduceMotion: ReduceMotion.Never }));
  }, [lit, measured, thumbX, thumbW, shadowOn]);
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: thumbX.value }], width: thumbW.value }));
  const shadowStyle = useAnimatedStyle(() => ({ opacity: shadowOn.value }));

  const onBox = useCallback(
    (i: number, e: LayoutChangeEvent) => {
      const { x, width } = e.nativeEvent.layout;
      boxes.current[i] = [x, x + width];
      if (boxes.current.filter(Boolean).length === options.length) {
        edges.value = boxes.current.flat();
        setMeasured(boxes.current.map((b) => [b[0], b[1]] as [number, number]));
      }
    },
    [edges, options.length],
  );

  const tick = () => Haptics.selectionAsync().catch(() => undefined);
  const commit = (i: number) => {
    setHover(null);
    if (i >= 0 && options[i] && options[i].value !== value) onChange(options[i].value);
  };

  // Come il nativo: il dito appoggiato e trascinato sposta il cursore subito (niente attesa di 8 pt in orizzontale
  // se parti dalla capsula scelta); la scelta vale al rilascio. Uno scorrimento verticale lascia passare la lista.
  const pan = Gesture.Pan()
    .activeOffsetX([-4, 4])
    .failOffsetY([-12, 12])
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

  const shadowBox = measured?.[lit];
  return (
    <GestureDetector gesture={pan}>
      <View style={[s.row, align === 'left' && s.rowLeft]} accessibilityRole="tablist" testID={testID}>
        {measured ? (
          <>
            {measured.map(([a, b], i) => (
              <View key={i} pointerEvents="none" style={[s.under, { left: a, width: b - a }]} />
            ))}
            {shadowBox ? (
              <Animated.View
                pointerEvents="none"
                style={[s.under, s.shadow, { left: shadowBox[0], width: shadowBox[1] - shadowBox[0] }, shadowStyle]}
              />
            ) : null}
            <Animated.View pointerEvents="none" style={[s.under, s.thumb, thumbStyle]} />
          </>
        ) : null}
        {options.map((o, i) => (
          <View key={o.value} onLayout={(e) => onBox(i, e)}>
            <Capsule
              label={o.label}
              on={i === lit}
              filled={!measured}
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

const SLIDE = { duration: 220, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never };

function Capsule({
  label,
  on,
  filled,
  dot,
  onPress,
  testID,
}: {
  label: string;
  on: boolean;
  /** Prima della misura non c'è ancora il cursore: la capsula si disegna da sola, come prima. */
  filled: boolean;
  dot: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const tx = useAnimatedStyle(
    () => ({ color: withTiming(on ? '#FFFFFF' : V2.ink, { duration: 180, reduceMotion: ReduceMotion.Never }) }),
    [on],
  );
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
        <View style={[s.cap, filled && (on ? s.capOn : s.capOff), pressed && s.pressed]}>
          <Animated.Text style={[s.tx, tx]}>{label}</Animated.Text>
          {dot ? <NewDot style={s.dot} /> : null}
        </View>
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

const SHADOW = [{ offsetX: 0, offsetY: 2, blurRadius: 6, spreadDistance: 0, color: 'rgba(0,0,0,0.18)' }];

const s = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  rowLeft: { justifyContent: 'flex-start', paddingHorizontal: V2_GUTTER },
  cap: { height: 40, paddingHorizontal: 20, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  capOff: { backgroundColor: V2.fill },
  capOn: { backgroundColor: '#383838', boxShadow: SHADOW },
  under: { position: 'absolute', top: 0, left: 0, height: 40, borderRadius: 20, backgroundColor: V2.fill },
  thumb: { backgroundColor: '#383838' },
  shadow: { backgroundColor: '#383838', boxShadow: SHADOW },
  pressed: { opacity: 0.8 },
  tx: { fontFamily: V2_FONT.medium, fontSize: 15, lineHeight: 20, color: V2.ink },
  dot: { position: 'absolute', top: 4, right: 6 },
});

const d = StyleSheet.create({
  ring: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  dot: { width: 13, height: 13, borderRadius: 6.5, backgroundColor: V2.brand, borderWidth: 1.5, borderColor: V2.brandEdge },
});
