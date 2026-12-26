import type { AutoscuolaAppointmentWithRelations, AutoscuolaLocation } from '../types/regloApi';

/**
 * Ciò che il foglio `home/exam-detail` legge. Un appuntamento dell'agenda ci
 * sta così com'è; REG-1005: l'allievo in fase Teoria non ha le guide in cache,
 * e il foglio si costruisce dal prossimo esame della fase (`examFromPhase`).
 */
export type ExamDetailExam = Pick<AutoscuolaAppointmentWithRelations, 'type' | 'startsAt' | 'endsAt'> & {
  examOutcome?: AutoscuolaAppointmentWithRelations['examOutcome'];
  coInstructors?: AutoscuolaAppointmentWithRelations['coInstructors'];
  instructor: { name?: string | null; phone?: string | null } | null;
  vehicle: { name?: string | null } | null;
  location: (Pick<AutoscuolaLocation, 'name'> & Partial<Omit<AutoscuolaLocation, 'name'>>) | null;
};

type ExamDetailData = {
  exam: ExamDetailExam;
  countdown: { days: number; label: string } | null;
};

let _data: ExamDetailData | null = null;
const _listeners = new Set<() => void>();

export const examDetailStore = {
  set(data: ExamDetailData) {
    _data = data;
    _listeners.forEach((fn) => fn());
  },
  get(): ExamDetailData | null {
    return _data;
  },
  clear() {
    _data = null;
  },
  subscribe(fn: () => void) {
    _listeners.add(fn);
    return () => { _listeners.delete(fn); };
  },
};
