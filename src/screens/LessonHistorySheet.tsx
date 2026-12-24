import React, { useCallback, useSyncExternalStore } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Cascade, CascadeItem, FormSheet, SkDetailRows } from '../components/v2';
import { LessonHistoryRow } from '../components/student/LessonHistoryRow';
import { lessonHistoryStore } from '../stores/lessonHistoryStore';
import { V2_TYPE, ab } from '../theme/v2';
import type { AutoscuolaAppointmentWithRelations } from '../types/regloApi';

/**
 * «Tutte le guide» dal dettaglio allievo (29/10/2026): la scheda mostra le
 * ultime 5, qui l'elenco intero. Form sheet nativo con FlatList virtualizzata
 * e righe in memo (§15), righe piatte sullo sfondo. `kind=upcoming` per le
 * prossime, altrimenti lo storico. I dati arrivano già pronti dal seed.
 * Design system v2 (12/12/2026): il «Mostra tutti» di Airbnb, un foglio
 * sopra la scheda. Testata vuota con la sola X; titolo e conteggio dentro il
 * contenuto; righe senza card né fili; entrata a cascata; senza dati (store
 * vuoto dopo un riavvio) lo skeleton con la forma delle righe.
 */
export function LessonHistorySheet() {
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  const data = useSyncExternalStore(lessonHistoryStore.subscribe, lessonHistoryStore.get);
  const upcoming = kind === 'upcoming';
  const unpaid = kind === 'unpaid';
  const missed = kind === 'missed';
  const items = data ? (upcoming ? data.upcoming : unpaid ? data.unpaid : missed ? data.missed : data.past) : [];

  const renderItem = useCallback(
    ({ item, index }: { item: AutoscuolaAppointmentWithRelations; index: number }) =>
      data ? (
        <CascadeItem index={index + 1}>
          <LessonHistoryRow
            appt={item}
            divider={false}
            roadItem={data.roadByLesson.get(item.id)}
            manualMode={data.manualMode}
            hidePayTodo={unpaid}
            onOpen={data.onOpen}
          />
        </CascadeItem>
      ) : null,
    [data, unpaid],
  );
  const title = upcoming ? 'Prossime guide' : unpaid ? 'Da pagare' : missed ? 'Non svolte' : 'Storico guide';

  return (
    <Cascade pending={!data}>
      <FormSheet
        testID="lesson-history-sheet"
        list={{
          data: items,
          keyExtractor: (a: AutoscuolaAppointmentWithRelations) => a.id,
          renderItem,
          initialNumToRender: 8,
          maxToRenderPerBatch: 6,
          windowSize: 7,
        }}
      >
        <CascadeItem index={0} style={s.head}>
          <Text style={s.title} accessibilityRole="header">{title}</Text>
        </CascadeItem>
        {/* Store vuoto (dopo un riavvio): le righe guida che non ci sono ancora, in ossi (piano 013). */}
        {!data ? <CascadeItem index={1} bones={<SkDetailRows n={4} icon={false} />} /> : null}
      </FormSheet>
    </Cascade>
  );
}

const s = StyleSheet.create({
  head: { paddingBottom: ab(8) },
  title: { ...V2_TYPE.title },
});
