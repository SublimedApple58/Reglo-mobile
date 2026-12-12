import { formatHm } from './format';
import { useSyncExternalStore } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';

import type { UpdateRoadMarkerInput } from '../types/regloApi';
import { correctRoadMarker, refreshRoadSummary } from './roadActions';
import { roadStore, useRoadSelector, type RoadLocalMarker } from './roadStore';
import { regloApi } from '../services/regloApi';
import { roadRouteMapStore } from './routeMapStore';
import { PercorsoEditCancelled, percorsoWrite, refreshRoadPercorso } from './percorsoEdit';
import { studentSheetHref, type StudentSheetStack } from '../utils/studentSheetRoute';

/**
 * Road novembre R3 — modifica di una segnalazione (tipo, giudizio, nota,
 * posizione, eliminazione) dal foglio «Segnalazione» e dal mirino «Sposta».
 *
 * Il foglio lavora su una segnalazione per `clientId`: in guida è una di
 * `roadStore.markers` (dal vivo), a guida finita una di `summary.markers`
 * (riepilogo, ripasso, «Tutte le segnalazioni»). Niente aggiornamento
 * ottimistico: lo schermo cambia dopo la risposta del server, o dopo che la
 * modifica è entrata nella coda offline (che il server applicherà).
 */

export type MarkerEditTarget = {
  sessionId: string;
  clientId: string;
  live: boolean;
  /**
   * REG-832: la segnalazione è del foglio «Percorso» di una guida finita
   * (dettaglio allievo, dettaglio guida, tab Road): si scrive direttamente sul
   * server e poi si rilegge il percorso. `stack` = dove aprire i fogli.
   */
  percorso?: { stack: StudentSheetStack };
};

/** REG-832: la rotta di «Segnalazione» / «Sposta» nello stack da cui si arriva. */
export function markerEditHref(t: MarkerEditTarget | null, name: 'segnalazione' | 'sposta'): string {
  const stack = t?.percorso?.stack;
  return stack && stack !== 'road' ? studentSheetHref(stack, `road-${name}`) : `/road/${name}`;
}

let target: MarkerEditTarget | null = null;
const listeners = new Set<() => void>();

export const markerEditTarget = {
  get: () => target,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

export function useMarkerEditTarget() {
  return useSyncExternalStore(markerEditTarget.subscribe, markerEditTarget.get);
}

/** Apre il foglio «Segnalazione» su questa segnalazione. */
export function openRoadMarkerSheet(t: MarkerEditTarget) {
  target = t;
  listeners.forEach((fn) => fn());
  router.push(markerEditHref(t, 'segnalazione') as never);
}

/** La segnalazione aperta, sempre aggiornata (dal vivo o del riepilogo). */
export function useEditedMarker(): RoadLocalMarker | null {
  const t = useMarkerEditTarget();
  const percorso = useSyncExternalStore(roadRouteMapStore.subscribe, roadRouteMapStore.get);
  const fromRoad = useRoadSelector((s) => {
    if (!t || t.percorso) return null;
    if (t.live) return s.markers.find((m) => m.clientId === t.clientId) ?? null;
    const m = s.summary?.id === t.sessionId ? s.summary.markers.find((x) => x.clientId === t.clientId) : undefined;
    return (m as RoadLocalMarker | undefined) ?? null;
  });
  if (!t?.percorso) return fromRoad;
  const m = percorso?.id === t.sessionId ? percorso.markers.find((x) => x.clientId === t.clientId) : undefined;
  return (m as RoadLocalMarker | undefined) ?? null;
}

/** Etichetta di un tipo dal catalogo (base o dell'autoscuola); null = sconosciuto. */
export function markerLabelFor(kind: string): string | null {
  const { catalog } = roadStore.get();
  const base = catalog.base.find((b) => b.key === kind);
  if (base) return base.label;
  const custom = catalog.custom.find((c) => `custom:${c.id}` === kind);
  return custom?.label ?? null;
}

/**
 * Applica una modifica. `true` = fatta (sul server o in coda): lo stato del
 * telefono è già aggiornato. `false` = errore già mostrato all'istruttore.
 */
export async function applyMarkerEdit(t: MarkerEditTarget, change: { patch: UpdateRoadMarkerInput } | { remove: true }) {
  if (t.percorso) {
    try {
      await percorsoWrite<unknown>(t.sessionId, (confirmOther) =>
        'remove' in change
          ? regloApi.removeRoadMarker(t.sessionId, t.clientId, confirmOther)
          : regloApi.updateRoadMarker(t.sessionId, t.clientId, {
              ...change.patch,
              ...(confirmOther ? { confirmOtherInstructor: true } : {}),
            }),
      );
    } catch (e) {
      if (!(e instanceof PercorsoEditCancelled)) {
        Alert.alert('Segnalazione non modificata', e instanceof Error && e.message ? e.message : 'Riprova tra poco.');
      }
      return false;
    }
    // Lo schermo cambia con i dati del server (via ricalcolata, tratto, firma).
    await refreshRoadPercorso();
    return true;
  }
  const ok = await correctRoadMarker(t.sessionId, t.clientId, change);
  if (!ok) return false;
  if (t.live) {
    if ('remove' in change) roadStore.removeMarker(t.clientId);
    else {
      const p = change.patch;
      const label = p.kind ? markerLabelFor(p.kind) : null;
      roadStore.updateLocalMarker(t.clientId, {
        ...(p.kind ? { kind: p.kind, ...(label ? { label } : {}) } : {}),
        ...(p.sentiment !== undefined ? { sentiment: p.sentiment } : {}),
        ...(p.note !== undefined ? { note: p.note } : {}),
        ...(p.extentM !== undefined ? { extentM: p.extentM, extent: null } : {}),
        // Spostata a mano: la via la ricalcola il server, sul telefono si toglie.
        ...(p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng, street: null, alt: null } : {}),
      });
    }
  } else {
    void refreshRoadSummary();
  }
  return true;
}

/** REG-832: «Modificata da Chiara Marino · 3 dic, 17:40» (o «Aggiunta da …»). */
export function editSignature(edited: { by: string | null; at: string; added: boolean } | null | undefined): string | null {
  if (!edited) return null;
  const d = new Date(edited.at);
  if (Number.isNaN(d.getTime())) return null;
  const day = d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }).replace('.', '');
  const what = edited.added ? 'Aggiunta' : 'Modificata';
  return `${what}${edited.by ? ` da ${edited.by}` : ''} · ${day}, ${formatHm(edited.at)}`;
}
