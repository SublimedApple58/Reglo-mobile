import type { BirthPlace } from '../fascicolo/taxCard';

/**
 * REG-853 — il foglio «Luogo di nascita» (`home/fascicolo-luogo`), aperto dalla
 * riga «A» del passo della tessera. Chi lo apre semina la data di nascita
 * (sceglie i comuni validi quel giorno) e la callback; il tocco su una riga
 * richiama `onPick` e chiude. Stesso schema di `countryPickerStore`.
 */
/**
 * Cosa si cerca (piano 009, anteprima 12: stesso foglio per tre campi):
 * `birth` = comuni validi alla data di nascita e stati (default),
 * `residence` = comuni di oggi (residenza), `citizenship` = «Italiana» e gli
 * stati (il codice è l'ISO a tre lettere).
 */
export type PlacePickerKind = 'birth' | 'residence' | 'citizenship';

export type BirthPlacePickerData = {
  kind?: PlacePickerKind;
  birthDate: string | null;
  selectedCode: string | null;
  onPick: (place: BirthPlace) => void;
};

let _data: BirthPlacePickerData | null = null;
const _listeners = new Set<() => void>();

export const birthPlacePickerStore = {
  set(data: BirthPlacePickerData) {
    _data = data;
    _listeners.forEach((fn) => fn());
  },
  get(): BirthPlacePickerData | null {
    return _data;
  },
  subscribe(fn: () => void) {
    _listeners.add(fn);
    return () => {
      _listeners.delete(fn);
    };
  },
};
