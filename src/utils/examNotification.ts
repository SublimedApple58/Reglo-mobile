import type { QueryClient } from '@tanstack/react-query';
import type { Router } from 'expo-router';
import { examDetailStore } from '../stores/examDetailStore';
import type { AutoscuolaAppointmentWithRelations } from '../types/regloApi';
import { examLabel, type ExamKind } from './examKind';

/**
 * REG-1005 — riga d'inbox di `exam_failed`. Il testo della push lo decide il
 * backend (`examFailedText` in `reglo/lib/autoscuole/exam-result-notifications.ts`);
 * il recupero dal server non porta il testo, quindi in posta il titolo segue
 * quello della push: se cambia lì, va cambiato anche qui.
 */
export const examFailedTitle = (kind: ExamKind) => `${examLabel(kind)}: si riprova`;

/**
 * Il tocco su una notifica d'esame apre il dettaglio dell'esame (foglio
 * `home/exam-detail`) dall'appuntamento già in cache, senza chiamate al tocco.
 * Se non è in cache (appena installata, cache svuotata) si va in Home, dove si
 * vede l'esito.
 */
export function openExamFromNotification(router: Router, queryClient: QueryClient, appointmentId: string | null | undefined) {
  if (!appointmentId) {
    router.navigate('/(tabs)/home');
    return;
  }
  let found: AutoscuolaAppointmentWithRelations | null = null;
  for (const [, value] of queryClient.getQueriesData<unknown>({ queryKey: ['appointments'] })) {
    const list = Array.isArray(value) ? value : null;
    const hit = list?.find((a: { id?: string }) => a?.id === appointmentId) as AutoscuolaAppointmentWithRelations | undefined;
    if (hit) { found = hit; break; }
  }
  if (!found) {
    router.navigate('/(tabs)/home');
    return;
  }
  examDetailStore.set({ exam: found, countdown: null });
  router.push('/(tabs)/home/exam-detail');
}
