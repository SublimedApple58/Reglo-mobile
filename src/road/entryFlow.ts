import type { Router } from 'expo-router';
import type { RoadGroupLesson, RoadLesson, RoadSurface } from '../types/regloApi';
import { enterRoad, enterRoadGroup, ensureMotoStrada, hasSeenRoadPrivacy } from './roadActions';
import { startableSeats } from './group';
import { chosenLessonPlan } from './planStore';

/**
 * REG-638 Reglo Road — ingresso. Seed dei due form sheet nativi della home
 * (`road-invite`, `road-privacy`): la guida da cui si entra.
 */

type EntrySeed = { lesson: RoadLesson; locationName?: string | null };

let seed: EntrySeed | null = null;
const listeners = new Set<() => void>();

export const roadEntryStore = {
  set(next: EntrySeed | null) {
    seed = next;
    listeners.forEach((fn) => fn());
  },
  get: () => seed,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
};

/** Il form sheet dell'invito è aperto (niente doppioni al ritorno in foreground). */
export const roadInviteOpen = { current: false };

/**
 * Richiesta di rilettura di `/road/state` (es. subito dopo «Presente»):
 * la ascolta il RoadController. `force` ripropone l'invito anche se era stato
 * chiuso con «Non ora» per questa guida.
 */
type RoadCheckRequest = { force?: boolean };
const checkListeners = new Set<(req: RoadCheckRequest) => void>();
export function requestRoadCheck(req: RoadCheckRequest = {}) {
  checkListeners.forEach((fn) => fn(req));
}
export function onRoadCheckRequest(fn: (req: RoadCheckRequest) => void) {
  checkListeners.add(fn);
  return () => {
    checkListeners.delete(fn);
  };
}

/**
 * Road libero: l'avvio da fare dopo «Prima di partire» (primo ingresso sul
 * dispositivo). Lo lascia il foglio «Avvia guida», lo prende l'informativa.
 */
let pendingStart: (() => Promise<boolean>) | null = null;
export const roadPendingStart = {
  set(fn: (() => Promise<boolean>) | null) {
    pendingStart = fn;
  },
  take() {
    const fn = pendingStart;
    pendingStart = null;
    return fn;
  },
};

export const ROAD_INVITE_ROUTE = '/(tabs)/home/road-invite' as const;
export const ROAD_PRIVACY_ROUTE = '/(tabs)/home/road-privacy' as const;

/**
 * REG-794: lo stack dei fogli di Road (invito, informativa, «Il giro»). Il
 * titolare-istruttore parte da «Oggi»: lì i fogli si aprono in Oggi, senza
 * saltare all'Agenda (e «Non ora» resta dov'era). Altrove l'Agenda, come sempre.
 */
export type RoadSheetBase = 'home' | 'today';
export const roadSheetBase = (segments: string[]): RoadSheetBase =>
  segments[0] === '(tabs)' && segments[1] === 'today' ? 'today' : 'home';
export const roadSheetRoute = (
  base: RoadSheetBase,
  name: 'road-invite' | 'road-privacy' | 'giro' | 'road-group-invite' | 'road-group-surface' | 'road-group-roster',
) =>
  `/(tabs)/${base}/${name}` as const;
export const ROAD_ROUTE = '/road' as const;

/** Pausa fra la chiusura di un form sheet iOS e la prossima presentazione. */
export const SHEET_HANDOFF_MS = 380;

/**
 * «Entra in Road»: al primo ingresso sul dispositivo passa dall'informativa
 * (che poi chiede il permesso); altrimenti chiede il permesso e parte.
 */
export async function beginRoadEntry(router: Router, input: RoadLesson, base: RoadSheetBase = 'home') {
  // REG-753: una moto «Birilli» si passa a «Strada» (con conferma) prima di partire.
  const lesson = await ensureMotoStrada(input);
  if (!lesson) return;
  if (!(await hasSeenRoadPrivacy())) {
    roadEntryStore.set({ lesson });
    router.push(roadSheetRoute(base, 'road-privacy') as never);
    return;
  }
  // REG-649: il giro scelto nella card (o nessuno con «Segui il giro» spento).
  const ok = await enterRoad(lesson.appointmentId, chosenLessonPlan(lesson));
  if (ok) router.replace(ROAD_ROUTE);
}

// ─── REG-801: ingresso in Road su una guida di gruppo ───────────────────────

/**
 * Seed dei tre fogli d'ingresso del gruppo (invito, «Dove guidate oggi?»,
 * «Chi c'è?»): la guida e, dopo la domanda, dove si guida.
 */
type GroupEntrySeed = { group: RoadGroupLesson; surface: RoadSurface };
let groupSeed: GroupEntrySeed | null = null;
const groupListeners = new Set<() => void>();
export const roadGroupEntryStore = {
  set(next: GroupEntrySeed | null) {
    groupSeed = next;
    groupListeners.forEach((fn) => fn());
  },
  get: () => groupSeed,
  subscribe(fn: () => void) {
    groupListeners.add(fn);
    return () => {
      groupListeners.delete(fn);
    };
  },
};

/** Avvio vero (dopo «Chi c'è?» o alla ripresa): permesso, sessione, `/road`. */
export async function startRoadGroupEntry(
  router: Router,
  group: RoadGroupLesson,
  surface: RoadSurface,
  absentAppointmentIds: string[],
  base: RoadSheetBase = 'home',
): Promise<boolean> {
  const start = async () => {
    const ok = await enterRoadGroup(
      { groupLessonId: group.groupLessonId, absentAppointmentIds, ...(group.needsSurface ? { surface } : {}) },
      surface,
    );
    return ok;
  };
  // L'informativa parla della posizione: in piazzale non serve.
  if (surface !== 'yard' && !(await hasSeenRoadPrivacy())) {
    roadPendingStart.set(start);
    router.push(roadSheetRoute(base, 'road-privacy') as never);
    return false;
  }
  const ok = await start();
  if (ok) router.replace(ROAD_ROUTE);
  return ok;
}

/**
 * «Entra in Road» sull'invito di gruppo. Road già avviata (da te o da un
 * collega): si riprende. Gruppo moto senza tipo: prima «Dove guidate oggi?».
 * Poi sempre «Chi c'è?».
 */
export async function beginRoadGroupEntry(router: Router, group: RoadGroupLesson, base: RoadSheetBase = 'home') {
  if (group.session) {
    await startRoadGroupEntry(router, group, group.surface, [], base);
    return;
  }
  if (!startableSeats(group.seats).length) return;
  roadGroupEntryStore.set({ group, surface: group.surface });
  router.push(roadSheetRoute(base, group.needsSurface ? 'road-group-surface' : 'road-group-roster') as never);
}
