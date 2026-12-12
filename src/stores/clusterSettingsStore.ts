// Published by ClusterSettingsScreen ("Il mio gruppo") for its form sheets
// (notes/booking-rules, notes/limits, notes/extras): current values, defaults and
// onSave(patch). Each sheet keeps a local draft and persists it via onSave.

export type ClusterCompanyDefaults = {
  bookingSlotDurations: number[];
  roundedHoursOnly: boolean;
  appBookingActors: string;
  instructorBookingMode: string;
  swapEnabled: boolean;
  studentCancellationEnabled: boolean;
  bookingCutoffEnabled: boolean;
  bookingCutoffTime: string;
  weeklyBookingLimitEnabled: boolean;
  weeklyBookingLimit: number;
  weeklyBookingLimitUnit?: 'lessons' | 'minutes';
  weeklyBookingLimitMinutes?: number;
  weeklyAbsenceEnabled: boolean;
  restrictedTimeRangeEnabled: boolean;
  restrictedTimeRangeStart: string;
  restrictedTimeRangeEnd: string;
};

/**
 * Valori del gruppo che i fogli modificano. I fogli lavorano su una bozza loro
 * e la passano a `onSave(patch)`: lo stato di «Il mio gruppo» cambia SOLO a
 * salvataggio riuscito (12/12/2026: prima i fogli scrivevano subito nello
 * stato della pagina, così uscendo senza salvare il riepilogo mentiva e il
 * «Salva» di un altro foglio salvava anche quei cambi lasciati a metà).
 */
export type ClusterValues = {
  bookingSlotDurations: number[];
  roundedHoursOnly: boolean;
  instructorBookingMode: string | undefined;
  bookingCutoffEnabled: boolean | undefined;
  bookingCutoffTime: string | undefined;
  weeklyLimitEnabled: boolean | undefined;
  weeklyLimit: number | undefined;
  // REG-782 / REG-840: limite a guide o a ore; l'unità è dell'autoscuola.
  weeklyLimitMinutes: number | undefined;
  restrictedTimeEnabled: boolean | undefined;
  restrictedTimeStart: string | undefined;
  restrictedTimeEnd: string | undefined;
  swapEnabled: boolean | undefined;
  studentCancellationEnabled: boolean | undefined;
  weeklyAbsenceEnabled: boolean | undefined;
};
export type ClusterPatch = Partial<ClusterValues>;

export type ClusterSettingsStoreData = ClusterValues & {
  companyDefaults: ClusterCompanyDefaults;
  // ── Prenotazione guide: «Prenotazione guide» salva da sé e poi riallinea qui ──
  appBookingActors: string | undefined;
  setAppBookingActors: (v: string | undefined) => void;
  // REG-426: override "chi prenota" per bucket percorso patente (moto/auto/pro).
  appBookingActorsByPath: { moto?: string; auto?: string; pro?: string } | undefined;
  setAppBookingActorsByPath: (v: { moto?: string; auto?: string; pro?: string } | undefined) => void;
  /** Riallinea lo stato della pagina dopo un salvataggio fatto da un foglio. */
  apply: (patch: ClusterPatch) => void;
  // ── Shared ──
  openTimePicker: (current: string, onPick: (hhmm: string) => void) => void;
  saving: boolean;
  /** Salva lo stato della pagina con i cambi del foglio; `true` se è andato. */
  onSave: (patch: ClusterPatch) => Promise<boolean>;
};

let _data: ClusterSettingsStoreData | null = null;
const _listeners = new Set<() => void>();

export const clusterSettingsStore = {
  set(data: ClusterSettingsStoreData) {
    _data = data;
    _listeners.forEach((fn) => fn());
  },
  get(): ClusterSettingsStoreData | null {
    return _data;
  },
  subscribe(fn: () => void) {
    _listeners.add(fn);
    return () => { _listeners.delete(fn); };
  },
};
