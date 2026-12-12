/**
 * Seed di un form sheet aperto da una riga (v2): chi apre fa `set`, il foglio
 * legge con `useSyncExternalStore(store.subscribe, store.get)`.
 */
export type SheetSeedStore<T> = {
  set: (data: T) => void;
  get: () => T | null;
  clear: () => void;
  subscribe: (fn: () => void) => () => void;
};

export function createSheetSeedStore<T>(): SheetSeedStore<T> {
  let data: T | null = null;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((fn) => fn());
  return {
    set(next) {
      data = next;
      emit();
    },
    get: () => data,
    clear() {
      data = null;
      emit();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
  };
}
