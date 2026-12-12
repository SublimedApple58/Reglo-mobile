import React from 'react';
import type { Router } from 'expo-router';
import { ListRow, ListSection } from '../v2';
import { openRoadNotes, useRoadNotes, type RoadNotesRoute } from '../../road/roadNotes';
import type { RoadLesson } from '../../types/regloApi';

/**
 * Giro Road (Tiziano 28/10): la nota a fine guida («Appena finita»).
 * v2 (12/12/2026): la riga «Nota» del foglio «Guida» (matita, l'inizio della
 * nota o «Aggiungi una nota», freccia); il tocco apre il foglio note.
 */
export function RoadNotesCard({
  router,
  lesson,
  route,
  style,
}: {
  router: Router;
  lesson: RoadLesson;
  route: RoadNotesRoute;
  style?: object;
}) {
  const note = useRoadNotes(lesson);
  return (
    <ListSection flush first detail style={style}>
      <ListRow
        icon="pencil"
        label="Nota"
        subtitle={note === undefined ? ' ' : note ? note : 'Aggiungi una nota'}
        chevron
        onPress={() => void openRoadNotes(router, lesson, route)}
        testID="road-notes-card"
      />
    </ListSection>
  );
}
