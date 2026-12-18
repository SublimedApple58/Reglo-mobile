import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import * as Haptics from '../../utils/haptics';
import { V2 } from '../../theme/v2';
import { fmtLongDay } from '../agenda/ghost';
import { DayLetter, DayNumber } from '../agenda/DayNumber';
import { mondayOf, toDateKey } from './schoolDayModel';

/**
 * Striscia della settimana della vista Giorno (variante A, Tiziano 18/12/2026, sul calendario
 * di Airbnb Host): lettera 11 grigia, numero 15/500 nel tondo da 32 (scelto lime), passati
 * grigi, festivi barrati, NIENTE puntini. Filo sotto solo fuori da «Tutti». Niente
 * intestazione a parole: il mese sta nel titolo «mese ⌄», «Oggi» nel suo menu.
 * Si scorre di settimana in settimana col dito; il tocco su un giorno lo apre
 * (nessuna chiamata: i dati della finestra sono già in memoria).
 */

const WEEK_SPAN = 26;
const DAY_LETTERS = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];

const addDays = (d: Date, n: number) => {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
};

const WeekCells = React.memo(function WeekCells({
  monday,
  width,
  selectedKey,
  todayKey,
  holidays,
  onSelect,
}: {
  monday: Date;
  width: number;
  selectedKey: string;
  todayKey: string;
  holidays: Set<string>;
  onSelect: (d: Date) => void;
}) {
  return (
    <View style={[s.week, { width }]}>
      {DAY_LETTERS.map((letter, i) => {
        const day = addDays(monday, i);
        const key = toDateKey(day);
        const on = key === selectedKey;
        const past = key < todayKey;
        const holiday = holidays.has(key);
        return (
          <Pressable
            key={key}
            onPress={() => onSelect(day)}
            style={({ pressed }) => [s.cell, pressed && !on && s.pressed]}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={fmtLongDay(day)}
            testID={`school-day-${key}`}
          >
            <DayLetter letter={letter} holiday={holiday} />
            <DayNumber n={day.getDate()} selected={on} today={key === todayKey} past={past} holiday={holiday} />
          </Pressable>
        );
      })}
    </View>
  );
});

export function SchoolDayStrip({
  date,
  width,
  holidays,
  divider = true,
  onSelect,
}: {
  date: Date;
  /** Larghezza della schermata. */
  width: number;
  holidays: Set<string>;
  /** Filo sotto i giorni. In «Tutti» no: il filo sta sotto i nomi degli istruttori (variante A). */
  divider?: boolean;
  onSelect: (d: Date) => void;
}) {
  const pageW = width;
  const today = useMemo(() => new Date(), []);
  const todayKey = toDateKey(today);
  const base = useRef(mondayOf(date)).current;
  const pages = useMemo(
    () => Array.from({ length: WEEK_SPAN * 2 + 1 }, (_, i) => addDays(base, (i - WEEK_SPAN) * 7)),
    [base],
  );
  const listRef = useRef<FlatList<Date>>(null);
  const indexRef = useRef(WEEK_SPAN);
  const [, setIndex] = useState(WEEK_SPAN);

  // Giorno cambiato da fuori («Oggi», ritorno dalla settimana): la striscia lo segue.
  const weekIndex = Math.round((mondayOf(date).getTime() - base.getTime()) / (7 * 86400000)) + WEEK_SPAN;
  useEffect(() => {
    if (weekIndex === indexRef.current || weekIndex < 0 || weekIndex >= pages.length) return;
    indexRef.current = weekIndex;
    setIndex(weekIndex);
    listRef.current?.scrollToIndex({ index: weekIndex, animated: true });
  }, [weekIndex, pages.length]);

  const select = useCallback((d: Date) => {
    Haptics.selectionAsync();
    onSelect(d);
  }, [onSelect]);

  // Scorrendo di settimana il giorno scelto resta lo stesso giorno della settimana.
  const onMomentumEnd = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / pageW);
    if (i === indexRef.current || i < 0 || i >= pages.length) return;
    const delta = i - indexRef.current;
    indexRef.current = i;
    setIndex(i);
    onSelect(addDays(date, delta * 7));
  }, [pageW, pages.length, onSelect, date]);

  const selectedKey = toDateKey(date);
  const renderItem = useCallback(({ item }: { item: Date }) => (
    <WeekCells monday={item} width={pageW} selectedKey={selectedKey} todayKey={todayKey} holidays={holidays} onSelect={select} />
  ), [pageW, selectedKey, todayKey, holidays, select]);

  return (
    <View style={[s.wrap, divider ? s.divider : s.noDivider]} testID="agenda-day-strip">
      <FlatList
        ref={listRef}
        data={pages}
        keyExtractor={(d) => String(d.getTime())}
        renderItem={renderItem}
        extraData={selectedKey}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={WEEK_SPAN}
        getItemLayout={(_, i) => ({ length: pageW, offset: pageW * i, index: i })}
        onMomentumScrollEnd={onMomentumEnd}
        onScrollToIndexFailed={() => { /* getItemLayout makes this unreachable */ }}
        windowSize={3}
        initialNumToRender={1}
        maxToRenderPerBatch={2}
        decelerationRate="fast"
        style={{ width: pageW }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  // Variante A (Tiziano 18/12/2026): 18 sopra le lettere, 12 sotto i numeri.
  wrap: { paddingTop: 18, paddingBottom: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: V2.line },
  noDivider: { borderBottomWidth: 1, borderBottomColor: 'transparent' },
  week: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center' },
  pressed: { opacity: 0.55 },
});
