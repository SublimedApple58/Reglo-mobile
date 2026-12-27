import type { AttendanceStudent } from '../utils/theoryAttendance';

/**
 * Drives the native `home/block-slot` formSheet — the instructor's "Blocca slot"
 * flow. The parent (IstruttoreHomeScreen) seeds the day + instructor; the route
 * runs `regloApi.createInstructorBlock`, awaits it, then calls `onApplied`
 * (parent refreshes its agenda from the BE) and `onDone` (toast). Non-optimistic.
 * Mirrors `sickLeaveSheetStore`.
 */
export type BlockSheetData = {
  /**
   * Quale evento crea il form: 'generic' = Blocca slot (motivo libero) oppure
   * 'theory' = Lezione teorica (reason forzato "theory_lesson", niente motivo,
   * avviso "bloccante"). Default 'generic'. Stesso store/endpoint per entrambi.
   */
  kind?: 'generic' | 'theory';
  /**
   * Se valorizzato, il form è in modalità MODIFICA di quel blocco (PATCH invece
   * di POST, niente ricorrenza). Usato dai tap sui blocchi in agenda.
   */
  blockId?: string;
  /** Seed del motivo (solo generic) e della descrizione in modalità modifica. */
  reason?: string;
  description?: string;
  /** ISO string of the day the sheet opens on. */
  initialDate: string;
  /**
   * Quick-book only: preset start (minutes from midnight) from the released
   * scrub position. When set, the form seeds the start time to it (end = +60').
   * Undefined for the FAB "Blocca slot" flow.
   */
  presetStartMinutes?: number;
  /** Quick-book only: the grid ghost's duration (any length) → seeds the end time.
   * The block keeps the exact ghost duration (NO snap to guide durations). */
  presetDurationMinutes?: number;
  /** The instructor the block belongs to (for scope match). */
  instructorId: string;
  /** REG-671: titolare senza profilo istruttore → sceglie per chi è il blocco. */
  instructorOptions?: { id: string; name: string }[];
  /** REG-794: colonna dell'istruttore nel giorno della scuola → già scelto nel foglio. */
  presetInstructorId?: string;
  /**
   * REG-1004, solo teorica in modifica: gli allievi dell'agenda (già in memoria)
   * per il foglio «Presenti», e se chi guarda può salvarli (titolare su tutte,
   * istruttore sulle sue). Senza permesso la riga mostra solo il numero.
   */
  attendanceStudents?: ReadonlyArray<AttendanceStudent>;
  canEditAttendance?: boolean;
  /** After the create succeeds: refresh the parent's agenda from the BE. */
  onApplied: () => Promise<void>;
  /** Success toast. */
  onDone: (message: string) => void;
};

let _data: BlockSheetData | null = null;
const _listeners = new Set<() => void>();

export const blockSheetStore = {
  set(data: BlockSheetData) {
    _data = data;
    _listeners.forEach((fn) => fn());
  },
  get(): BlockSheetData | null {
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
