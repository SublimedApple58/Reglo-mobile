import { makeMutable } from 'react-native-reanimated';

/**
 * «Prenota una guida» come pannello unico sopra le tab (piano 005, Tiziano 14/12/2026): non è più una rotta.
 * La Home lo apre (`bookingSearch.open()`), il pannello si monta nel livello sopra la tab bar
 * (`BookingSearchHost` nel layout delle tab) e la capsula della Home DIVENTA la prima card.
 *
 * Valori condivisi letti anche dalla capsula della Home, sul thread UI:
 * - `searchProgress`: 0 = capsula, 1 = pannello aperto (la molla del pannello);
 * - `capsuleHidden`: 1 = la card ha preso il posto della capsula, la capsula vera non si disegna.
 *   Si accende dopo il primo fotogramma del pannello e si spegne nello stesso fotogramma in cui la
 *   card, tornata capsula, se ne va: c'è sempre una sola capsula a schermo, mai due e mai nessuna.
 */
export const searchProgress = makeMutable(0);
export const capsuleHidden = makeMutable(0);

// `closing`: la molla di chiusura sta finendo (la coda dura fino a 1,5 × la durata): il pannello non prende più
// tocchi, così la Home risponde subito anche se il pannello si smonta un attimo dopo.
type State = { open: boolean; seq: number; closing: boolean };
let state: State = { open: false, seq: 0, closing: false };
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

export const bookingSearch = {
  get: (): State => state,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  },
  /** Apre il pannello (un'apertura nuova = un pannello nuovo). */
  open() {
    // Doppio tocco sulla capsula: la misura è asincrona e arrivano due `open()`; il secondo non rimonta il pannello.
    if (state.open) return;
    state = { open: true, seq: state.seq + 1, closing: false };
    notify();
  },
  /** Il pannello comincia a richiudersi: da qui i tocchi passano alla Home. */
  closing() {
    if (!state.open || state.closing) return;
    state = { ...state, closing: true };
    notify();
  },
  /** Il pannello ha finito di richiudersi nella capsula: si smonta. */
  closed() {
    if (!state.open) return;
    state = { ...state, open: false, closing: false };
    notify();
  },
  /**
   * Chiusura senza animazione (prenotazione fatta, crediti finiti, settimana piena: un foglio o una
   * festa prendono il posto della ricerca). La capsula torna subito.
   */
  dismiss() {
    capsuleHidden.value = 0;
    searchProgress.value = 0;
    bookingSearch.closed();
  },
};
