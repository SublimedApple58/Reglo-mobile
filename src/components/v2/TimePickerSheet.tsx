import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { timePickerStore } from '../../stores/timePickerStore';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import { SOFT } from '../../utils/motion';
import { Button } from './Button';
import { FormSheet } from './FormSheet';
import { Segmented } from './Segmented';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = [0, 15, 30, 45];
/** Quinta voce del segmentato: minuti esatti (orari spezzati, es. 14:50). */
const EXACT = 'altro';
const padTwo = (n: number) => String(n).padStart(2, '0');
const closestMinute = (m: number) => MINUTES.reduce((p, c) => (Math.abs(c - m) < Math.abs(p - m) ? c : p));
const FIELD_IN = FadeIn.duration(220).easing(SOFT).reduceMotion(ReduceMotion.Never);
const FIELD_OUT = FadeOut.duration(160).easing(SOFT).reduceMotion(ReduceMotion.Never);

/**
 * L'UNICO selettore dell'orario dell'app (13/12/2026: prima erano tre, in
 * home/more/role). Form sheet v2: titolo «Orario» centrato accanto alla X; le
 * 24 ore in griglia come i giorni del calendario di Airbnb (scelta = cerchio
 * `#222` pieno, cifra bianca); i minuti nel segmentato trascinabile; nel piede
 * fisso «Conferma 09:30», spento finché l'orario non cambia.
 *
 * `exactMinutes` (solo staff in Agenda: guide, esami, blocchi, gruppi,
 * malattia): quinta voce «Altro» con il campo «Minuti esatti» (Ricca, punto
 * 5). Disponibilità e impostazioni restano a quarti d'ora.
 */
export function TimePickerSheet({ exactMinutes = false }: { exactMinutes?: boolean }) {
  const router = useRouter();
  const data = useSyncExternalStore(timePickerStore.subscribe, timePickerStore.get);
  const startMin = data?.selectedTime.getMinutes() ?? 0;
  const [hour, setHour] = useState(() => data?.selectedTime.getHours() ?? 9);
  const [minute, setMinute] = useState(() => (exactMinutes ? startMin : closestMinute(startMin)));
  const [exact, setExact] = useState(() => exactMinutes && !MINUTES.includes(startMin));
  const [typed, setTyped] = useState(() => (exact ? padTwo(minute) : ''));

  useEffect(() => () => timePickerStore.clear(), []);

  if (!data) return <View style={s.empty} />;

  const changed = hour !== data.selectedTime.getHours() || minute !== data.selectedTime.getMinutes();
  const waiting = exact && !typed.length;
  const confirm = () => {
    const result = new Date(data.selectedTime);
    result.setHours(hour, minute, 0, 0);
    const onConfirm = data.onConfirm;
    router.back();
    setTimeout(() => onConfirm(result), 250);
  };

  return (
    <FormSheet
      title="Orario"
      testID="time-picker-sheet"
      cta={
        <Button
          label={waiting ? 'Scrivi i minuti' : `Conferma ${padTwo(hour)}:${padTwo(minute)}`}
          disabled={waiting || !changed}
          onPress={confirm}
          testID="time-picker-confirm"
        />
      }
    >
      <Text style={s.label}>Ore</Text>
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
        options={[
          ...MINUTES.map((m) => ({ value: String(m), label: padTwo(m) })),
          ...(exactMinutes ? [{ value: EXACT, label: exact && typed.length ? padTwo(minute) : 'Altro', testID: 'time-picker-exact' }] : []),
        ]}
        value={exact ? EXACT : String(minute)}
        onChange={(v) => {
          if (v === EXACT) {
            setExact(true);
            setTyped(MINUTES.includes(minute) ? '' : padTwo(minute));
            return;
          }
          setExact(false);
          setMinute(Number(v));
        }}
        testID="time-picker-minutes"
      />
      {exact ? (
        <Animated.View entering={FIELD_IN} exiting={FIELD_OUT} style={s.exactRow}>
          <Text style={s.exactLabel}>Minuti esatti</Text>
          <View style={s.exactField}>
            <TextInput
              value={typed}
              onChangeText={(t) => {
                const digits = t.replace(/\D/g, '').slice(0, 2);
                if (digits.length && Number(digits) > 59) return;
                setTyped(digits);
                if (digits.length) setMinute(Number(digits));
              }}
              keyboardType="number-pad"
              maxLength={2}
              autoFocus={!typed.length}
              placeholder="--"
              placeholderTextColor={V2.ink3}
              selectionColor={V2.ink}
              selectTextOnFocus
              style={s.exactInput}
              accessibilityLabel="Minuti esatti"
              testID="time-picker-exact-input"
            />
          </View>
        </Animated.View>
      ) : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  label: { ...V2_TYPE.sectionTitle, marginBottom: ab(8) },
  labelGap: { marginTop: ab(24) },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 6}%`, height: ab(52), alignItems: 'center', justifyContent: 'center' },
  hour: { width: ab(44), height: ab(44), borderRadius: ab(22), alignItems: 'center', justifyContent: 'center' },
  hourOn: { backgroundColor: V2.ink },
  hourTx: { ...V2_TYPE.body, fontVariant: ['tabular-nums'] },
  hourTxOn: { color: '#FFFFFF', fontFamily: V2_FONT.semibold },
  exactRow: { marginTop: ab(16), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  exactLabel: { ...V2_TYPE.body },
  exactField: {
    width: ab(88),
    height: ab(48),
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#B0B0B0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Niente lineHeight in un TextInput a una riga (su iOS taglia le code): altezza fissa e testo centrato.
  exactInput: { width: '100%', height: ab(48), textAlign: 'center', ...V2_TYPE.rowTitle, lineHeight: undefined, fontVariant: ['tabular-nums'] },
});
