import { Alert } from 'react-native';

import { RegloApiError } from '../services/apiClient';
import { regloApi } from '../services/regloApi';
import type { RoadDetail } from '../types/regloApi';
import { roadRouteMapStore } from './routeMapStore';

/**
 * REG-832 — la guida Road si corregge anche dopo: dal foglio «Percorso»
 * (dettaglio allievo, dettaglio guida, tab Road) le segnalazioni si aggiungono,
 * si spostano, si cambiano e si eliminano. Qui lo stato che serve a quei fogli:
 * - la guida di un collega: l'avviso nativo «Guida di <nome>», una volta sola
 *   per guida (poi le scritture portano la conferma);
 * - il punto scelto col mirino, in attesa del tipo («Cosa è successo?»);
 * - la rilettura del percorso dopo ogni modifica (niente aggiornamento
 *   ottimistico: lo schermo cambia con la risposta del server).
 */

/** Guide di un collega per cui l'avviso è già stato accettato. */
const confirmed = new Set<string>();

const askOther = (who: string | null | undefined, onYes: () => void, onNo?: () => void) =>
  Alert.alert(
    who ? `Guida di ${who}` : 'Guida di un collega',
    "Questa guida non l'hai fatta tu. Vuoi modificarla lo stesso?",
    [
      { text: 'Annulla', style: 'cancel', onPress: onNo },
      { text: 'Modifica', isPreferred: true, onPress: onYes },
    ],
  );

/** Prima di aprire una modifica: sulla guida di un collega chiede conferma (una volta). */
export function guardPercorsoEdit(detail: RoadDetail, run: () => void) {
  if (!detail.edit?.otherInstructor || confirmed.has(detail.id)) return run();
  askOther(detail.lesson.instructor?.name, () => {
    confirmed.add(detail.id);
    run();
  });
}

/**
 * Una scrittura sulle segnalazioni di una guida finita. Se il server chiede la
 * conferma (percorso letto prima che la guida cambiasse istruttore, o server
 * senza `edit`), l'avviso compare qui e la scrittura riparte.
 */
export async function percorsoWrite<T>(sessionId: string, call: (confirmOther: boolean) => Promise<T>): Promise<T> {
  try {
    return await call(confirmed.has(sessionId));
  } catch (e) {
    const payload = e instanceof RegloApiError ? (e.payload as { code?: string; instructorName?: string | null } | null) : null;
    if (payload?.code !== 'OTHER_INSTRUCTOR_CONFIRM' || confirmed.has(sessionId)) throw e;
    const yes = await new Promise<boolean>((resolve) =>
      askOther(payload.instructorName, () => resolve(true), () => resolve(false)),
    );
    if (!yes) throw new PercorsoEditCancelled();
    confirmed.add(sessionId);
    return call(true);
  }
}

/** «Annulla» sull'avviso: non è un errore da mostrare. */
export class PercorsoEditCancelled extends Error {}

// ─── rilettura ───────────────────────────────────────────────────────────────

/** L'appuntamento del percorso aperto (lo dice `openRoadPercorso`). */
let openAppointmentId: string | null = null;
const refreshListeners = new Set<(appointmentId: string, detail: RoadDetail) => void>();

export const percorsoOpen = {
  set(appointmentId: string) {
    openAppointmentId = appointmentId;
  },
  /** Chi tiene una copia del percorso (la cache di `openRoadPercorso`) la aggiorna. */
  onRefresh(fn: (appointmentId: string, detail: RoadDetail) => void) {
    refreshListeners.add(fn);
    return () => refreshListeners.delete(fn);
  },
};

/** Dopo una modifica: il percorso com'è adesso sul server, nei fogli aperti. */
export async function refreshRoadPercorso(): Promise<void> {
  const appointmentId = openAppointmentId;
  if (!appointmentId) return;
  try {
    const detail = await regloApi.getRoadForAppointment(appointmentId);
    if (!detail || openAppointmentId !== appointmentId) return;
    refreshListeners.forEach((fn) => fn(appointmentId, detail));
    roadRouteMapStore.set(detail);
  } catch {
    // resta il percorso di prima: la modifica è comunque salvata
  }
}

// ─── aggiunta: il punto scelto col mirino ────────────────────────────────────

export type PercorsoAddPoint = {
  sessionId: string;
  lat: number;
  lng: number;
  street: string | null;
  /** Quando l'auto è passata lì (dal percorso): solo per il sottotitolo. */
  atMs: number | null;
};
let addPoint: PercorsoAddPoint | null = null;

export const percorsoAdd = {
  set(next: PercorsoAddPoint | null) {
    addPoint = next;
  },
  get: () => addPoint,
};
