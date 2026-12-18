import React, { useCallback, useEffect, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { V2, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import { afterFirstFrame } from './Capsules';

/**
 * Scelte rapide in fila — come «Date esatte · ± 1 giorno · ± 2 giorni» sotto
 * il calendario di Airbnb (riferimento `set6-calendario/quando.jpg`): capsule
 * bordate alte 34, testo 16 regolare; la scelta ha il bordo nero spesso 2.
 * Sono comandi (una scelta), non etichette: la fila scorre di lato se non ci
 * sta. `value` null = nessuna accesa (periodo fatto a mano).
 *
 * Fluidità (Tiziano 18/12/2026, priorità assoluta): il bordo nero è uno strato sopra la capsula che entra ed
 * esce in opacità (150 ms) sul thread della UI, dal fotogramma del tocco; `onChange` arriva dopo il primo
 * fotogramma, non urgente. Nessuna misura cambia (niente salti).
 */
const RING_FADE = { duration: 150, reduceMotion: ReduceMotion.Never } as const;

export function ChoiceChips<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { value: T; label: string; testID?: string }[];
  value: T | null;
  onChange: (v: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const idx = value === null ? -1 : options.findIndex((o) => o.value === value);
  const sel = useSharedValue(idx);
  // Cambio arrivato da fuori (o conferma del tocco): stesso indice, niente da fare.
  useEffect(() => {
    sel.value = idx;
  }, [idx, sel]);
  const pick = useCallback(
    (i: number) => {
      const o = options[i];
      if (o) afterFirstFrame(() => onChange(o.value));
    },
    [onChange, options],
  );
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={style}
      contentContainerStyle={s.row}
      keyboardShouldPersistTaps="handled"
    >
      {options.map((o, i) => (
        <Chip key={o.value} i={i} label={o.label} sel={sel} on={i === idx} onPick={pick} testID={o.testID} />
      ))}
    </ScrollView>
  );
}

function Chip({
  i,
  label,
  sel,
  on,
  onPick,
  testID,
}: {
  i: number;
  label: string;
  sel: SharedValue<number>;
  on: boolean;
  onPick: (i: number) => void;
  testID?: string;
}) {
  const tap = useMemo(
    () =>
      Gesture.Tap().onEnd((_e, ok) => {
        if (!ok || sel.value === i) return;
        sel.value = i;
        runOnJS(onPick)(i);
      }),
    [i, sel, onPick],
  );
  const ring = useAnimatedStyle(() => ({ opacity: withTiming(sel.value === i ? 1 : 0, RING_FADE) }));
  return (
    <GestureDetector gesture={tap}>
      <View
        style={s.chip}
        accessible
        accessibilityRole="radio"
        accessibilityState={{ selected: on }}
        accessibilityLabel={label}
        onAccessibilityTap={() => {
          if (sel.value === i) return;
          sel.value = i;
          onPick(i);
        }}
        testID={testID}
        hitSlop={4}
        collapsable={false}
      >
        <Animated.View pointerEvents="none" style={[s.ring, ring]} />
        <Text style={s.label}>{label}</Text>
      </View>
    </GestureDetector>
  );
}

const s = StyleSheet.create({
  row: { gap: ab(12) },
  chip: {
    height: ab(34),
    paddingHorizontal: ab(16),
    borderRadius: ab(17),
    borderWidth: 1,
    borderColor: V2.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Il bordo della scelta: 2 nero, sopra il filo da 1 (stessa sagoma esterna), solo in opacità.
  ring: {
    position: 'absolute',
    top: -1,
    left: -1,
    right: -1,
    bottom: -1,
    borderRadius: ab(17),
    borderWidth: 2,
    borderColor: V2.ink,
  },
  label: { fontFamily: V2_FONT.regular, fontSize: 16, lineHeight: 20, color: V2.ink },
});
