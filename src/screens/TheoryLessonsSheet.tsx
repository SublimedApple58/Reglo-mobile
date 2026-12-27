import React, { useCallback } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Cascade, CascadeItem, FormSheet, SkDetailRows } from '../components/v2';
import { TheoryLessonRow } from '../components/student/TheoryLessonRow';
import { useStudentTheoryLessons } from '../hooks/queries/useTheoryAttendance';
import { V2_TYPE, ab } from '../theme/v2';
import type { StudentTheoryLesson } from '../types/regloApi';

/**
 * REG-1004 — «Lezioni di teoria» di un allievo, tutte (dal «Mostra tutte» della
 * scheda allievo dello staff). Come «Storico guide» (`LessonHistorySheet`):
 * form sheet sopra la scheda, testata con la sola X, titolo nel contenuto,
 * FlatList con righe in memo, sola lettura. I dati sono quelli già letti dalla
 * scheda (stessa query); senza, gli ossi con la forma delle righe.
 */
export function TheoryLessonsSheet() {
  const { studentId } = useLocalSearchParams<{ studentId?: string }>();
  const q = useStudentTheoryLessons(studentId ?? null);
  const items = q.data ?? [];
  const renderItem = useCallback(
    ({ item, index }: { item: StudentTheoryLesson; index: number }) => (
      <CascadeItem index={index + 1}>
        <TheoryLessonRow lesson={item} />
      </CascadeItem>
    ),
    [],
  );
  return (
    <Cascade pending={!q.data}>
      <FormSheet
        testID="theory-lessons-sheet"
        list={{
          data: items,
          keyExtractor: (l: StudentTheoryLesson) => l.blockId,
          renderItem,
          initialNumToRender: 10,
          maxToRenderPerBatch: 8,
          windowSize: 7,
        }}
      >
        <CascadeItem index={0} style={s.head}>
          <Text style={s.title} accessibilityRole="header">Lezioni di teoria</Text>
        </CascadeItem>
        {!q.data ? <CascadeItem index={1} bones={<SkDetailRows n={4} icon={false} />} /> : null}
      </FormSheet>
    </Cascade>
  );
}

const s = StyleSheet.create({
  head: { paddingBottom: ab(8) },
  title: { ...V2_TYPE.title },
});
