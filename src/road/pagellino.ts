import { Alert } from 'react-native';
import type { Router } from 'expo-router';
import { lessonDetailsStore } from '../stores/lessonDetailsStore';
import { regloApi } from '../services/regloApi';
import { storeReview } from '../services/storeReview';
import type { AutoscuolaAppointmentWithRelations, RoadLesson, RoadParticipant } from '../types/regloApi';
import { dayLabel, formatRange } from './format';
import { lessonStudentName, roadStore } from './roadStore';
import { pagellinoShort } from './group';
import { roadAlertStyle } from './night';
import { isOfflineError, queueLessonPatch } from './offlineLesson';

/**
 * REG-638 — apre il pagellino della guida sopra Road riusando il foglio della
 * home (`manage-lesson-details`, variante `road`): caricamento voci/punteggi e
 * logica di salvataggio restano quelli. Qui si salva SOLO il pagellino.
 * REG-714: senza rete il pagellino si salva in coda e parte da solo.
 */
export function openRoadPagellino(
  router: Router,
  lesson: RoadLesson,
  opts: { showStayChip: boolean; onSaved?: () => void },
  /** Fuori da Road (tab Road) il foglio vive nello stack della tab. */
  route: '/road/pagellino' | '/(tabs)/drive/pagellino' | null = '/road/pagellino',
  /** REG-801: riga dei volti del gruppo (pagellino per allievo). */
  group?: { people: Array<{ studentId: string; name: string; sub?: string | null }>; personId: string; onPick: (studentId: string) => void; subtitle: string },
) {
  // Il foglio legge id/tipo/stato; tipo/note/esito sono nascosti in Road.
  const appt = {
    id: lesson.appointmentId,
    startsAt: lesson.startsAt,
    endsAt: lesson.endsAt,
    status: lesson.status,
    type: 'guida',
    types: [],
    notes: null,
    groupLessonId: null,
    student: null,
    vehicle: null,
  } as unknown as AutoscuolaAppointmentWithRelations;

  const day = dayLabel(lesson.startsAt).toLowerCase();
  lessonDetailsStore.set({
    lesson: appt,
    isDetailsEditable: true,
    road: {
      subtitle: group ? group.subtitle : `${lessonStudentName(lesson)} · ${day} ${formatRange(lesson.startsAt, lesson.endsAt)}`,
      showStayChip: opts.showStayChip,
      ...(group ? { people: group.people, personId: group.personId, onPickPerson: group.onPick } : {}),
    },
    onEvaluationAutosaved: opts.onSaved,
    onSaveDetails: async ({ evaluations }) => {
      if (evaluations === undefined) return true; // niente di cambiato
      try {
        await regloApi.updateAppointmentDetails(lesson.appointmentId, { evaluations });
        opts.onSaved?.();
        // REG-842: pagellino di Road salvato dal server = guida chiusa bene (non in coda offline).
        void storeReview.instructorLessonClosed(lesson.appointmentId);
        return true;
      } catch (err) {
        if (!isOfflineError(err)) {
          Alert.alert('Pagellino non salvato', err instanceof Error ? err.message : 'Riprova tra poco.', undefined, roadAlertStyle());
          return false;
        }
        await queueLessonPatch(lesson.appointmentId, 'evaluations', { evaluations });
        opts.onSaved?.();
        return true;
      }
    },
  });
  // `null` = il foglio è già aperto (REG-801: si è solo cambiato allievo).
  if (route) router.push(route);
}

/** REG-801: la guida di gruppo vista dal posto di UN allievo (pagellino, note). */
export function participantLesson(lesson: RoadLesson, p: RoadParticipant): RoadLesson {
  return {
    ...lesson,
    appointmentId: p.appointmentId,
    student: { id: p.studentId, name: p.name },
    vehicle: p.vehicle ?? lesson.vehicle,
    group: null,
  };
}

/**
 * REG-801 — pagellino per allievo: lo stesso foglio, con i volti del gruppo in
 * testa. Presenze e stato dei pagellini si leggono dallo store al momento
 * (riepilogo se la guida è finita, altrimenti la guida in corso).
 */
export function openGroupPagellino(
  router: Router,
  studentId: string,
  opts: { showStayChip: boolean; onSaved?: () => void },
  push = true,
) {
  const st = roadStore.get();
  const lesson = st.summary?.lesson ?? st.session?.lesson;
  const participants = (st.summary?.participants ?? st.participants).filter((p) => p.attendance !== 'absent');
  const me = participants.find((p) => p.studentId === studentId);
  if (!lesson || !me) return;
  // Il pagellino dell'allievo letto dal server serve anche senza rete (REG-714).
  openRoadPagellino(router, participantLesson(lesson, me), opts, push ? '/road/pagellino' : null, {
    people: participants.map((p) => ({ studentId: p.studentId, name: p.name, sub: pagellinoShort(p.evaluation) })),
    personId: studentId,
    onPick: (id) => openGroupPagellino(router, id, opts, false),
    subtitle: `${lessonStudentName(lesson)} · ${dayLabel(lesson.startsAt)}`,
  });
}
