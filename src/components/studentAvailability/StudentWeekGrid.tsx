import React, { memo, useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { flowTiming } from '../../flow/motion';
import { fadeIn, fadeOut } from '../../screens/firstAccess/FirstAccessStepScreen';
import { V2 } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import type { StudentAvailabilityBand, StudentRangeRules, StudentRangesByDay } from '../../types/regloApi';
import { DEFAULT_RULES, WEEK, hoursText, type DayKey } from '../../utils/studentAvailability';
import { cellParts } from '../../utils/studentGrid';

/** Riquadro sotto il dito, poi il nero che entra: veloci, senza rimbalzo. */
const PRESS_MS = 120;
const FILL_MS = 220;

const bandHours = (b: StudentAvailabilityBand) => `${b.startMinutes / 60} – ${b.endMinutes / 60}`;
const wholeHours = (m: number) => m % 60 === 0;

/**
 * REG-819 — la settimana a riquadri: sette giorni × tre momenti (mattina,
 * pomeriggio, sera). È l'UNICO disegno delle disponibilità dell'allievo:
 * editor (registrazione, onboarding, Primo accesso, Profilo) e, in `compact`,
 * riepiloghi e foglio dello staff.
 *
 * - riquadro pieno = fascia intera; un orario preciso è un blocco più corto,
 *   in proporzione, con l'orario scritto dentro quando ci sta («15–17»);
 * - con `onCell` / `onDay` / `onBand` si tocca: riquadro, colonna, riga.
 *
 * Gli orari li tiene chi la monta; i conti stanno in `utils/studentGrid`.
 */
export const StudentWeekGrid = memo(function StudentWeekGrid({
  days,
  bands,
  rules = DEFAULT_RULES,
  compact,
  onCell,
  onDay,
  onBand,
  testPrefix = 'week-grid',
}: {
  days: StudentRangesByDay;
  bands: StudentAvailabilityBand[];
  rules?: StudentRangeRules;
  /** Più piccola e senza orari: riepiloghi e sola lettura. */
  compact?: boolean;
  onCell?: (day: DayKey, band: StudentAvailabilityBand) => void;
  onDay?: (day: DayKey) => void;
  onBand?: (band: StudentAvailabilityBand) => void;
  testPrefix?: string;
}) {
  return (
    <View style={compact ? s.gridCompact : s.grid}>
      <View style={[s.row, compact && s.rowCompact]}>
        <View style={compact ? s.labelColCompact : s.labelCol} />
        {WEEK.map((d) => (
          <Pressable
            key={d.key}
            onPress={onDay ? () => onDay(d.key) : undefined}
            disabled={!onDay}
            hitSlop={{ top: 8, bottom: 4 }}
            style={({ pressed }) => [s.dayHead, pressed && s.headPressed]}
            accessibilityRole={onDay ? 'button' : undefined}
            accessibilityLabel={onDay ? `${d.full}, tutto il giorno` : d.full}
            testID={`${testPrefix}-day-${d.key}`}
          >
            <Text style={compact ? s.dayTextCompact : s.dayText}>{d.short}</Text>
          </Pressable>
        ))}
      </View>
      {bands.map((band, index) => (
        <View key={band.key} style={[s.row, compact && s.rowCompact]}>
          <Pressable
            onPress={onBand ? () => onBand(band) : undefined}
            disabled={!onBand}
            style={({ pressed }) => [compact ? s.labelColCompact : s.labelCol, s.bandHead, pressed && s.headPressed]}
            accessibilityRole={onBand ? 'button' : undefined}
            accessibilityLabel={onBand ? `${band.label}, tutta la settimana` : band.label}
            testID={`${testPrefix}-band-${band.key}`}
          >
            <Text style={compact ? s.bandTextCompact : s.bandText} numberOfLines={1}>
              {band.label}
            </Text>
            {compact ? null : <Text style={s.bandHours}>{bandHours(band)}</Text>}
          </Pressable>
          {WEEK.map((d) => (
            <Cell
              key={d.key}
              day={d.key}
              dayName={d.full}
              band={band}
              bands={bands}
              index={index}
              rules={rules}
              ranges={days[d.key]}
              compact={compact}
              onPress={onCell}
              testID={`${testPrefix}-cell-${d.key}-${band.key}`}
            />
          ))}
        </View>
      ))}
    </View>
  );
});

const Cell = memo(function Cell({
  day,
  dayName,
  band,
  bands,
  index,
  rules,
  ranges,
  compact,
  onPress,
  testID,
}: {
  day: DayKey;
  dayName: string;
  band: StudentAvailabilityBand;
  bands: StudentAvailabilityBand[];
  index: number;
  rules: StudentRangeRules;
  ranges: StudentRangesByDay[DayKey];
  compact?: boolean;
  onPress?: (day: DayKey, band: StudentAvailabilityBand) => void;
  testID: string;
}) {
  const { full, parts } = useMemo(() => cellParts(ranges, bands, index, rules), [ranges, bands, index, rules]);
  const fill = useSharedValue(full ? 1 : 0);
  const press = useSharedValue(1);
  useEffect(() => {
    fill.value = withTiming(full ? 1 : 0, flowTiming(FILL_MS));
  }, [full, fill]);

  const cellStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));
  const fillStyle = useAnimatedStyle(() => ({
    opacity: fill.value,
    transform: [{ scale: 0.86 + 0.14 * fill.value }],
  }));

  const radius = compact ? 9 : 14;
  // L'orario si scrive nel blocco solo se è l'unico del riquadro e sta in una riga («15–17»).
  const only = parts.length === 1 ? parts[0] : null;
  const labelled =
    !compact && only && only.whole && wholeHours(only.range.startMinutes) && wholeHours(only.range.endMinutes);

  const body = (
    <Animated.View style={[compact ? s.cellCompact : s.cell, { borderRadius: radius }, cellStyle]}>
      <Animated.View style={[s.fill, { borderRadius: radius }, fillStyle]} />
      {parts.map((p) => {
        // Un blocco solo non scende sotto un terzo del riquadro, così resta leggibile.
        const height = only ? Math.max(p.height, 0.36) : Math.max(p.height, 0.14);
        const top = Math.min(p.top, 1 - height);
        return (
          <Animated.View
            key={`${p.range.startMinutes}-${p.range.endMinutes}`}
            entering={fadeIn}
            exiting={fadeOut}
            style={[s.part, { top: `${top * 100}%`, height: `${height * 100}%`, borderRadius: compact ? 5 : 9 }]}
          >
            {labelled ? (
              <Text style={s.partText} numberOfLines={1} allowFontScaling={false}>
                {hoursText([p.range])}
              </Text>
            ) : null}
          </Animated.View>
        );
      })}
    </Animated.View>
  );

  if (!onPress) return <View style={s.cellWrap}>{body}</View>;
  return (
    <Pressable
      style={s.cellWrap}
      onPressIn={() => {
        press.value = withTiming(0.94, flowTiming(PRESS_MS));
      }}
      onPressOut={() => {
        press.value = withTiming(1, flowTiming(PRESS_MS));
      }}
      onPress={() => onPress(day, band)}
      accessibilityRole="button"
      accessibilityLabel={`${dayName} ${band.label.toLowerCase()}`}
      accessibilityState={{ selected: full }}
      testID={testID}
    >
      {body}
    </Pressable>
  );
});

const s = StyleSheet.create({
  grid: { gap: 6 },
  gridCompact: { gap: 5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowCompact: { gap: 5 },
  labelCol: { width: 78 },
  labelColCompact: { width: 74 },
  dayHead: { flex: 1, alignItems: 'center', paddingTop: 4, paddingBottom: 3, borderRadius: 10 },
  headPressed: { backgroundColor: 'rgba(34,34,34,0.06)' },
  dayText: { fontSize: 13, fontFamily: V2_FONT.semibold, color: V2.ink },
  dayTextCompact: { fontSize: 12, fontFamily: V2_FONT.medium, color: V2.ink },
  bandHead: { paddingVertical: 6, paddingLeft: 2, borderRadius: 10 },
  bandText: { fontSize: 14, fontFamily: V2_FONT.semibold, color: V2.ink, letterSpacing: -0.2 },
  bandTextCompact: { fontSize: 13, fontFamily: V2_FONT.medium, color: V2.ink2 },
  bandHours: { fontSize: 11.5, fontFamily: V2_FONT.regular, color: V2.ink3, marginTop: 1 },
  cellWrap: { flex: 1 },
  cell: { height: 52, backgroundColor: V2.fill, overflow: 'hidden' },
  cellCompact: { height: 30, backgroundColor: V2.fill, overflow: 'hidden' },
  fill: { ...StyleSheet.absoluteFillObject, backgroundColor: V2.ink },
  part: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: V2.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  partText: { fontSize: 9.5, fontFamily: V2_FONT.semibold, color: '#FFFFFF', letterSpacing: -0.2 },
});
