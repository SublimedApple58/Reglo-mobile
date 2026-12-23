import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { V2, ab } from '../theme/v2';
import { V2_FONT } from '../theme/fonts';

const DAYS = [1, 2, 3, 4, 5, 6, 0];
const LETTER: Record<number, string> = { 1: 'L', 2: 'M', 3: 'M', 4: 'G', 5: 'V', 6: 'S', 0: 'D' };
const NAME: Record<number, string> = { 1: 'lunedì', 2: 'martedì', 3: 'mercoledì', 4: 'giovedì', 5: 'venerdì', 6: 'sabato', 0: 'domenica' };

function Day({ day, on, onPress }: { day: number; on: boolean; onPress: () => void }) {
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(on ? 1 : 0, { duration: 180, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
  }, [on, p]);
  const fill = useAnimatedStyle(() => ({ opacity: p.value }));
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      style={s.cell}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={NAME[day]}
      hitSlop={4}
    >
      <View style={s.dot}>
        <Animated.View style={[StyleSheet.absoluteFill, s.fill, fill]} />
        <Text style={[s.letter, on && s.letterOn]}>{LETTER[day]}</Text>
      </View>
    </Pressable>
  );
}

/** Giorni della settimana a scelta multipla: sette tondi di pari larghezza, scelto = nero pieno. */
export function WeekdayPicker({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  return (
    <View style={s.row}>
      {DAYS.map((d) => (
        <Day key={d} day={d} on={value.includes(d)} onPress={() => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d])} />
      ))}
    </View>
  );
}

const SIZE = ab(40);
const s = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  cell: { flex: 1, alignItems: 'center', minHeight: 44, justifyContent: 'center' },
  dot: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 1, borderColor: V2.lineStrong, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  fill: { backgroundColor: V2.ink, borderRadius: SIZE / 2 },
  letter: { fontFamily: V2_FONT.regular, fontSize: 15, color: V2.ink },
  letterOn: { color: '#FFFFFF' },
});

const SHORT: Record<number, string> = { 1: 'lun', 2: 'mar', 3: 'mer', 4: 'gio', 5: 'ven', 6: 'sab', 0: 'dom' };

/** «lun–ven», «sab, dom», «tutti i giorni». */
export function daysText(days: number[]) {
  const order = DAYS.filter((d) => days.includes(d));
  if (order.length === 7) return 'tutti i giorni';
  if (!order.length) return 'nessun giorno';
  const idx = order.map((d) => DAYS.indexOf(d));
  const contiguous = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
  if (contiguous && order.length >= 3) return `${SHORT[order[0]]}–${SHORT[order[order.length - 1]]}`;
  return order.map((d) => SHORT[d]).join(', ');
}
