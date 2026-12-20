import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { normalize } from '../features/theorySearch/text';

/*
 * Ricerche recenti della teoria (piano 027, fase 4), come «Ricerche recenti» di Airbnb: a campo vuoto le ultime
 * cinque, toccandone una si riscrive. Si salva una ricerca quando se ne apre un risultato o si tocca «Cerca».
 * Sul telefono, per dispositivo.
 */

const KEY = 'reglo.theorySearch.recent.v1';
const MAX = 5;

let items: string[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

void AsyncStorage.getItem(KEY)
  .then((raw) => {
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    if (Array.isArray(parsed) && items.length === 0) {
      items = parsed.filter((x): x is string => typeof x === 'string').slice(0, MAX);
      emit();
    }
  })
  .catch(() => {});

export function rememberSearch(query: string): void {
  const q = query.trim().replace(/\s+/g, ' ');
  if (q.length < 2) return;
  const n = normalize(q);
  const next = [q, ...items.filter((x) => normalize(x) !== n)].slice(0, MAX);
  if (next.join('\n') === items.join('\n')) return;
  save(next);
}

const save = (next: string[]) => {
  items = next;
  emit();
  void AsyncStorage.setItem(KEY, JSON.stringify(items)).catch(() => {});
};

/** La X della riga: toglie una ricerca. */
export function forgetSearch(query: string): void {
  const next = items.filter((x) => x !== query);
  if (next.length !== items.length) save(next);
}

/** «Cancella»: svuota le ricerche recenti. */
export function clearSearches(): void {
  if (items.length > 0) save([]);
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const snapshot = () => items;

export function useRecentSearches(): string[] {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
