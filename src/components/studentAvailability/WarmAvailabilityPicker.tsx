import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import Animated from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { ClayToggle } from '../clay';
import { RowChevron } from '../../fascicolo/steps/StepParts';
import { fadeIn, fadeOut } from '../../screens/firstAccess/FirstAccessStepScreen';
import { studentPreciseStore } from '../../stores/studentPreciseStore';
import { CLAY, CLAY_CTA, CLAY_SHADOW } from '../../theme/clay';
import type { StudentAvailabilityBand, StudentRangeRules, StudentRangesByDay } from '../../types/regloApi';
import { ImpactFeedbackStyle, NotificationFeedbackType, impactAsync, notificationAsync, selectionAsync } from '../../utils/haptics';
import { DEFAULT_RULES, WEEK, bandHours, everyBand, isEveryBand, type DayKey } from '../../utils/studentAvailability';
import { cellFull, preciseList, removePrecise, setPrecise, toggleCell, type GridResult, type PreciseItem } from '../../utils/studentGrid';

const quiet = () => undefined;
const hours = (b: StudentAvailabilityBand) => `${b.startMinutes / 60} – ${b.endMinutes / 60}`;

/**
 * Piano 008, tavola 4 — le disponibilità nel percorso «caldo» (autoscuole col
 * modulo Gestionale). Stessa logica di `StudentAvailabilityPicker` (stessi
 * orari, stesse regole, stesso foglio «Un orario preciso»), disegno della
 * tavola: «Sempre» con l'interruttore; una card con le tre fasce, ognuna con i
 * sette giorni come lettere tonde (nere = scelte); «Un orario preciso» sotto,
 * con quelli già aggiunti sopra di lui.
 */
export const WarmAvailabilityPicker = memo(function WarmAvailabilityPicker({
  days,
  bands,
  rules = DEFAULT_RULES,
  onChange,
  sheetHref,
  testPrefix = 'availability',
}: {
  days: StudentRangesByDay;
  bands: StudentAvailabilityBand[];
  rules?: StudentRangeRules;
  onChange: (days: StudentRangesByDay) => void;
  sheetHref: Href;
  testPrefix?: string;
}) {
  const router = useRouter();
  const latest = useRef(days);
  latest.current = days;
  const beforeAll = useRef<StudentRangesByDay | null>(null);
  const all = isEveryBand(days, bands);

  const [limit, setLimit] = useState(false);
  const limitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (limitTimer.current && clearTimeout(limitTimer.current)), []);

  const apply = useCallback(
    (next: GridResult) => {
      if (!next) {
        notificationAsync(NotificationFeedbackType.Warning).catch(quiet);
        setLimit(true);
        if (limitTimer.current) clearTimeout(limitTimer.current);
        limitTimer.current = setTimeout(() => setLimit(false), 2600);
        return;
      }
      selectionAsync().catch(quiet);
      setLimit(false);
      beforeAll.current = null;
      onChange(next);
    },
    [onChange],
  );

  const onCell = useCallback(
    (day: DayKey, band: StudentAvailabilityBand) => apply(toggleCell(latest.current, day, band, rules)),
    [apply, rules],
  );

  const openSheet = useCallback(
    (editing: PreciseItem | null) => {
      studentPreciseStore.set({
        rules,
        days: latest.current,
        editing,
        onDone: (day, range) => {
          const out = setPrecise(latest.current, day, range, rules, editing);
          if (!out.ok) return;
          beforeAll.current = null;
          onChange(out.days);
        },
        onRemove: () => {
          if (editing) onChange(removePrecise(latest.current, editing, rules));
        },
      });
      router.push(sheetHref);
    },
    [onChange, router, rules, sheetHref],
  );

  const precise = useMemo(() => preciseList(days, bands), [days, bands]);

  return (
    <View>
      <View style={[s.card, CLAY_SHADOW.raise]}>
        <View style={s.always}>
          <Text style={s.label}>Sempre</Text>
          <ClayToggle
            value={all}
            onValueChange={(on) => {
              impactAsync(ImpactFeedbackStyle.Light).catch(quiet);
              setLimit(false);
              if (on) {
                beforeAll.current = latest.current;
                onChange(everyBand(bands));
              } else {
                onChange(beforeAll.current ?? {});
                beforeAll.current = null;
              }
            }}
            accessibilityLabel="Sempre"
            testID={`${testPrefix}-always`}
          />
        </View>
      </View>

      <View style={[s.card, s.bands, CLAY_SHADOW.raise]}>
        {bands.map((band, k) => (
          <View key={band.key} style={s.band}>
            {k > 0 ? <View style={s.lineFull} /> : null}
            <View style={s.bandHead}>
              <Text style={s.label}>{band.label}</Text>
              <Text style={s.hours}>{hours(band)}</Text>
            </View>
            <View style={s.week}>
              {WEEK.map((d) => {
                const on = cellFull(days[d.key] ?? [], band);
                return (
                  <Pressable
                    key={d.key}
                    onPress={() => onCell(d.key, band)}
                    hitSlop={3}
                    style={[s.day, on ? [s.dayOn, CLAY_CTA.primary] : CLAY_SHADOW.sink]}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`${d.full} ${band.label.toLowerCase()}`}
                    testID={`${testPrefix}-cell-${d.key}-${band.key}`}
                  >
                    <Text style={[s.dayText, on && s.dayTextOn]}>{d.full[0]}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </View>

      {limit ? (
        <Animated.Text entering={fadeIn} exiting={fadeOut} style={s.limit}>
          {`Al massimo ${rules.maxPerDay} orari diversi nello stesso giorno.`}
        </Animated.Text>
      ) : null}

      <View style={[s.card, s.precise, CLAY_SHADOW.raise]}>
        {precise.map((item, i) => {
          const name = WEEK.find((d) => d.key === item.day)!.full;
          const time = bandHours(item.range);
          return (
            <Pressable
              key={`${item.day}-${item.range.startMinutes}-${item.range.endMinutes}`}
              onPress={() => openSheet(item)}
              style={({ pressed }) => [s.row, pressed && s.pressed]}
              testID={`${testPrefix}-precise-${item.day}-${item.range.startMinutes}`}
            >
              <Text style={s.label}>{name}</Text>
              <Text style={[s.hours, s.rowHours]}>{time}</Text>
              <Pressable
                onPress={() => {
                  selectionAsync().catch(quiet);
                  onChange(removePrecise(latest.current, item, rules));
                }}
                hitSlop={12}
                style={({ pressed }) => [s.remove, pressed && s.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`Togli ${name} ${time}`}
                testID={`${testPrefix}-precise-remove-${item.day}-${item.range.startMinutes}`}
              >
                <Ionicons name="close" size={18} color={CLAY.ink3} />
              </Pressable>
              {i > 0 ? <View style={s.line} /> : null}
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => openSheet(null)}
          style={({ pressed }) => [s.row, s.rowAdd, pressed && s.pressed]}
          accessibilityRole="button"
          testID={`${testPrefix}-precise-add`}
        >
          {precise.length ? <View style={s.line} /> : null}
          <Text style={[s.label, s.flex]}>{precise.length ? 'Un altro orario preciso' : 'Un orario preciso'}</Text>
          <RowChevron />
        </Pressable>
      </View>
    </View>
  );
});

// Valori della tavola 4 (`vivo.py`): card 26, righe 58/54, fasce 12/20, giorni 40 tondi, 600/16.
const s = StyleSheet.create({
  card: { borderRadius: 26, backgroundColor: '#FFFFFF' },
  bands: { marginTop: 12, paddingVertical: 4 },
  precise: { marginTop: 12 },
  always: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12 },
  label: { fontSize: 17, lineHeight: 22, color: CLAY.ink },
  hours: { fontSize: 17, lineHeight: 22, color: CLAY.ink3 },
  band: { paddingVertical: 12, paddingHorizontal: 20 },
  bandHead: { flexDirection: 'row', justifyContent: 'space-between' },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  dayOn: { backgroundColor: '#111111' },
  dayText: { fontSize: 16, fontWeight: '600', color: '#3A3A3C' },
  dayTextOn: { color: '#FFFFFF' },
  line: { position: 'absolute', top: 0, left: 20, right: 20, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(17,17,17,0.1)' },
  lineFull: { position: 'absolute', top: 0, left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(17,17,17,0.1)' },
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  rowAdd: { borderRadius: 26 },
  rowHours: { flex: 1, marginLeft: 10 },
  flex: { flex: 1 },
  pressed: { backgroundColor: 'rgba(17,17,17,0.04)' },
  remove: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  limit: { fontSize: 14, lineHeight: 20, color: CLAY.ink3, textAlign: 'center', marginTop: 12 },
});
