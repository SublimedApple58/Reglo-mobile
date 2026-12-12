import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useRouter } from 'expo-router';

import { Button, CalendarWeekHeader, FormSheet, MonthsCalendar, useScrollToDay } from '../../../src/components/v2';
import { dateRangeStore } from '../../../src/stores/dateRangeStore';
import { V2_TYPE, ab } from '../../../src/theme/v2';

const MONTHS_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const fmtShort = (isoStr: string) => {
  const [, m, d] = isoStr.split('-').map(Number);
  return `${d} ${MONTHS_SHORT[m - 1]}`;
};
const daysBetween = (a: string, b: string) =>
  Math.round((new Date(b + 'T00:00:00').getTime() - new Date(a + 'T00:00:00').getTime()) / 86400000) + 1;
const monthOf = (isoStr: string) => {
  const [y, m] = isoStr.split('-').map(Number);
  return new Date(y, m - 1, 1);
};

/**
 * Scelta di un periodo — v2 (12/12/2026), il «Quando?» di Airbnb: titolo e
 * L M M G V S D fermi, i mesi scorrono sotto (da `minISO` a `maxISO`, se no
 * da questo mese per un anno). Primo tocco = inizio, secondo = fine; estremi =
 * cerchio nero, in mezzo la fascia grigio chiarissimo. Sotto il titolo, in
 * grigio, il periodo scelto (solo quando c'è). «Applica» compare quando il
 * periodo cambia.
 */
export default function SelectDateRangeScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(dateRangeStore.subscribe, dateRangeStore.get);
  const cal = useScrollToDay();

  const [start, setStart] = useState<string | null>(data?.from ?? null);
  const [end, setEnd] = useState<string | null>(data?.to ?? null);

  const { from, count } = useMemo(() => {
    const now = new Date();
    const first = data?.minISO ? monthOf(data.minISO) : new Date(now.getFullYear(), now.getMonth(), 1);
    const last = data?.maxISO ? monthOf(data.maxISO) : new Date(first.getFullYear(), first.getMonth() + 11, 1);
    const n = (last.getFullYear() - first.getFullYear()) * 12 + last.getMonth() - first.getMonth() + 1;
    return { from: first, count: Math.max(1, Math.min(n, 24)) };
  }, [data?.minISO, data?.maxISO]);

  if (!data) return <View style={s.empty} />;
  const { minISO, maxISO } = data;
  const isDisabled = (d: string) => (!!minISO && d < minISO) || (!!maxISO && d > maxISO);

  const onTapDay = (d: string) => {
    if (!start || (start && end)) {
      setStart(d);
      setEnd(null);
    } else if (d >= start) setEnd(d);
    else {
      setStart(d);
      setEnd(null);
    }
  };

  const changed = !!start && (start !== data.from || (end ?? start) !== data.to);
  const handleApply = () => {
    if (!start) return;
    data.onApply(start, end ?? start);
    router.back();
  };

  const summary = start
    ? end && end !== start
      ? `${fmtShort(start)} – ${fmtShort(end)} · ${daysBetween(start, end)} giorni`
      : `${fmtShort(start)} · 1 giorno`
    : null;

  return (
    <FormSheet
      testID="select-date-range-sheet"
      scrollProps={cal.scrollProps}
      fixedTop={
        <View>
          <Text style={s.title} accessibilityRole="header">{data.title ?? 'Quando?'}</Text>
          {summary ? <Text style={s.lead} testID="select-date-range-summary">{summary}</Text> : null}
          <CalendarWeekHeader style={s.week} />
        </View>
      }
      cta={
        changed ? (
          <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}>
            <Button label="Applica" onPress={handleApply} testID="select-date-range-apply" />
          </Animated.View>
        ) : undefined
      }
    >
      <View ref={cal.calRef} onLayout={cal.measure}>
        <MonthsCalendar
          from={from}
          count={count}
          selection={{ kind: 'range', start, end }}
          onPress={onTapDay}
          isDisabled={isDisabled}
          onMeasureSelected={cal.onMeasureSelected}
        />
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.callout, marginTop: ab(4) },
  week: { marginTop: ab(24) },
});
