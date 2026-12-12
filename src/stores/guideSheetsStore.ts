import { createSheetSeedStore } from './sheetSeedStore';

/**
 * Fogli aperti dalle righe del foglio «Guida» (v2, 12/12/2026, proposta A):
 * niente form tutti aperti, ogni riga apre il suo foglio. Nessuno scrive:
 * «Fatto» riporta il valore nel foglio «Guida», che salva tutto con «Salva»
 * (REG-830). Le azioni (sposta, elimina) invece agiscono subito.
 */
export const lessonTypesStore = createSheetSeedStore<{
  options: Array<{ value: string; label: string }>;
  value: string[];
  editable: boolean;
  onDone: (next: string[]) => void;
}>();

export const lessonNoteStore = createSheetSeedStore<{
  value: string;
  editable: boolean;
  /** Segnaposto del campo (default: quello della guida). Riusato dalle segnalazioni Road. */
  placeholder?: string;
  onDone: (next: string) => void;
}>();

export type LessonAction = { key: string; label: string; danger?: boolean };

/** Foglio d'azione (§2.6): titolo a sinistra, bottoni bordati, il distruttivo per ultimo. */
export const lessonActionsStore = createSheetSeedStore<{
  title: string;
  lead?: string | null;
  actions: LessonAction[];
  onPick: (key: string) => void;
}>();
