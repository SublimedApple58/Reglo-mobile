import type { Router } from 'expo-router';

/**
 * REG-830: dal tocco su «Guida di … modificata» (push o riga dell'elenco
 * notifiche) al foglio di QUELLA guida. Si apre la scheda dell'allievo con
 * `openLesson`: è lei che conosce impostazioni di pagamento, percorso Road e
 * ricarica, e apre il foglio «Guida» appena ha letto le guide.
 */
export function openEditedLesson(
  router: Router,
  data: { appointmentId?: string | null; studentId?: string | null; studentName?: string | null },
): boolean {
  if (!data.appointmentId || !data.studentId) return false;
  router.push({
    pathname: '/(tabs)/notes/[studentId]',
    params: { studentId: data.studentId, name: data.studentName ?? '', openLesson: data.appointmentId },
  } as never);
  return true;
}
