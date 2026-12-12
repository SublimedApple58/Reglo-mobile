import type { PaymentHistoryEvent } from '../types/regloApi';

/**
 * Seed del foglio «Pagamento» (storico di chi ha segnato pagata / da pagare e
 * quando), aperto dalla riga «Pagamento» del foglio «Guida» (v2, 12/12/2026):
 * prima era un blocco che si apriva dentro il foglio.
 */
export type PaymentHistoryData = { events: PaymentHistoryEvent[] };

let _data: PaymentHistoryData | null = null;
const _listeners = new Set<() => void>();

export const paymentHistoryStore = {
  set(data: PaymentHistoryData) {
    _data = data;
    _listeners.forEach((fn) => fn());
  },
  get(): PaymentHistoryData | null {
    return _data;
  },
  subscribe(fn: () => void) {
    _listeners.add(fn);
    return () => {
      _listeners.delete(fn);
    };
  },
};
