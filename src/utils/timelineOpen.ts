import type { QueryClient } from '@tanstack/react-query';
import type { Router } from 'expo-router';
import type { AutoscuolaAppointmentWithRelations, TimelineItem } from '../types/regloApi';
import { examDetailStore, type ExamDetailExam } from '../stores/examDetailStore';
import { lessonDetailStore } from '../stores/lessonDetailStore';
import { DRIVING_EXAM_TYPE, THEORY_EXAM_TYPE } from './examKind';

/**
 * Tocco sulle tappe che si aprono (tavola h0): dal foglio solo un altro foglio sopra, mai push né zoom.
 * Esami → `exam-detail`; prima guida (allievo) → `lesson-detail`. I dati vengono dalla cache (nessuna chiamata al
 * tocco); per l'esame, se l'appuntamento non è in cache, il foglio si costruisce dalla tappa.
 */
export type TimelineStack = 'home' | 'notes' | 'settings';

export const timelineStackOf = (segments: readonly string[]): TimelineStack =>
  segments.includes('notes') ? 'notes' : segments.includes('settings') ? 'settings' : 'home';

function findAppointment(queryClient: QueryClient, id: string): AutoscuolaAppointmentWithRelations | null {
  for (const [, value] of queryClient.getQueriesData<unknown>({ queryKey: ['appointments'] })) {
    const list = Array.isArray(value) ? value : null;
    const hit = list?.find((a: { id?: string }) => a?.id === id) as AutoscuolaAppointmentWithRelations | undefined;
    if (hit) return hit;
  }
  return null;
}

const OUTCOME: Record<'passed' | 'failed', ExamDetailExam['examOutcome']> = { passed: 'idoneo', failed: 'respinto' };

export function openTimelineExam(router: Router, queryClient: QueryClient, item: TimelineItem, stack: TimelineStack) {
  const cached = item.ref ? findAppointment(queryClient, item.ref.id) : null;
  const at = item.at ?? new Date().toISOString();
  const exam: ExamDetailExam = cached ?? {
    type: item.kind === 'theory_exam' ? THEORY_EXAM_TYPE : DRIVING_EXAM_TYPE,
    startsAt: at,
    endsAt: at,
    examOutcome: item.outcome ? OUTCOME[item.outcome] : null,
    instructor: null,
    vehicle: null,
    location: item.place ? { name: item.place } : null,
  };
  examDetailStore.set({ exam, countdown: null });
  router.push(`/(tabs)/${stack}/exam-detail` as never);
}

/** Prima guida dell'allievo: la guida fatta nel suo foglio. `false` se l'appuntamento non è in cache. */
export function openTimelineLesson(router: Router, queryClient: QueryClient, item: TimelineItem, stack: TimelineStack): boolean {
  const lesson = item.ref ? findAppointment(queryClient, item.ref.id) : null;
  if (!lesson) return false;
  lessonDetailStore.set({
    lesson,
    canSwap: false,
    canCancel: false,
    vehiclesEnabled: true,
    onSwap: () => {},
    onCancel: () => {},
  });
  router.push(`/(tabs)/${stack}/lesson-detail` as never);
  return true;
}

export const timelineLessonCached = (queryClient: QueryClient, item: TimelineItem) =>
  !!item.ref && !!findAppointment(queryClient, item.ref.id);
