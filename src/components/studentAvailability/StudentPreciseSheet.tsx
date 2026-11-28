import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated from 'react-native-reanimated';
import { FormSheet } from '../SheetScaffold';
import { ClayButton, ClaySurface } from '../clay';
import { TimeWheel } from './TimeWheel';
import { fadeIn, fadeOut } from '../../screens/firstAccess/FirstAccessStepScreen';
import { studentPreciseStore } from '../../stores/studentPreciseStore';
import { CLAY } from '../../theme/clay';
import type { StudentTimeRange } from '../../types/regloApi';
import { selectionAsync } from '../../utils/haptics';
import { WEEK, moveRange, wheelValues, type DayKey } from '../../utils/studentAvailability';
import { setPrecise } from '../../utils/studentGrid';

const SEED: StudentTimeRange = { startMinutes: 15 * 60, endMinutes: 17 * 60 };

/**
 * REG-819 — «Un orario preciso»: il giorno (sette lettere), poi «Dalle» e
 * «Alle» con le rotelle. Si apre dalla riga «Aggiungi un orario preciso» sotto
 * la settimana a riquadri, o da un orario già in lista per cambiarlo o
 * toglierlo. Se ne possono aggiungere quanti ne servono, uno alla volta: anche
 * due nello stesso giorno.
 *
 * Form sheet nativo ad altezza adattiva, X in alto, niente maniglia; rotta
 * `student-day` con `FORM_SHEET` negli stack che lo aprono (registrazione e
 * Primo accesso, onboarding, Profilo).
 */
export function StudentPreciseSheet() {
  const router = useRouter();
  const data = useSyncExternalStore(studentPreciseStore.subscribe, studentPreciseStore.get);
  const editing = data?.editing ?? null;
  const [day, setDay] = useState<DayKey>(
    () => editing?.day ?? WEEK.find((d) => !(data?.days[d.key]?.length ?? 0))?.key ?? WEEK[0].key,
  );
  const [range, setRange] = useState<StudentTimeRange>(() =>
    data ? moveRange(editing?.range ?? SEED, 'start', (editing?.range ?? SEED).startMinutes, data.rules) : SEED,
  );
  const values = useMemo(() => (data ? wheelValues(data.rules) : []), [data]);
  if (!data) return <View style={s.empty} />;

  const untouched =
    !!editing &&
    editing.day === day &&
    editing.range.startMinutes === range.startMinutes &&
    editing.range.endMinutes === range.endMinutes;
  const outcome = setPrecise(data.days, day, range, data.rules, editing);
  const dayName = WEEK.find((d) => d.key === day)!.full;
  const note = untouched || outcome.ok
    ? null
    : outcome.reason === 'limit'
      ? `${dayName} ha già ${data.rules.maxPerDay} orari diversi: togline uno per aggiungerne un altro.`
      : `${dayName}, in questo orario, risulti già libero.`;

  return (
    <FormSheet
      title={editing ? 'Cambia orario' : 'Un orario preciso'}
      subtitle="Scegli il giorno, poi da che ora a che ora."
      testID="student-precise-sheet"
      cta={
        <View style={s.ctas}>
          <ClayButton
            title={editing ? 'Fatto' : 'Aggiungi'}
            disabled={!untouched && !outcome.ok}
            onPress={() => {
              if (!untouched) data.onDone(day, range);
              router.back();
            }}
            testID="student-precise-done"
          />
          {editing ? (
            <ClayButton
              title="Togli questo orario"
              variant="secondary"
              onPress={() => {
                data.onRemove();
                router.back();
              }}
              testID="student-precise-remove"
            />
          ) : null}
        </View>
      }
    >
      <View style={s.days}>
        {WEEK.map((d) => {
          const on = d.key === day;
          return (
            <Pressable
              key={d.key}
              onPress={() => {
                if (on) return;
                selectionAsync().catch(() => undefined);
                setDay(d.key);
              }}
              style={[s.day, on && s.dayOn]}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={d.full}
              accessibilityState={{ selected: on }}
              testID={`student-precise-day-${d.key}`}
            >
              <Text style={[s.dayText, on && s.dayTextOn]}>{d.full.charAt(0)}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={s.dayName}>{dayName}</Text>
      <ClaySurface style={s.card} padded={false}>
        <View style={s.wheels}>
          <TimeWheel
            label="Dalle"
            values={values}
            value={range.startMinutes}
            onChange={(v) => setRange((r) => moveRange(r, 'start', v, data.rules))}
            testID="student-precise-from"
          />
          <TimeWheel
            label="Alle"
            values={values}
            value={range.endMinutes}
            onChange={(v) => setRange((r) => moveRange(r, 'end', v, data.rules))}
            testID="student-precise-to"
          />
        </View>
      </ClaySurface>
      {note ? (
        <Animated.Text entering={fadeIn} exiting={fadeOut} style={s.note} testID="student-precise-note">
          {note}
        </Animated.Text>
      ) : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { flex: 1, backgroundColor: '#FFFFFF' },
  ctas: { gap: 10 },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F3F3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayOn: { backgroundColor: CLAY.ink },
  dayText: { fontSize: 14, fontWeight: '600', color: CLAY.ink3 },
  dayTextOn: { color: '#FFFFFF' },
  dayName: { fontSize: 15, fontWeight: '600', color: CLAY.ink, textAlign: 'center', marginTop: 12, letterSpacing: -0.2 },
  card: { marginTop: 12, borderRadius: 28, paddingVertical: 14, paddingHorizontal: 14 },
  wheels: { flexDirection: 'row', gap: 10 },
  note: { fontSize: 13.5, lineHeight: 19, color: CLAY.ink3, marginTop: 12, paddingHorizontal: 4, textAlign: 'center' },
});
