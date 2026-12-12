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
import { mondayOf, toDateKey } from './schoolDayModel';

/**
 * Striscia della settimana della vista Giorno (v2, 13/12/2026, tavola fase6/31
 * sul calendario di Airbnb Host): lettera 13 grigia, numero 18/500 nel cerchio
 * da 28 (il giorno scelto nero col numero bianco), passati grigi, festivi
 * barrati, puntino da 4 sotto i giorni con qualcosa, filo sotto. Niente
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
  busy,
  onSelect,
}: {
  monday: Date;
  width: number;
  selectedKey: string;
  todayKey: string;
  holidays: Set<string>;
  busy: Set<string>;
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
            <Text style={[s.letter, holiday && s.holiday]}>{letter}</Text>
            <View style={[s.num, on && s.numOn]}>
              <Text style={[s.numTx, past && !on && s.past, holiday && !on && s.holiday, on && s.numTxOn]}>
                {day.getDate()}
              </Text>
            </View>
            {busy.has(key) ? <View style={s.dot} /> : <View style={s.dotSpace} />}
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
  busy = EMPTY,
  onSelect,
}: {
  date: Date;
  /** Larghezza della schermata. */
  width: number;
  holidays: Set<string>;
  /** Giorni (YYYY-MM-DD) con guide, esami o blocchi: il puntino sotto. */
  busy?: Set<string>;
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
    <WeekCells monday={item} width={pageW} selectedKey={selectedKey} todayKey={todayKey} holidays={holidays} busy={busy} onSelect={select} />
  ), [pageW, selectedKey, todayKey, holidays, busy, select]);

  return (
    <View style={s.wrap} testID="agenda-day-strip">
      <FlatList
        ref={listRef}
        data={pages}
        keyExtractor={(d) => String(d.getTime())}
        renderItem={renderItem}
        extraData={[selectedKey, busy]}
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

const EMPTY = new Set<string>();

const s = StyleSheet.create({
  wrap: { paddingTop: 14, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#EBEBEB' },
  week: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center' },
  pressed: { opacity: 0.55 },
  letter: { fontSize: 13, lineHeight: 16, fontWeight: '400', color: V2.ink2 },
  num: { width: 28, height: 28, borderRadius: 14, marginTop: 8, alignItems: 'center', justifyContent: 'center' },
  numOn: { backgroundColor: V2.ink },
  numTx: { fontSize: 18, lineHeight: 22, fontWeight: '500', color: V2.ink, fontVariant: ['tabular-nums'] },
  numTxOn: { color: '#FFFFFF' },
  past: { color: V2.ink2 },
  holiday: { color: '#B0B0B0', textDecorationLine: 'line-through' },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: V2.ink, marginTop: 6 },
  dotSpace: { height: 10 },
});
