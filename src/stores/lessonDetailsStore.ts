import type { AutoscuolaAppointmentWithRelations } from '../types/regloApi';
import type { ManageLessonDetailsPayload } from './manageLessonStore';

/**
 * Drives the `manage-lesson-details` sub-sheet (registered in the home AND
 * notes stacks). Store DEDICATO: prima il foglio leggeva manageLessonStore e
 * il seed "minimale" dello storico allievo (StudentNotesDetailScreen)
 * SOVRASCRIVEVA lo snapshot completo mentre ManageLessonScreen era ancora
 * montata sotto → re-render con menuOptions undefined → crash (2026-08-05).
 * Con lo store separato i due fogli non possono più pestarsi i dati.
 */
export type LessonDetailsData = {
  lesson: AutoscuolaAppointmentWithRelations;
  /** Mostra il selettore Esito (solo storico allievo). */
  showEsito?: boolean;
  isDetailsEditable: boolean;
  /** Save tipo/pagellino/note (+esito). Returns true on success. */
  onSaveDetails: (payload: ManageLessonDetailsPayload) => Promise<boolean>;
  /** REG-727: il pagellino si è salvato da solo; alla chiusura chi ha aperto rilegge. */
  onEvaluationAutosaved?: () => void;
  /**
   * REG-638 Reglo Road: il foglio aperto da Road mostra SOLO il pagellino
   * (titolo «Pagellino», niente tipo/esito/note) con CTA nera.
   */
  road?: {
    subtitle: string;
    /** Chip «Resti in Road: il percorso continua» (guida ancora in corso). */
    showStayChip: boolean;
    /**
     * REG-801: pagellino per allievo nelle guide di gruppo. In testa la riga dei
     * volti; un tocco passa all'altro allievo senza chiudere il foglio (quello
     * che si stava compilando si salva da solo).
     */
    people?: Array<{ studentId: string; name: string; sub?: string | null }>;
    personId?: string;
    onPickPerson?: (studentId: string) => void;
  };
};

let _data: LessonDetailsData | null = null;
const _listeners = new Set<() => void>();

export const lessonDetailsStore = {
  set(data: LessonDetailsData) {
    _data = data;
    _listeners.forEach((fn) => fn());
  },
  get(): LessonDetailsData | null {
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
