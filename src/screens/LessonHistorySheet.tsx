import React, { useCallback, useSyncExternalStore } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { FormSheet } from '../components/v2';
import { LessonHistoryRow } from '../components/student/LessonHistoryRow';
import { lessonHistoryStore } from '../stores/lessonHistoryStore';
import { V2_TYPE, ab } from '../theme/v2';
import type { AutoscuolaAppointmentWithRelations } from '../types/regloApi';

/**
 * «Tutte le guide» dal dettaglio allievo (29/10/2026): la scheda mostra le
 * ultime 5, qui l'elenco intero. Form sheet nativo con FlatList virtualizzata
 * e righe in memo (§15), righe piatte sullo sfondo. `kind=upcoming` per le
 * prossime, altrimenti lo storico. I dati arrivano già pronti dal seed.
 * Design system v2 (12/12/2026): foglio v2, righe di lista senza card.
 */
export function LessonHistorySheet() {
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  const data = useSyncExternalStore(lessonHistoryStore.subscribe, lessonHistoryStore.get);
  const upcoming = kind === 'upcoming';
  const unpaid = kind === 'unpaid';
  const items = data ? (upcoming ? data.upcoming : unpaid ? data.unpaid : data.past) : [];

  const renderItem = useCallback(
    ({ item, index }: { item: AutoscuolaAppointmentWithRelations; index: number }) =>
      data ? (
        <LessonHistoryRow
          appt={item}
          divider={index > 0}
          roadItem={data.roadByLesson.get(item.id)}
          manualMode={data.manualMode}
          hidePayTodo={unpaid}
          onOpen={data.onOpen}
        />
      ) : null,
    [data, unpaid],
  );

  return (
    <FormSheet
      testID="lesson-history-sheet"
      title={upcoming ? 'Prossime guide' : unpaid ? 'Da pagare' : 'Storico guide'}
      subtitle={data?.studentName ?? undefined}
      list={{
        data: items,
        keyExtractor: (a: AutoscuolaAppointmentWithRelations) => a.id,
        renderItem,
        initialNumToRender: 8,
        maxToRenderPerBatch: 6,
        windowSize: 7,
      }}
    >
      <Text style={s.count}>{items.length === 1 ? '1 guida' : `${items.length} guide`}</Text>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  count: { ...V2_TYPE.meta, paddingBottom: ab(4) },
});
