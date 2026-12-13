import { useMemo } from 'react';
import { useAppointments } from './queries/useAppointments';
import { isAwaitingOutcome, isDoneLesson, isPastLesson, lessonMinutes } from '../utils/studentLessons';

/**
 * Lo storico intero dell'allievo (tre anni indietro, quattro mesi avanti):
 * stessa chiave per la tab Guide e il Profilo, così si legge una volta sola.
 */
export function studentHistoryParams(studentId: string | null) {
  if (!studentId) return null;
  const from = new Date();
  from.setMonth(from.getMonth() - 36);
  from.setHours(0, 0, 0, 0);
  const to = new Date();
  to.setDate(to.getDate() + 120);
  to.setHours(23, 59, 59, 999);
  return { studentId, from: from.toISOString(), to: to.toISOString(), limit: 500 };
}

/** Guide svolte (anche quelle in attesa d'esito) e minuti al volante. */
export function useStudentRecap(studentId: string | null) {
  const params = useMemo(() => studentHistoryParams(studentId), [studentId]);
  const q = useAppointments(params);
  const recap = useMemo(() => {
    if (!q.data) return null;
    const done = q.data.filter((l) => isPastLesson(l) && (isDoneLesson(l) || isAwaitingOutcome(l)));
    const minutes = done.reduce((sum, l) => sum + (lessonMinutes(l) ?? 0), 0);
    return { count: done.length, minutes };
  }, [q.data]);
  return { recap, loading: q.isLoading, refetch: q.refetch };
}
