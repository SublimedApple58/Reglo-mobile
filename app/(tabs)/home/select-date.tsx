import React, { useMemo, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { dayPickerStore } from '../../../src/stores/dayPickerStore';
import { CalendarWeekHeader, FormSheet, MonthsCalendar, todayIso, useScrollToDay } from '../../../src/components/v2';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';

/**
 * Scelta di un giorno — v2 (12/12/2026), il «Quando?» di Airbnb: titolo e
 * L M M G V S D fermi in alto, i mesi scorrono sotto (niente frecce), il
 * foglio si apre col giorno scelto al centro. Tocco = sceglie e chiude (una
 * scelta sola, niente CTA). «Oggi» a destra del titolo, sottolineato come
 * i comandi di testo di Airbnb.
 */
export default function SelectDateScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(dayPickerStore.subscribe, dayPickerStore.get);
  const cal = useScrollToDay();
  const monthsBack = data?.monthsBack ?? 0;
  const from = useMemo(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth() - monthsBack, 1);
  }, [monthsBack]);

  if (!data) return <View style={s.empty} />;

  const pick = (date: string) => {
    data.onSelect(date);
    router.back();
  };

  return (
    <FormSheet
      testID="select-date-sheet"
      scrollProps={cal.scrollProps}
      fixedTop={
        <View>
          <View style={s.head}>
            <Text style={s.title} accessibilityRole="header">{data.title ?? 'Quando?'}</Text>
            <Pressable
              onPress={() => pick(todayIso())}
              hitSlop={10}
              accessibilityRole="button"
              testID="select-date-today"
              style={({ pressed }) => pressed && s.pressed}
            >
              <Text style={s.today}>Oggi</Text>
            </Pressable>
          </View>
          <CalendarWeekHeader style={s.week} />
        </View>
      }
    >
      <View ref={cal.calRef} onLayout={cal.measure}>
        <MonthsCalendar
          from={from}
          count={monthsBack + data.monthsCount}
          selection={{ kind: 'single', value: data.selectedDate }}
          onPress={pick}
          isDisabled={data.allowPast ? () => false : undefined}
          marked={data.markedDates}
          onMeasureSelected={cal.onMeasureSelected}
        />
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: ab(12) },
  title: { ...V2_TYPE.title, flexShrink: 1 },
  today: { ...V2_TYPE.body, color: V2.ink, textDecorationLine: 'underline' },
  pressed: { opacity: 0.55 },
  week: { marginTop: ab(24) },
});
