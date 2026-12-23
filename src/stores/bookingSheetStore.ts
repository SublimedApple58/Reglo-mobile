/**
 * Drives the native `home/new-booking` modal route — the instructor's full
 * "Nuova prenotazione" flow (single + multi booking, location pick/create).
 * The parent (IstruttoreHomeScreen) seeds the available data; the route owns the
 * form + the regloApi create calls. After a create succeeds it calls `onApplied`
 * (parent refreshes its agenda from the BE), then `onDone` (success toast).
 */
export type BookingStudentOption = { value: string; label: string; subtitle: string | null; licenseCategory?: string | null; transmission?: string | null; defaultLocationId?: string | null; defaultLocationName?: string | null; /** REG-705: luoghi dell'allievo (vuoto = tutti). */ locationIds?: string[]; assignedInstructorId?: string | null };

/** Allievo suggerito in «Con chi guidi?» (REG-671), col motivo in una frase. */
export type BookingSuggestion = { id: string; reason: string };

export type BookingSheetData = {
  canBook: boolean;
  vehiclesEnabled: boolean;
  availabilityWeeks: number;
  instructorId: string;
  /** ISO string of the day the sheet opens on. */
  initialDate: string;
  /**
   * Quick-book only: preset start (minutes from midnight) from the released
   * scrub position. When set, the form seeds the start time to it instead of
   * the current clock time. Undefined for the FAB "Nuova prenotazione" flow.
   */
  presetStartMinutes?: number;
  durations: number[];
  defaultDuration: number;
  /**
   * REG-671 (agenda → Guida): allievo scelto nel foglio «Con chi guidi?»,
   * suggeriti col motivo, fascia fuori disponibilità (frase grigia nel
   * riepilogo) e, per il titolare, gli istruttori fra cui scegliere.
   */
  presetStudentId?: string;
  suggestions?: BookingSuggestion[];
  outsideAvailability?: boolean;
  instructorOptions?: { id: string; name: string }[];
  /**
   * REG-794: guida creata nella colonna di un istruttore (giorno della scuola):
   * resta a lui anche se l'allievo scelto è assegnato a un altro istruttore.
   */
  instructorFromColumn?: boolean;
  /**
   * REG-794: nome dell'istruttore quando la guida è di un collega (colonna o
   * settimana di un altro): il primo foglio chiede «Con chi guida Marco?».
   */
  columnInstructorName?: string | null;
  /** '' when no vehicle / vehicles disabled. */
  defaultVehicleId: string;
  /** `color` (REG-639): l'auto 3D in testa al foglio è nel colore del veicolo. */
  vehicles: { id: string; name: string; licenseCategory?: string | null; transmission?: string | null; color?: string | null }[];
  /**
   * Global follow-car rule per moto category (derived from the company's single
   * global toggle; a moto category is present+enabled when the rule is on).
   */
  followCarRules?: Partial<Record<string, { enabled: boolean }>>;
  studentOptions: BookingStudentOption[];
  defaultLocation: { id: string; name: string; address: string | null } | null;
  /** Keys `${y}-${m}-${d}` of days with bookings, for the calendar dots. */
  bookedDateKeys: string[];
  /**
   * Non-optimistic flow: the route does the network create call, awaits it, then
   * calls `onApplied()` so the parent refreshes its agenda from the BE, then
   * `onDone(message)` to show the toast, then dismisses. No provisional rows.
   */
  onApplied: () => Promise<void>;
  onDone: (message: string) => void;
};

let _data: BookingSheetData | null = null;
const _listeners = new Set<() => void>();

export const bookingSheetStore = {
  set(data: BookingSheetData) {
    _data = data;
    _listeners.forEach((fn) => fn());
  },
  /**
   * Riga «Ora»/«Durata» del foglio rapido: nuovo orario della bozza per
   * «Con chi guidi?» (sottotitolo) e per un nuovo allievo scelto da lì.
   * Restituisce il nuovo oggetto: il foglio che l'ha cambiato non si azzera.
   */
  retime(startMin: number, durMin: number): BookingSheetData | null {
    if (!_data) return null;
    _data = { ..._data, presetStartMinutes: startMin, defaultDuration: durMin };
    _listeners.forEach((fn) => fn());
    return _data;
  },
  get(): BookingSheetData | null {
    return _data;
  },
  clear() {
    _data = null;
    _listeners.forEach((fn) => fn());
  },
  subscribe(fn: () => void) {
    _listeners.add(fn);
    return () => {
      _listeners.delete(fn);
    };
  },
};
