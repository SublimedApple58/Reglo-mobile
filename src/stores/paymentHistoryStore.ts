import type { PaymentHistoryEvent } from '../types/regloApi';

/**
 * Seed del foglio «Pagamento», aperto dalla riga «Pagamento» del foglio
 * «Guida» (v2, 12/12/2026): lo stato, il comando che lo cambia (mette in
 * attesa, salva il «Salva» del foglio «Guida», REG-830) e lo storico di chi
 * ha segnato pagata / da pagare e quando.
 */
export type PaymentHistoryData = {
  events: PaymentHistoryEvent[];
  status?: string;
  statusTodo?: boolean;
  statusSub?: string | null;
  action?: { label: string; primary: boolean; onPress: () => void } | null;
};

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
