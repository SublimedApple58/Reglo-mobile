import type { QueryClient } from '@tanstack/react-query';
import type { Router } from 'expo-router';
import { examDetailStore, type ExamDetailExam } from '../stores/examDetailStore';
import type { AutoscuolaAppointmentWithRelations, StudentExamResult, StudentNextExam, StudentPhasePayload } from '../types/regloApi';
import { examLabel, examTypeFor, type ExamKind } from './examKind';

/**
 * REG-1005 — riga d'inbox di `exam_failed`. Il testo della push lo decide il
 * backend (`examFailedText` in `reglo/lib/autoscuole/exam-result-notifications.ts`);
 * il recupero dal server non porta il testo, quindi in posta il titolo segue
 * quello della push: se cambia lì, va cambiato anche qui.
 */
export const examFailedTitle = (kind: ExamKind) => `${examLabel(kind)}: si riprova`;

/**
 * REG-1005 — il foglio dell'esame dai dati della fase (`GET /me/phase`), già in
 * cache: l'allievo in fase Teoria non ha le guide in cache. Niente telefono né
 * mappa (la fase porta solo il nome del luogo).
 */
export function examFromPhase(next: StudentNextExam): ExamDetailExam {
  return {
    type: examTypeFor(next.kind),
    startsAt: next.startsAt,
    endsAt: next.endsAt,
    instructor: next.instructorName ? { name: next.instructorName } : null,
    vehicle: next.vehicleName ? { name: next.vehicleName } : null,
    location: next.place ? { name: next.place } : null,
  };
}

/** Un esito della fase non porta la fine: alla mezzanotte segnaposto (REG-604) l'ora resta da definire. */
function examFromResult(result: StudentExamResult): ExamDetailExam {
  const d = new Date(result.startsAt);
  const midnight = d.getHours() === 0 && d.getMinutes() === 0;
  return {
    type: examTypeFor(result.kind),
    startsAt: result.startsAt,
    endsAt: midnight ? null : result.startsAt,
    examOutcome: result.outcome,
    instructor: null,
    vehicle: null,
    location: null,
  };
}

function findInPhase(queryClient: QueryClient, appointmentId: string): ExamDetailExam | null {
  for (const [, value] of queryClient.getQueriesData<StudentPhasePayload>({ queryKey: ['student-phase'] })) {
    if (!value) continue;
    const next = [value.nextTheoryExam, value.nextDrivingExam].find((e) => e?.appointmentId === appointmentId);
    if (next) return examFromPhase(next);
    const result = value.examResults?.find((r) => r.appointmentId === appointmentId);
    if (result) return examFromResult(result);
  }
  return null;
}

/**
 * Il tocco su una notifica d'esame apre il dettaglio dell'esame (foglio
 * `home/exam-detail`) dall'appuntamento già in cache, poi dalla fase
 * dell'allievo (anche lei in cache), senza chiamate al tocco. Se non c'è
 * (appena installata, cache svuotata) si va in Home, dove si vede l'esito.
 */
export function openExamFromNotification(router: Router, queryClient: QueryClient, appointmentId: string | null | undefined) {
  if (!appointmentId) {
    router.navigate('/(tabs)/home');
    return;
  }
  let found: ExamDetailExam | null = null;
  for (const [, value] of queryClient.getQueriesData<unknown>({ queryKey: ['appointments'] })) {
    const list = Array.isArray(value) ? value : null;
    const hit = list?.find((a: { id?: string }) => a?.id === appointmentId) as AutoscuolaAppointmentWithRelations | undefined;
    if (hit) { found = hit; break; }
  }
  found ??= findInPhase(queryClient, appointmentId);
  if (!found) {
    router.navigate('/(tabs)/home');
    return;
  }
  examDetailStore.set({ exam: found, countdown: null });
  router.push('/(tabs)/home/exam-detail');
}
