import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Flusso unico (10/12/2026) — il segno «iscrizione in corso». Finché c'è,
 * l'app tiene l'allievo fuori dalle tab, in `app/iscrizione`: lì fa i passi dei
 * documenti e, col cancello di REG-865, aspetta che la segreteria approvi il
 * fascicolo («In attesa di conferma»).
 *
 * Sul telefono resta SOLO questo segno (di chi è, quanti passi di «Chi sei» ha
 * fatto per la linea, se sta aspettando l'approvazione, se ha scelto
 * «Continua dopo»): i dati e le foto dei documenti stanno sul server, salvati
 * passo per passo. Lo accendono la registrazione, il primo accesso, la card
 * in home e il cancello; lo spengono l'ingresso nella home e l'uscita dal
 * percorso di chi non ha il cancello.
 */
const KEY = 'reglo.enrollment.v1';

export type EnrollmentMarker = {
  userId: string;
  /** Passi di «Chi sei» già fatti: la linea del secondo tempo parte da qui. */
  offset: number;
  /**
   * Ha visto «In attesa di conferma»: quando il fascicolo viene approvato gli
   * spetta la festa, anche se nel frattempo ha chiuso l'app.
   */
  awaiting?: boolean;
  /** Ha scelto «Continua dopo» (o «Più tardi»): alla riapertura non si riparte dai passi da soli. */
  paused?: boolean;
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

const save = (marker: EnrollmentMarker) =>
  AsyncStorage.setItem(
    KEY,
    JSON.stringify({ userId: marker.userId, offset: marker.offset, awaiting: marker.awaiting === true, paused: marker.paused === true }),
  ).catch(() => undefined);

let hydrating: Promise<void> | null = null;
const hydrate = () => {
  hydrating ??= AsyncStorage.getItem(KEY)
    .then((raw) => {
      const parsed = raw ? (JSON.parse(raw) as Partial<EnrollmentMarker>) : null;
      const marker: EnrollmentMarker | null =
        parsed && typeof parsed.userId === 'string'
          ? {
              userId: parsed.userId,
              offset: typeof parsed.offset === 'number' ? parsed.offset : 0,
              awaiting: parsed.awaiting === true,
              paused: parsed.paused === true,
            }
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
  /**
   * Accende il segno (e lo salva: vale anche dopo aver chiuso l'app). Per lo
   * stesso allievo tiene quello che già si sapeva (la linea, l'attesa).
   */
  start(marker: EnrollmentMarker) {
    const prev = state.marker?.userId === marker.userId ? state.marker : null;
    const next: EnrollmentMarker = {
      ...marker,
      offset: marker.offset || prev?.offset || 0,
      awaiting: marker.awaiting ?? prev?.awaiting,
      paused: marker.paused ?? prev?.paused,
    };
    set({ ready: true, marker: next });
    return save(next);
  },
  /** Aggiorna il segno che c'è (attesa, pausa, modalità già consumate). */
  patch(patch: Partial<Omit<EnrollmentMarker, 'userId'>>) {
    if (!state.marker) return Promise.resolve();
    const next = { ...state.marker, ...patch };
    set({ ...state, marker: next });
    return save(next);
  },
  /** Spegne il segno: si entra nella home. */
  stop() {
    if (state.marker) set({ ...state, marker: null });
    return AsyncStorage.removeItem(KEY).catch(() => undefined);
  },
};

export const useEnrollment = () => useSyncExternalStore(enrollmentStore.subscribe, enrollmentStore.get);
