import { useSyncExternalStore } from 'react';
import type { QueryClient } from '@tanstack/react-query';

/**
 * Dati della schermata dimostrativa del design system v2 (solo `__DEV__`).
 * Finti ma verosimili; il «server» risponde con un ritardo, così si vedono
 * cache, prefetch al tocco e skeleton come saranno nell'app vera.
 */

export type DemoLesson = {
  id: string;
  student: string;
  day: 'oggi' | 'domani';
  start: string;
  end: string;
  vehicle: string;
  place: string;
  /** Percorso in coordinate 0..1 sull'illustrazione. */
  route: Array<[number, number]>;
  /** Variante del reticolo di strade (0..2). */
  map: number;
  due: number | null;
  /** Esame di guida entro 10 giorni (etichetta «Esame vicino» sulla card). */
  examSoon?: boolean;
};

export type DemoLessonExtra = {
  hoursDone: number;
  hoursTotal: number;
  notes: Array<{ at: string; text: string }>;
  lastLesson: string;
};

const LESSONS: DemoLesson[] = [
  {
    id: 'g1', student: 'Martina Rossi', day: 'oggi', start: '09:00', end: '10:00', vehicle: 'Fiat Panda · EX 214 KD',
    place: 'Piazza Vittorio', map: 0, due: 35,
    route: [[0.12, 0.78], [0.3, 0.74], [0.34, 0.5], [0.55, 0.44], [0.6, 0.24], [0.82, 0.2], [0.88, 0.42], [0.7, 0.62]],
  },
  {
    id: 'g2', student: 'Luca Ferrero', day: 'oggi', start: '10:30', end: '11:30', vehicle: 'Toyota Yaris · GH 551 PL',
    place: 'Corso Francia', map: 1, due: null, examSoon: true,
    route: [[0.1, 0.3], [0.28, 0.32], [0.46, 0.22], [0.5, 0.56], [0.74, 0.6], [0.8, 0.82], [0.6, 0.86]],
  },
  {
    id: 'g3', student: 'Giulia Bianchi', day: 'oggi', start: '12:00', end: '13:00', vehicle: 'Fiat Panda · EX 214 KD',
    place: 'Stazione Lingotto', map: 2, due: null,
    route: [[0.16, 0.6], [0.2, 0.3], [0.42, 0.26], [0.62, 0.38], [0.66, 0.7], [0.86, 0.72]],
  },
  {
    id: 'g4', student: 'Andrea Costa', day: 'oggi', start: '15:00', end: '16:00', vehicle: 'Toyota Yaris · GH 551 PL',
    place: 'Via Nizza', map: 0, due: 70,
    route: [[0.2, 0.2], [0.44, 0.26], [0.48, 0.52], [0.3, 0.7], [0.52, 0.84], [0.78, 0.7], [0.84, 0.4]],
  },
  {
    id: 'g5', student: 'Sara Marino', day: 'oggi', start: '16:30', end: '17:30', vehicle: 'Fiat Panda · EX 214 KD',
    place: 'Parco del Valentino', map: 1, due: null,
    route: [[0.14, 0.5], [0.36, 0.42], [0.4, 0.18], [0.66, 0.16], [0.7, 0.48], [0.9, 0.56]],
  },
  {
    id: 'g6', student: 'Davide Greco', day: 'domani', start: '08:30', end: '09:30', vehicle: 'Toyota Yaris · GH 551 PL',
    place: 'Piazza Bengasi', map: 2, due: 35, examSoon: true,
    route: [[0.18, 0.24], [0.38, 0.3], [0.42, 0.58], [0.62, 0.62], [0.7, 0.84], [0.88, 0.78]],
  },
  {
    id: 'g7', student: 'Elena Russo', day: 'domani', start: '11:00', end: '12:00', vehicle: 'Fiat Panda · EX 214 KD',
    place: 'Corso Francia', map: 0, due: null,
    route: [[0.1, 0.62], [0.28, 0.56], [0.36, 0.3], [0.58, 0.26], [0.66, 0.5], [0.86, 0.46]],
  },
  {
    id: 'g8', student: 'Marco Gallo', day: 'domani', start: '14:30', end: '15:30', vehicle: 'Fiat Panda · EX 214 KD',
    place: 'Via Nizza', map: 1, due: null,
    route: [[0.2, 0.8], [0.24, 0.52], [0.46, 0.46], [0.5, 0.2], [0.74, 0.24], [0.8, 0.56]],
  },
];

const EXTRAS: Record<string, DemoLessonExtra> = {
  g1: { hoursDone: 7.5, hoursTotal: 12, lastLesson: 'Rotonde e precedenze', notes: [
    { at: '09:14', text: 'Rotonda di Piazza Vittorio: freccia messa tardi' },
    { at: '09:32', text: 'Parcheggio in parallelo riuscito al primo colpo' },
    { at: '09:51', text: 'Distanza di sicurezza corta in Corso Regina' },
  ] },
  g2: { hoursDone: 3, hoursTotal: 12, lastLesson: 'Partenze in salita', notes: [
    { at: '10:41', text: 'Partenza in salita senza arretrare' },
    { at: '11:05', text: 'Specchietti poco guardati nei cambi di corsia' },
  ] },
  g3: { hoursDone: 11, hoursTotal: 12, lastLesson: 'Percorso d’esame', notes: [
    { at: '12:20', text: 'Percorso d’esame completo, nessun errore' },
  ] },
  g4: { hoursDone: 5, hoursTotal: 12, lastLesson: 'Traffico urbano', notes: [
    { at: '15:12', text: 'Stop in Via Nizza: ruote non ferme' },
    { at: '15:40', text: 'Buon uso del freno motore in discesa' },
  ] },
  g5: { hoursDone: 9, hoursTotal: 12, lastLesson: 'Guida notturna', notes: [
    { at: '16:48', text: 'Corsia preferenziale evitata bene' },
  ] },
  g6: { hoursDone: 2, hoursTotal: 12, lastLesson: 'Prima guida', notes: [] },
  g7: { hoursDone: 6, hoursTotal: 12, lastLesson: 'Svolte a sinistra', notes: [
    { at: '11:20', text: 'Svolta in Corso Francia: posizione giusta in corsia' },
  ] },
  g8: { hoursDone: 10, hoursTotal: 12, lastLesson: 'Percorso d’esame', notes: [] },
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const lessonsKey = ['dev-ui-v2', 'lessons'] as const;
export const extraKey = (id: string) => ['dev-ui-v2', 'lesson', id] as const;

/** Il «server»: la lista arriva in 900 ms, il dettaglio in 650 ms. */
export async function fetchLessons(): Promise<DemoLesson[]> {
  await wait(900);
  return LESSONS;
}
export async function fetchExtra(id: string): Promise<DemoLessonExtra> {
  await wait(650);
  return EXTRAS[id];
}

/** Dati della demo solo in memoria (mai sul disco del persister). */
export const DEMO_META = { persist: false } as const;

export function prefetchExtra(client: QueryClient, id: string) {
  return client.prefetchQuery({ queryKey: extraKey(id), queryFn: () => fetchExtra(id), staleTime: 60_000, meta: DEMO_META });
}

export function lessonById(id: string | undefined) {
  return LESSONS.find((l) => l.id === id);
}

// ─── Stato locale della demo (pagamenti segnati, guide spostate) ─────────────
type Local = { paid: Record<string, boolean>; moved: Record<string, { day: DemoLesson['day']; start: string; end: string }> };
let local: Local = { paid: {}, moved: {} };
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const localStore = {
  markPaid(id: string) {
    local = { ...local, paid: { ...local.paid, [id]: true } };
    emit();
  },
  move(id: string, to: { day: DemoLesson['day']; start: string; end: string }) {
    local = { ...local, moved: { ...local.moved, [id]: to } };
    emit();
  },
};
export function useLocal() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => local,
  );
}

/** La guida con le modifiche locali applicate. */
export function withLocal(l: DemoLesson, s: Local): DemoLesson {
  const m = s.moved[l.id];
  return { ...l, ...(m ?? {}), due: s.paid[l.id] ? null : l.due };
}
