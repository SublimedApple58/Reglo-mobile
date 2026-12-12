import React, { useCallback, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Bone, Cascade, CascadeItem, FormSheet, SkeletonPulse } from '../components/v2';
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
  const items = data ? (upcoming ? data.upcoming : unpaid ? data.unpaid : data.past) : [];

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
  const title = upcoming ? 'Prossime guide' : unpaid ? 'Da pagare' : 'Storico guide';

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
          {data ? (
            <Text style={s.count}>
              {[data.studentName, items.length === 1 ? '1 guida' : `${items.length} guide`].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
        </CascadeItem>
        {!data ? (
          <SkeletonPulse>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={s.skel}>
                <Bone w={170} h={14} />
                <Bone w={130} h={12} style={{ marginTop: 10 }} />
              </View>
            ))}
          </SkeletonPulse>
        ) : null}
      </FormSheet>
    </Cascade>
  );
}

const s = StyleSheet.create({
  head: { paddingBottom: ab(8) },
  title: { ...V2_TYPE.title },
  count: { ...V2_TYPE.callout, marginTop: ab(4) },
  skel: { paddingVertical: ab(16) },
});
