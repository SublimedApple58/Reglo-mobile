import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { V2, V2_TYPE, ab } from '../../theme/v2';
import type { StudentTheoryLesson } from '../../types/regloApi';
import { theoryLessonDay, theoryLessonLine } from '../../utils/theoryAttendance';

/**
 * REG-1004 — una lezione di teoria seguita, in sola lettura (scheda allievo dello
 * staff, «Mostra tutte», Profilo dell'allievo). Stesse misure della riga guida
 * (`LessonHistoryRow`): il giorno 16/400 nero, sotto in grigio orario,
 * argomento e docente. Niente chevron: non si apre niente.
 */
export const TheoryLessonRow = React.memo(function TheoryLessonRow({
  lesson,
  withInstructor = true,
}: {
  lesson: StudentTheoryLesson;
  withInstructor?: boolean;
}) {
  const day = theoryLessonDay(lesson);
  const line = theoryLessonLine(lesson, { withInstructor });
  return (
    <View style={s.row} accessible accessibilityLabel={`${day}, ${line}`} testID="theory-lesson-row">
      <Text style={s.date} numberOfLines={1}>{day}</Text>
      <Text style={s.meta} numberOfLines={2}>{line}</Text>
    </View>
  );
});

const s = StyleSheet.create({
  row: { paddingVertical: ab(16) },
  date: { ...V2_TYPE.rowDetail, color: V2.ink },
  meta: { ...V2_TYPE.rowDetail, marginTop: ab(3.5) },
});
