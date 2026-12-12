import { createSheetSeedStore } from './sheetSeedStore';

/**
 * Foglio «Tipo» di una segnalazione (v2, 12/12/2026): si apre dalla riga
 * «Tipo» del foglio «Segnalazione» di una guida finita. Il tocco su un tipo lo
 * riporta a chi l'ha aperto (che lo salva, come ogni modifica di quel foglio).
 */
export const roadKindStore = createSheetSeedStore<{
  value: string | null;
  onPick: (kind: string) => void;
}>();
