import type { AutoscuolaAppointmentWithRelations, AutoscuolaSettings, RoadStudentItem } from '../types/regloApi';

/** Le impostazioni dell'autoscuola che decidono se una guida è «da pagare». */
export type StudentPaymentsSettings = Pick<
  AutoscuolaSettings,
  'autoPaymentsEnabled' | 'lessonCreditFlowEnabled' | 'lessonCreditsRequired'
>;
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
   * REG-825: il foglio «Guida» unico della scheda allievo. Titolo = data e ora,
   * in cima il percorso Road, poi presenza, pagamento, pagellino, nota e tipo:
   * tutto resta in attesa e si scrive con un solo «Salva» (REG-830). Senza `guide` il foglio è «Dettagli guida»
   * dell'agenda (pagellino, nota, tipo).
   */
  guide?: {
    /** v2 (12/12/2026, proposta A): il giorno corto, «Mer 4 nov». */
    title: string;
    /** v2: l'orario e la durata, «18:59 – 19:29 · 30 min» (o «Esame», «Guida di gruppo»). */
    subtitle?: string | null;
    /** Riga «Altre azioni» (sposta, elimina) che apre il foglio d'azione. */
    actions?: boolean;
    /** Sessione Road della guida: la riga in cima apre «Percorso Road». */
    road?: { item: RoadStudentItem; onOpen: () => void } | null;
    /** Riga «Pagamento»: impostazioni dell'autoscuola e permesso di chi guarda. */
    payment?: { settings: StudentPaymentsSettings | null; canManage: boolean } | null;
    /** Esame: riga «Esito» con «Registra esito». `label` null = da registrare. */
    exam?: { label: string | null; ink?: string | null; onRecord?: (() => void) | null } | null;
    /** Pagamento scritto (risposta del BE): il registro Pagamenti sotto si aggiorna senza rileggere. */
    onPaymentWritten?: (res: { manualPaymentStatus: string | null; paymentEvent?: import('../types/regloApi').PaymentHistoryEvent | null }) => void;
    /** Presenza o pagamento scritti: chi ha aperto rilegge. */
    onChanged?: () => void | Promise<void>;
    /**
     * v2 (13/12/2026): il foglio aperto dal blocco dell'Agenda. È lo stesso
     * foglio «Guida» della scheda allievo (un solo posto per guida, REG-828),
     * con in più ciò che serve solo lì: chi è l'allievo (scheda, chiama,
     * WhatsApp), istruttore, veicolo, luogo e durata che si cambiano dai loro
     * fogli, il giro e «Avvia con Road», «Scambia».
     */
    agenda?: AgendaGuideExtras | null;
  };
  /**
   * REG-828: il pagellino in un foglio a parte, aperto dal foglio «Guida»
   * (`lesson-pagellino`, store `lessonPagellinoStore`). Stesso aspetto del
   * pagellino di Road (solo le voci, titolo «Pagellino»), ma senza la coda
   * offline di Road.
   */
  pagellinoOnly?: {
    subtitle: string;
    /** Titolo del foglio (posto di una guida di gruppo: «Pagellino di Federico»); di default «Pagellino». */
    title?: string;
    /**
     * REG-830: il foglio non scrive. Parte dai voti in attesa nel foglio
     * «Guida» (`draft`) e con «Fatto» glieli riporta: li salva il suo «Salva».
     */
    draft?: { scores: Record<string, number>; legacyNa: Record<string, boolean> };
    onDone?: (next: { scores: Record<string, number>; legacyNa: Record<string, boolean> }) => void;
  };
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

export type AgendaGuideExtras = {
  student: { id: string; name: string; phone: string | null };
  onOpenStudent: () => void;
  /** `null` = in sola lettura (titolare puro). */
  onPickInstructor?: (() => void) | null;
  /** Auto: il picker del veicolo; moto: il foglio «Veicoli». */
  onPickVehicle?: (() => void) | null;
  location: { name: string; address: string | null; onPick?: (() => void) | null };
  /** Inizio della guida: si sposta dal selettore dell'ora (stessi permessi della durata). */
  time?: { label: string; onPick?: (() => void) | null };
  duration: { label: string; onPick?: (() => void) | null };
  /** Guida moto: birilli o strada (sola lettura, si imposta dal web). */
  motoType?: { label: string; hint: string } | null;
  /** Road acceso: il percorso della guida, se c'è una sessione chiusa. */
  roadEnabled: boolean;
  /** La guida che Road può avviare adesso: il giro in cima e «Avvia con Road» in fondo. */
  roadPlan?: { appointmentId: string; studentId: string | null; studentName: string | null; durationMin: number } | null;
  onStartRoad?: (() => void) | null;
  /** Azioni in più nel foglio «Altre azioni» (es. «Scambia guida»). */
  extraActions?: Array<{ key: string; label: string; run: () => void }>;
  /** Il foglio si è chiuso. */
  onClosed?: () => void;
};

export type LessonDetailsStore = {
  set(data: LessonDetailsData): void;
  get(): LessonDetailsData | null;
  patchExam(lessonId: string, exam: NonNullable<NonNullable<LessonDetailsData['guide']>['exam']>): void;
  clear(): void;
  subscribe(fn: () => void): () => void;
};

function createStore(): LessonDetailsStore {
  let _data: LessonDetailsData | null = null;
  const _listeners = new Set<() => void>();
  return {
    set(data) {
      _data = data;
      _listeners.forEach((fn) => fn());
    },
    get() {
      return _data;
    },
    /** Aggiorna la riga «Esito» dell'esame a foglio aperto (dopo «Registra esito»). */
    patchExam(lessonId, exam) {
      if (!_data?.guide || _data.lesson.id !== lessonId) return;
      _data = { ..._data, guide: { ..._data.guide, exam } };
      _listeners.forEach((fn) => fn());
    },
    clear() {
      _data = null;
      _listeners.forEach((fn) => fn());
    },
    subscribe(fn) {
      _listeners.add(fn);
      return () => {
        _listeners.delete(fn);
      };
    },
  };
}

export const lessonDetailsStore = createStore();
/** REG-828: il foglio «Pagellino» aperto SOPRA il foglio «Guida» ha il suo store (due fogli vivi insieme). */
export const lessonPagellinoStore = createStore();

/**
 * La copia di un foglio aperto (13/12/2026). Lo stesso foglio «Guida» può
 * stare due volte nella pila (Agenda → scheda allievo → un'altra guida): la
 * copia prende i dati all'apertura e accetta solo gli aggiornamenti della SUA
 * guida; alla chiusura svuota lo store comune solo se contiene ancora i suoi
 * dati. Così il foglio di sotto non si svuota quando si chiude quello sopra.
 */
export function instanceLessonDetailsStore(shared: LessonDetailsStore): LessonDetailsStore & { dispose(): void } {
  let data = shared.get();
  const listeners = new Set<() => void>();
  const unsub = shared.subscribe(() => {
    const next = shared.get();
    // Piano 020 fase 7c: nel pagellino di gruppo di Road il tocco su un altro volto cambia allievo nello STESSO
    // foglio (`onPickPerson`): la copia lo segue. Ogni altra guida diversa resta fuori (REG-828).
    const groupSwitch = !!(next && data?.road?.onPickPerson && next.road?.onPickPerson);
    if (!next || (data && next.lesson.id !== data.lesson.id && !groupSwitch)) return;
    data = next;
    listeners.forEach((fn) => fn());
  });
  return {
    set(next) {
      data = next;
      shared.set(next);
    },
    get: () => data,
    patchExam(lessonId, exam) {
      if (shared.get()?.lesson.id === lessonId) shared.patchExam(lessonId, exam);
      else if (data?.lesson.id === lessonId && data.guide) {
        data = { ...data, guide: { ...data.guide, exam } };
        listeners.forEach((fn) => fn());
      }
    },
    clear() {
      if (shared.get() === data) shared.clear();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    dispose: unsub,
  };
}
