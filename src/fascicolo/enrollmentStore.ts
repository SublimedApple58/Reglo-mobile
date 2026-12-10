import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Flusso unico (10/12/2026) — il segno «iscrizione in corso». Finché c'è,
 * l'app porta l'allievo nel secondo tempo della registrazione (`app/iscrizione`)
 * invece che alla home: così chi chiude l'app a metà riparte da dove era.
 *
 * Sul telefono resta SOLO questo segno (di chi è e quanti passi di «Chi sei»
 * ha già fatto, per la linea): i dati e le foto dei documenti stanno sul
 * server, salvati passo per passo. Lo accendono la registrazione, il primo
 * accesso e «Continua» della card in home; lo spengono «Continua dopo» e la
 * fine del percorso.
 */
const KEY = 'reglo.enrollment.v1';

export type EnrollmentMarker = {
  userId: string;
  /** Passi di «Chi sei» già fatti: la linea del secondo tempo parte da qui. */
  offset: number;
  /** Appena creato l'account: si apre con il benvenuto, non con «Rieccoti». Mai salvato. */
  fresh?: boolean;
  /** Aperto dalla card in home: dritti al passo, senza «Rieccoti». Mai salvato. */
  quiet?: boolean;
  /** «Da sistemare»: solo i passi rimandati dalla segreteria, in fila. Mai salvato. */
  fix?: boolean;
};

type State = { ready: boolean; marker: EnrollmentMarker | null };

let state: State = { ready: false, marker: null };
const listeners = new Set<() => void>();
const set = (next: State) => {
  state = next;
  listeners.forEach((fn) => fn());
};

let hydrating: Promise<void> | null = null;
const hydrate = () => {
  hydrating ??= AsyncStorage.getItem(KEY)
    .then((raw) => {
      const parsed = raw ? (JSON.parse(raw) as Partial<EnrollmentMarker>) : null;
      const marker =
        parsed && typeof parsed.userId === 'string'
          ? { userId: parsed.userId, offset: typeof parsed.offset === 'number' ? parsed.offset : 0 }
          : null;
      // Un segno acceso mentre si leggeva vince su quello salvato.
      set({ ready: true, marker: state.marker ?? marker });
    })
    .catch(() => set({ ready: true, marker: state.marker }));
  return hydrating;
};
void hydrate();

export const enrollmentStore = {
  get: () => state,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  ready: hydrate,
  /** Accende il segno (e lo salva: vale anche dopo aver chiuso l'app). */
  start(marker: EnrollmentMarker) {
    set({ ready: true, marker });
    return AsyncStorage.setItem(KEY, JSON.stringify({ userId: marker.userId, offset: marker.offset })).catch(() => undefined);
  },
  /** Il benvenuto è stato visto: da qui in poi un rientro è un rientro. */
  seen() {
    if (state.marker?.fresh) set({ ...state, marker: { ...state.marker, fresh: false } });
  },
  /** Spegne il segno: «Continua dopo», percorso finito, uscita dall'account. */
  stop() {
    if (state.marker) set({ ...state, marker: null });
    return AsyncStorage.removeItem(KEY).catch(() => undefined);
  },
};

export const useEnrollment = () => useSyncExternalStore(enrollmentStore.subscribe, enrollmentStore.get);
