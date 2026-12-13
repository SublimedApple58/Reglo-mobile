import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

/**
 * Tab «Guide» dell'allievo (tavola 82, 13/12/2026): quali guide fatte hanno un
 * pagellino o una nota che l'allievo non ha ancora aperto. Sono quelle col
 * puntino lime (sulla riga e sulla capsula «Fatte», come il puntino su
 * «Messaggi» di Airbnb); il puntino sparisce quando apre la guida.
 *
 * Salvato sul telefono per utente. Al primo avvio tutto ciò che c'è già conta
 * come visto (`baseline`): il puntino è per ciò che arriva dopo, non una pioggia
 * di puntini sullo storico.
 */
const KEY = (userId: string) => `guide.seenPagellino.${userId}`;
const KEEP = 400;

type State = { userId: string | null; loaded: boolean; known: boolean; seen: Set<string> };
let state: State = { userId: null, loaded: false, known: false, seen: new Set() };
let version = 0;
const listeners = new Set<() => void>();
const emit = () => {
  version += 1;
  listeners.forEach((l) => l());
};
const save = () => {
  if (!state.userId) return;
  AsyncStorage.setItem(KEY(state.userId), JSON.stringify([...state.seen].slice(-KEEP))).catch(() => undefined);
};

export const guideSeenStore = {
  /** Carica lo stato dell'utente (una volta per utente). */
  load(userId: string) {
    if (state.userId === userId) return;
    state = { userId, loaded: false, known: false, seen: new Set() };
    AsyncStorage.getItem(KEY(userId))
      .then((v) => {
        if (state.userId !== userId) return;
        const list = v ? (JSON.parse(v) as unknown) : null;
        const ids = Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
        state = { userId, loaded: true, known: Array.isArray(list), seen: new Set([...ids, ...state.seen]) };
        emit();
      })
      .catch(() => {
        if (state.userId !== userId) return;
        state = { ...state, loaded: true };
        emit();
      });
  },
  /** Primo avvio: le guide che ci sono già contano come viste. */
  baseline(ids: string[]) {
    if (!state.loaded || state.known) return;
    ids.forEach((id) => state.seen.add(id));
    state = { ...state, known: true };
    save();
    emit();
  },
  isNew(id: string) {
    return state.loaded && state.known && !state.seen.has(id);
  },
  markSeen(id: string) {
    if (state.seen.has(id)) return;
    state.seen.add(id);
    save();
    emit();
  },
  ready() {
    return state.loaded;
  },
};

/** Si ridisegna quando cambia qualcosa (caricamento, guida aperta). */
export function useGuideSeenVersion() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
  );
}
