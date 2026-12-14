import type { AvailableSlot, AutoscuolaInstructor } from '../types/regloApi';
import type { WeeklyLimitWeeks } from '../utils/weeklyLimit';

type CalendarMonth = {
  year: number;
  month: number;
  label: string;
  cells: Date[];
};

export type BookingFlowState = {
  // Interactive state (owned by store)
  step: 1 | 2;
  preferredDate: Date;
  durationMinutes: number;
  selectedLessonTypes: string[];
  selectedInstructorId: string | null;
  selectedSlot: AvailableSlot | null;
  calendarOpen: boolean;
  /**
   * Ricerca a tutto schermo (`booking-search`, piano 004 fase 6): gli orari
   * compaiono nella stessa schermata (`step: 2`), niente foglio «Orari liberi».
   */
  inlineResults?: boolean;

  // Business data (synced from parent)
  slots: AvailableSlot[];
  slotsLoading: boolean;
  loading: boolean;
  /**
   * REG-790: ore di preavviso senza penale (`penaltyCutoffHoursPreset`) solo se
   * l'autoscuola addebita la guida (pagamenti automatici o crediti), come fa il
   * server quando salva `penaltyCutoffAt`. `null` = nessuna penale da dire.
   */
  penaltyCutoffHours?: number | null;
  /** L'allievo può annullare dall'app (`studentCancellationEnabled`). */
  studentCancellationEnabled?: boolean;
  preferredDateAvailable: boolean;
  availableDurations: number[];
  availableLessonTypes: string[];
  canSelectLessonType: boolean;
  canSelectInstructor: boolean;
  isLockedToInstructor: boolean;
  assignedInstructorName: string | null;
  // Raw inputs so the flow can recompute the visible instructor list reactively
  // as the date changes inside the sheet (keys are YYYY-MM-DD, matching the BE).
  instructors: AutoscuolaInstructor[];
  instructorsByDate: Record<string, string[]>;
  availabilityDates: Record<string, boolean>;
  calendarMonths: CalendarMonth[];
  bookingMaxDate: Date;
  bookedDatesSet: Set<string>;
  unavailableDatesSet: Set<string>;
  /** Limite settimanale e settimane piene (`date-availability`): i loro giorni sono spenti. */
  weeklyLimit?: WeeklyLimitWeeks | null;

  // Callbacks
  onSearchSlots: () => void;
  onConfirmBooking: () => void;
  onClose: () => void;
};

let _state: BookingFlowState | null = null;
const _listeners = new Set<() => void>();

const notify = () => _listeners.forEach((fn) => fn());

export const bookingFlowStore = {
  init(state: BookingFlowState) {
    _state = state;
    notify();
  },
  get(): BookingFlowState | null {
    return _state;
  },
  set(partial: Partial<BookingFlowState>) {
    if (!_state) return;
    _state = { ..._state, ...partial };
    notify();
  },
  clear() {
    _state = null;
  },
  subscribe(fn: () => void) {
    _listeners.add(fn);
    return () => { _listeners.delete(fn); };
  },
};
