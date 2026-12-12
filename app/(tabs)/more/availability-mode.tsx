import React, { useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { Button, FormSheet, Radio } from '../../../src/components/v2';
import { instructorSettingsStore, type InstrAvailabilityMode } from '../../../src/stores/instructorSettingsStore';
import { V2_TYPE, ab } from '../../../src/theme/v2';

const OPTIONS: { value: InstrAvailabilityMode; label: string; desc: string }[] = [
  { value: 'default', label: 'Predefinita', desc: 'La tua disponibilità abituale, valida ogni settimana.' },
  { value: 'publication', label: 'Pubblicazione', desc: 'Compili e pubblichi la disponibilità settimana per settimana.' },
];

/**
 * Modalità della disponibilità — v2 (12/12/2026): titolo a sinistra, due
 * righe col cerchio di scelta di Airbnb a destra, «Salva» alla prima modifica.
 */
export default function AvailabilityModeScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(instructorSettingsStore.subscribe, instructorSettingsStore.get);
  const initial = data?.availabilityMode ?? 'default';
  const [selected, setSelected] = useState<InstrAvailabilityMode>(initial);

  if (!data) return <View style={s.empty} />;
  const changed = selected !== initial;

  return (
    <FormSheet
      testID="availability-mode-sheet"
      dirty={changed}
      cta={
        changed ? (
          <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}>
            <Button
              label="Salva"
              onPress={() => {
                data.onPickAvailabilityMode(selected);
                router.back();
              }}
              testID="availability-mode-save"
            />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">Disponibilità</Text>
      <Text style={s.lead}>Come gestisci gli orari in cui sei prenotabile.</Text>
      <View style={s.list}>
        {OPTIONS.map((opt) => {
          const on = selected === opt.value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => setSelected(opt.value)}
              style={({ pressed }) => [s.row, pressed && s.pressed]}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              testID={`availability-mode-${opt.value}`}
            >
              <View style={s.texts}>
                <Text style={s.label}>{opt.label}</Text>
                <Text style={s.desc}>{opt.desc}</Text>
              </View>
              <Radio on={on} />
            </Pressable>
          );
        })}
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.callout, marginTop: ab(8) },
  list: { marginTop: ab(16) },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(16) },
  pressed: { opacity: 0.55 },
  texts: { flex: 1, minWidth: 0 },
  label: { ...V2_TYPE.rowTitle },
  desc: { ...V2_TYPE.rowDetail, marginTop: 4 },
});
