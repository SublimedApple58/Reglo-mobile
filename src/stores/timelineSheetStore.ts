/**
 * Chi apre il foglio «Il tuo percorso» / «Tappe di …» (piano allievi/005). I DATI non passano di qui: il foglio li
 * legge dalla stessa query in cache (allievo o staff), così si aggiorna da solo. Qui solo il contesto.
 */
type TimelineSheetData = {
  viewer: 'student' | 'staff';
  studentId?: string | null;
  title: string;
  /** Staff: apre il foglio guida di quell'appuntamento (lo stesso di «Storico guide»); false se non c'è. */
  openLesson?: (appointmentId: string) => boolean;
  /** Staff: la guida c'è nella scheda? Senza, la riga non ha il chevron (non si propone ciò che non si apre). */
  hasLesson?: (appointmentId: string) => boolean;
};

let _data: TimelineSheetData | null = null;
const _listeners = new Set<() => void>();

export const timelineSheetStore = {
  set(data: TimelineSheetData) {
    _data = data;
    _listeners.forEach((fn) => fn());
  },
  get(): TimelineSheetData | null {
    return _data;
  },
  subscribe(fn: () => void) {
    _listeners.add(fn);
    return () => {
      _listeners.delete(fn);
    };
  },
};
