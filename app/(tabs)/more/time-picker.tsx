import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { timePickerStore } from '../../../src/stores/timePickerStore';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { Button, FormSheet, Segmented } from '../../../src/components/v2';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { V2_FONT } from '../../../src/theme/fonts';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = [0, 15, 30, 45];

const padTwo = (n: number) => String(n).padStart(2, '0');
const closestMinute = (m: number) =>
  MINUTES.reduce((prev, curr) => (Math.abs(curr - m) < Math.abs(prev - m) ? curr : prev));

/**
 * Scelta dell'orario — v2 (12/12/2026): titolo a sinistra, le 24 ore come i
 * giorni del calendario di Airbnb (scelta = cerchio nero pieno, niente ombra),
 * i minuti col selettore v2; «Conferma 09:30» compare quando l'orario cambia.
 */
export default function MoreTimePickerScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(timePickerStore.subscribe, timePickerStore.get);

  const [hour, setHour] = useState(() => data?.selectedTime.getHours() ?? 9);
  const [minute, setMinute] = useState(() => closestMinute(data?.selectedTime.getMinutes() ?? 0));

  useEffect(() => {
    return () => { timePickerStore.clear(); };
  }, []);

  if (!data) return <View style={s.empty} />;

  const changed = hour !== data.selectedTime.getHours() || minute !== data.selectedTime.getMinutes();
  const confirm = () => {
    const result = new Date(data.selectedTime);
    result.setHours(hour, minute, 0, 0);
    const onConfirm = data.onConfirm;
    router.back();
    setTimeout(() => onConfirm(result), 250);
  };

  return (
    <FormSheet
      testID="time-picker-sheet"
      cta={
        changed ? (
          <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}>
            <Button label={`Conferma ${padTwo(hour)}:${padTwo(minute)}`} onPress={confirm} testID="time-picker-confirm" />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">Orario</Text>
      <Text style={[s.label, s.first]}>Ore</Text>
      <View style={s.grid}>
        {HOURS.map((h) => {
          const selected = h === hour;
          return (
            <Pressable
              key={h}
              onPress={() => setHour(h)}
              style={s.cell}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`Ore ${padTwo(h)}`}
            >
              <View style={[s.hour, selected && s.hourOn]}>
                <Text style={[s.hourTx, selected && s.hourTxOn]}>{padTwo(h)}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <Text style={[s.label, s.labelGap]}>Minuti</Text>
      <Segmented
        options={MINUTES.map((m) => ({ value: String(m), label: padTwo(m) }))}
        value={String(minute)}
        onChange={(v) => setMinute(Number(v))}
        testID="time-picker-minutes"
      />
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  title: { ...V2_TYPE.title },
  label: { ...V2_TYPE.sectionTitle, marginBottom: ab(8) },
  first: { marginTop: ab(24) },
  labelGap: { marginTop: ab(24) },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 6}%`, height: 50, alignItems: 'center', justifyContent: 'center' },
  hour: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  hourOn: { backgroundColor: V2.ink },
  hourTx: { ...V2_TYPE.body, fontFamily: V2_FONT.semibold, fontSize: 15 },
  hourTxOn: { color: '#FFFFFF' },
});
