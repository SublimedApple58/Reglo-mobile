import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import Animated from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { ListRow, ListSection } from '../v2';
import { StudentWeekGrid } from './StudentWeekGrid';
import { fadeIn } from '../../screens/firstAccess/FirstAccessStepScreen';
import { studentPreciseStore } from '../../stores/studentPreciseStore';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import type { StudentAvailabilityBand, StudentRangeRules, StudentRangesByDay } from '../../types/regloApi';
import {
  ImpactFeedbackStyle,
  NotificationFeedbackType,
  impactAsync,
  notificationAsync,
  selectionAsync,
} from '../../utils/haptics';
import { DEFAULT_RULES, WEEK, bandHours, everyBand, isEveryBand, type DayKey } from '../../utils/studentAvailability';
import {
  momentsCount,
  preciseList,
  removePrecise,
  setPrecise,
  toggleBandRow,
  toggleCell,
  toggleDay,
  type GridResult,
  type PreciseItem,
} from '../../utils/studentGrid';

const quiet = () => undefined;

/**
 * REG-819 — l'UNICO editor delle disponibilità dell'allievo, uguale in
 * registrazione, onboarding, Primo accesso e Profilo › Disponibilità:
 *
 * - «Sono libero sempre»: riempie tutto; spento torna alla scelta di prima;
 * - la settimana a riquadri (`StudentWeekGrid`): tocco su un riquadro, sul
 *   nome di un giorno (colonna) o su un momento (riga);
 * - una riga che conta («9 momenti scelti»);
 * - gli ORARI PRECISI già aggiunti, uno per riga (si toccano per cambiarli, la
 *   × li toglie), e sotto, sempre, «Aggiungi un orario preciso»: così si vede
 *   che se ne possono mettere quanti ne servono, anche due nello stesso giorno.
 *
 * Gli orari li tiene chi lo monta (`days`, `onChange`).
 *
 * v2 (piano 004 fase 2): righe `ListRow` col filo, interruttore `Toggle`,
 * «Orari precisi» come sezione col titolo. Chi lo monta dà il margine di 24.
 */
export const StudentAvailabilityPicker = memo(function StudentAvailabilityPicker({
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
  /** Rotta del foglio «Un orario preciso» nello stack corrente. */
  sheetHref: Href;
  testPrefix?: string;
}) {
  const router = useRouter();
  const latest = useRef(days);
  latest.current = days;
  // «Sono libero sempre» spento torna alle scelte di prima.
  const beforeAll = useRef<StudentRangesByDay | null>(null);
  const all = isEveryBand(days, bands);

  // Troppi orari distinti in un giorno: lo si dice al posto del contatore, per poco.
  const [limit, setLimit] = useState(false);
  const limitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (limitTimer.current && clearTimeout(limitTimer.current)), []);

  const apply = useCallback(
    (next: GridResult, strong?: boolean) => {
      if (!next) {
        notificationAsync(NotificationFeedbackType.Warning).catch(quiet);
        setLimit(true);
        if (limitTimer.current) clearTimeout(limitTimer.current);
        limitTimer.current = setTimeout(() => setLimit(false), 2600);
        return;
      }
      // Un colpetto a ogni riquadro, uno appena più deciso per riga e colonna.
      (strong ? impactAsync(ImpactFeedbackStyle.Light) : selectionAsync()).catch(quiet);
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
  const onDay = useCallback(
    (day: DayKey) => apply(toggleDay(latest.current, day, bands, rules), true),
    [apply, bands, rules],
  );
  const onBand = useCallback(
    (band: StudentAvailabilityBand) => apply(toggleBandRow(latest.current, band, rules), true),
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
  const count = momentsCount(days, bands);
  const allHours = bands.length
    ? `Tutti i giorni, dalle ${bands[0].startMinutes / 60} alle ${bands[bands.length - 1].endMinutes / 60}`
    : 'Tutti i giorni';

  return (
    <View>
      <ListSection flush first>
        <ListRow
          label="Sono libero sempre"
          subtitle={allHours}
          toggle={{
            value: all,
            onChange: (on) => {
              impactAsync(ImpactFeedbackStyle.Light).catch(quiet);
              setLimit(false);
              if (on) {
                beforeAll.current = latest.current;
                onChange(everyBand(bands));
              } else {
                onChange(beforeAll.current ?? {});
                beforeAll.current = null;
              }
            },
          }}
          testID={`${testPrefix}-always`}
        />
      </ListSection>

      <View style={s.grid}>
        <StudentWeekGrid
          days={days}
          bands={bands}
          rules={rules}
          onCell={onCell}
          onDay={onDay}
          onBand={onBand}
          testPrefix={testPrefix}
        />
      </View>

      <Text style={s.count} testID={`${testPrefix}-count`}>
        {limit ? (
          `Al massimo ${rules.maxPerDay} orari diversi nello stesso giorno.`
        ) : all ? (
          allHours
        ) : count ? (
          <>
            <Text style={s.countStrong}>
              {count} {count === 1 ? 'momento scelto' : 'momenti scelti'}
            </Text>
            {' · tocca ancora per togliere'}
          </>
        ) : (
          'Tocca un riquadro, un giorno o un momento.'
        )}
      </Text>

      <ListSection flush title="Orari precisi" style={s.precise}>
        {precise.map((item) => {
          const name = WEEK.find((d) => d.key === item.day)!.full;
          const hours = bandHours(item.range);
          return (
            <ListRow
              key={`${item.day}-${item.range.startMinutes}-${item.range.endMinutes}`}
              label={name}
              subtitle={hours}
              onPress={() => openSheet(item)}
              trailing={
                <Animated.View entering={fadeIn}>
                  <Pressable
                    onPress={() => {
                      selectionAsync().catch(quiet);
                      onChange(removePrecise(latest.current, item, rules));
                    }}
                    hitSlop={12}
                    style={({ pressed }) => [s.remove, pressed && s.removePressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`Togli ${name} ${hours}`}
                    testID={`${testPrefix}-precise-remove-${item.day}-${item.range.startMinutes}`}
                  >
                    <Ionicons name="close" size={20} color={V2.ink} />
                  </Pressable>
                </Animated.View>
              }
              testID={`${testPrefix}-precise-${item.day}-${item.range.startMinutes}`}
            />
          );
        })}
        <ListRow
          key="add"
          label="Aggiungi un orario preciso"
          subtitle={
            precise.length
              ? 'Un altro giorno, o un’altra ora dello stesso'
              : 'Per esempio giovedì dalle 15 alle 17'
          }
          onPress={() => openSheet(null)}
          trailing={<Ionicons name="add" size={24} color={V2.ink} />}
          testID={`${testPrefix}-precise-add`}
        />
      </ListSection>
    </View>
  );
});

const s = StyleSheet.create({
  grid: { marginTop: ab(16) },
  count: { ...V2_TYPE.meta, textAlign: 'center', marginTop: ab(14), minHeight: 18 },
  countStrong: { color: V2.ink },
  precise: { marginTop: ab(32) },
  remove: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginRight: -6 },
  removePressed: { backgroundColor: V2.fill },
});
