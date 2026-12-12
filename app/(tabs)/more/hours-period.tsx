import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import {
  Button,
  CalendarWeekHeader,
  ChoiceChips,
  FormSheet,
  MonthsCalendar,
  useScrollToDay,
} from '../../../src/components/v2';
import { hoursPeriodStore } from '../../../src/stores/hoursPeriodStore';
import { V2_TYPE, ab } from '../../../src/theme/v2';

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m0: number, d: number) => `${y}-${pad(m0 + 1)}-${pad(d)}`;
const isoOfDate = (date: Date) => iso(date.getFullYear(), date.getMonth(), date.getDate());
/** Mesi indietro mostrati nel calendario (le ore si guardano al passato). */
const MONTHS_BACK = 12;
const addDays = (d: Date, n: number) => { const c = new Date(d); c.setDate(c.getDate() + n); return c; };

function computePresets() {
  const today = new Date();
  const dow = (today.getDay() + 6) % 7; // Monday = 0
  const monday = addDays(today, -dow);
  const sunday = addDays(monday, 6);
  const monthFirst = new Date(today.getFullYear(), today.getMonth(), 1);
  const monthLast = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  return {
    week: { from: isoOfDate(monday), to: isoOfDate(sunday) },
    month: { from: isoOfDate(monthFirst), to: isoOfDate(monthLast) },
    last30: { from: isoOfDate(addDays(today, -29)), to: isoOfDate(today) },
  };
}

/**
 * Periodo delle «Ore di guida» — v2. Calendario rifatto il 12/12/2026 sul
 * «Quando?» di Airbnb (Tiziano: il calendario a un mese con le frecce non gli
 * piaceva): in alto, fermi, il titolo, i periodi pronti come le capsule
 * «Date esatte · ± 1 giorno» di Airbnb e L M M G V S D; sotto scorrono i mesi
 * (gli ultimi 12 fino a questo), aperti sul periodo scelto. Primo tocco =
 * inizio, secondo = fine; i giorni futuri sono barrati. «Applica» compare
 * quando il periodo cambia.
 */
export default function HoursPeriodScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(hoursPeriodStore.subscribe, hoursPeriodStore.get);
  const cal = useScrollToDay();

  const presets = useMemo(computePresets, []);
  const todayISO = isoOfDate(new Date());
  const firstMonth = useMemo(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth() - MONTHS_BACK, 1);
  }, []);

  const [start, setStart] = useState<string | null>(data?.from ?? null);
  const [end, setEnd] = useState<string | null>(data?.to ?? null);

  if (!data) return <View style={s.empty} />;

  const onTapDay = (dISO: string) => {
    if (!start || (start && end)) {
      setStart(dISO);
      setEnd(null);
    } else if (dISO >= start) setEnd(dISO);
    else {
      setStart(dISO);
      setEnd(null);
    }
  };

  const activePreset = (() => {
    if (!start || !end) return null;
    for (const k of ['week', 'month', 'last30'] as const) {
      if (start === presets[k].from && end === presets[k].to) return k;
    }
    return null;
  })();

  const changed = !!start && (start !== data.from || (end ?? start) !== data.to);
  const handleApply = () => {
    if (!start) return;
    data.onApply(start, end ?? start);
    router.back();
  };

  return (
    <FormSheet
      testID="hours-period-sheet"
      scrollProps={cal.scrollProps}
      fixedTop={
        <View style={s.top}>
          <Text style={s.title} accessibilityRole="header">Periodo</Text>
          <ChoiceChips
            style={s.chips}
            value={activePreset}
            onChange={(k) => {
              setStart(presets[k].from);
              setEnd(presets[k].to);
            }}
            options={[
              { value: 'week', label: 'Settimana', testID: 'hours-period-week' },
              { value: 'month', label: 'Mese', testID: 'hours-period-month' },
              { value: 'last30', label: '30 giorni', testID: 'hours-period-last30' },
            ]}
          />
          <CalendarWeekHeader style={s.week} />
        </View>
      }
      cta={
        changed ? (
          <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}>
            <Button label="Applica" onPress={handleApply} testID="hours-period-apply" />
          </Animated.View>
        ) : undefined
      }
    >
      <View ref={cal.calRef} onLayout={cal.measure}>
        <MonthsCalendar
          from={firstMonth}
          count={MONTHS_BACK + 1}
          selection={{ kind: 'range', start, end }}
          onPress={onTapDay}
          isDisabled={(d) => d > todayISO}
          onMeasureSelected={cal.onMeasureSelected}
          testID="hours-period-calendar"
        />
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  top: { paddingBottom: ab(4) },
  title: { ...V2_TYPE.title },
  chips: { marginTop: ab(20), flexGrow: 0 },
  week: { marginTop: ab(24) },
});
