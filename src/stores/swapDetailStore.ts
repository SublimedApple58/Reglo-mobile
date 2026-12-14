import type { AutoscuolaSwapOfferWithDetails } from '../types/regloApi';

/**
 * REG-790: esito di «Prendi la guida» nel riepilogo. `taken` → quadratino e
 * chiusura; `error` → messaggio nel foglio; `leave` → il foglio si chiude e poi
 * gira `after` (es. il foglio dei crediti).
 */
export type SwapTakeResult =
  | { status: 'taken' }
  | { status: 'error'; message: string }
  | { status: 'leave'; after: () => void };

type SwapDetailData = {
  offer: AutoscuolaSwapOfferWithDetails;
  onAccept?: (offerId: string) => Promise<SwapTakeResult>;
};

let _data: SwapDetailData | null = null;
const _listeners = new Set<() => void>();

export const swapDetailStore = {
  set(data: SwapDetailData) {
    _data = data;
    _listeners.forEach((fn) => fn());
  },
  get(): SwapDetailData | null {
    return _data;
  },
  clear() {
    _data = null;
  },
  subscribe(fn: () => void) {
    _listeners.add(fn);
    return () => { _listeners.delete(fn); };
  },
};
