import type { CancelledBlock } from '../owner/cancelledLessons';

/**
 * Piano titolare/001 fase 7: il foglio «Guide annullate» (`home/cancelled-lessons`) riceve dall'Agenda come aprire
 * «Nuova guida» già sullo slot liberato (stesso istruttore e orario: «Assegna sostituto» del web) e cosa
 * ricaricare dopo un'azione. Seed-and-callback come gli altri fogli della Home.
 */
export type CancelledLessonsData = {
  onAssign: (block: CancelledBlock) => void;
  onChanged: () => void;
};

let _data: CancelledLessonsData | null = null;

export const cancelledLessonsStore = {
  set(data: CancelledLessonsData) {
    _data = data;
  },
  get(): CancelledLessonsData | null {
    return _data;
  },
};

/** Il foglio «Nota del giorno» (`home/day-note`): la data (YYYY-MM-DD) e il testo di oggi. */
export type DayNoteData = { date: string; text: string; onSaved: () => void };

let _note: DayNoteData | null = null;

export const dayNoteStore = {
  set(data: DayNoteData) {
    _note = data;
  },
  get(): DayNoteData | null {
    return _note;
  },
};
