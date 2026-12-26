import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Cascade, CascadeItem, PushPage, SkDetailRows } from '../components/v2';
import { TheoryLessonRow } from '../components/student/TheoryLessonRow';
import { useMyTheoryLessons } from '../hooks/queries/useTheoryAttendance';
import { V2_TYPE, ab } from '../theme/v2';

/**
 * REG-1004 — «Lezioni di teoria» del Profilo allievo: le lezioni a cui
 * l'autoscuola ha segnato la presenza (solo confermate), dalla più recente.
 * Pagina spinta come «I tuoi dati» (header che collassa), il numero come riga
 * sotto il titolo, righe in sola lettura. I dati li legge il Profilo
 * all'apertura (cache persistita): di solito la pagina si apre già piena,
 * altrimenti gli ossi con la forma delle righe e poi la dissolvenza.
 */
export function MyTheoryLessonsScreen() {
  const q = useMyTheoryLessons();
  const data = q.data;
  const n = data?.count ?? 0;
  return (
    <PushPage
      title="Lezioni di teoria"
      lead={data && n > 0 ? (n === 1 ? '1 lezione' : `${n} lezioni`) : null}
      leadPending={!data}
      testID="my-theory-lessons"
    >
      <Cascade still pending={!data}>
        <CascadeItem index={0} bones={<SkDetailRows n={4} icon={false} />}>
          {data && n > 0 ? (
            <View style={s.list}>
              {data.lessons.map((l) => <TheoryLessonRow key={l.blockId} lesson={l} />)}
            </View>
          ) : data ? (
            <Text style={s.empty}>Quando l&apos;autoscuola segna la tua presenza a una lezione di teoria, la trovi qui.</Text>
          ) : null}
        </CascadeItem>
      </Cascade>
    </PushPage>
  );
}

const s = StyleSheet.create({
  list: { marginTop: ab(8) },
  empty: { ...V2_TYPE.callout, marginTop: ab(16) },
});
