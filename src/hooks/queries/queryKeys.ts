// Centralized query key factory + staleTime constants for TanStack Query.
// Keys are scoped by companyId to avoid cross-company cache collisions.

export const STALE_TIMES = {
  /** Settings change rarely — 15 min */
  settings: 15 * 60 * 1000,
  /** Booking options tied to cluster settings — 10 min */
  bookingOptions: 10 * 60 * 1000,
  /** Appointments can change — keep 2 min */
  appointments: 2 * 60 * 1000,
  /** Calendar availability dots — 5 min */
  dateAvailability: 5 * 60 * 1000,
  /** Active booking flow — must be fresh — 30 sec */
  availableSlots: 30 * 1000,
  /** Holidays almost never change — 1 hour */
  holidays: 60 * 60 * 1000,
  /** Agenda bootstrap (instructor) — 2 min */
  agendaBootstrap: 2 * 60 * 1000,
  /** Instructor cluster settings — 15 min */
  instructorSettings: 15 * 60 * 1000,
  /** Instructor blocks — 5 min */
  instructorBlocks: 5 * 60 * 1000,
  /** Driving locations change rarely — 15 min */
  locations: 15 * 60 * 1000,
  /** Vehicles of the school — 5 min (persisted: the page opens with them, piano 006) */
  vehicles: 5 * 60 * 1000,
  /** Evaluation sheet config (voci del pagellino) — 15 min */
  evaluationSheet: 15 * 60 * 1000,
  /** Instructor driving hours — 5 min */
  instructorHours: 5 * 60 * 1000,
  /** Instructor availability (base schedule / overrides / published weeks) — 5 min */
  availability: 5 * 60 * 1000,
  /**
   * Student phase / theory exam date — 30 sec.
   * The phase can change as soon as the owner clicks "Assegna quiz" /
   * "Cambia fase" in the web app, so we keep it short and let the
   * focusManager + refetchOnMount catch the change quickly. For
   * AWAITING students the hook also polls every 30 sec while they wait
   * on the activation screen.
   */
  studentPhase: 30 * 1000,
  /** Fascicolo dell'allievo (REG-862) — 30 sec, come la fase. */
  studentDossier: 30 * 1000,
  /** Timeline «Il tuo percorso» (piano allievi/005): le tappe cambiano di rado — 2 min. */
  timeline: 2 * 60 * 1000,
} as const;

export const queryKeys = {
  studentDossier: (companyId: string | null) => ['student-dossier', companyId] as const,

  /** «Il tuo percorso» dell'allievo; la fase nella chiave così i dati finti di sviluppo seguono la fase. */
  timelineMe: (companyId: string | null, phase: string) => ['timeline', 'me', companyId, phase] as const,
  /** Le tappe di un allievo viste dallo staff (dettaglio allievo, sezione «Tappe»). */
  timelineStudent: (companyId: string | null, studentId: string | null) => ['timeline', 'student', companyId, studentId] as const,

  appointments: (companyId: string | null, params?: Record<string, unknown>) =>
    ['appointments', companyId, params] as const,

  agendaBootstrap: (companyId: string | null, params?: Record<string, unknown>) =>
    ['agenda-bootstrap', companyId, params] as const,

  autoscuolaSettings: (companyId: string | null) =>
    ['autoscuola-settings', companyId] as const,

  evaluationSheet: (companyId: string | null) =>
    ['evaluation-sheet', companyId] as const,

  bookingOptions: (companyId: string | null, studentId: string | null) =>
    ['booking-options', companyId, studentId] as const,

  availableSlots: (companyId: string | null, params?: Record<string, unknown>) =>
    ['available-slots', companyId, params] as const,

  dateAvailability: (companyId: string | null, params?: Record<string, unknown>) =>
    ['date-availability', companyId, params] as const,

  holidays: (companyId: string | null, params?: Record<string, unknown>) =>
    ['holidays', companyId, params] as const,

  instructorSettings: (companyId: string | null) =>
    ['instructor-settings', companyId] as const,

  /** Tab «Allievi» (riassunti per allievo, `useStudentsTab`). */
  studentsTab: (companyId: string | null, instructorId: string | null) =>
    ['students-tab', companyId, instructorId] as const,

  instructorBlocks: (companyId: string | null, params?: Record<string, unknown>) =>
    ['instructor-blocks', companyId, params] as const,

  locations: (companyId: string | null) =>
    ['locations', companyId] as const,

  vehicles: (companyId: string | null) =>
    ['vehicles', companyId] as const,

  instructorHours: (companyId: string | null, params?: Record<string, unknown>) =>
    ['instructor-hours', companyId, params] as const,

  /** Piano titolare/001 fase 2: elenco istruttori e la loro panoramica (email, malattie, ferie). */
  instructors: (companyId: string | null) => ['instructors', companyId] as const,
  instructorsOverview: (companyId: string | null) => ['instructors-overview', companyId] as const,
  teamHours: (companyId: string | null, params?: Record<string, unknown>) =>
    ['team-hours', companyId, params] as const,
  /** Fase 3: l'allievo visto dal titolare e il bootstrap della lista Allievi (cancellazioni tardive, quiz…). */
  studentOwner: (companyId: string | null, studentId: string | null) => ['student-owner', companyId, studentId] as const,
  studentsBootstrap: (companyId: string | null) => ['students-bootstrap', companyId] as const,
  /** Fase 4: quante persone riceverebbero un comunicato, per destinatario (dry-run, niente invio). */
  broadcastAudience: (companyId: string | null) => ['broadcast-audience', companyId] as const,
  companyStaff: (companyId: string | null) => ['company-staff', companyId] as const,
  companyPlan: (companyId: string | null) => ['company-plan', companyId] as const,
  salaQuiz: (companyId: string | null) => ['sala-quiz', companyId] as const,
  voiceOverview: (companyId: string | null) => ['voice-overview', companyId] as const,
  voiceCalls: (companyId: string | null) => ['voice-calls', companyId] as const,

  studentPhase: (companyId: string | null) =>
    ['student-phase', companyId] as const,

  // ── Instructor availability editor ──
  /** REG-802: disponibilità a fasce dell'allievo (le sue). */
  studentAvailability: (companyId: string | null) => ['student-availability', companyId] as const,
  /** REG-1004: presenti di una lezione teorica (staff). */
  theoryAttendance: (companyId: string | null, blockId: string | null) => ['theory-attendance', companyId, blockId] as const,
  /** REG-1004: lezioni di teoria seguite da un allievo (scheda allievo dello staff). */
  studentTheoryLessons: (companyId: string | null, studentId: string | null) =>
    ['student-theory-lessons', companyId, studentId] as const,
  /** REG-1004: le lezioni di teoria dell'allievo (Profilo). */
  myTheoryLessons: (companyId: string | null) => ['my-theory-lessons', companyId] as const,

  defaultAvailability: (companyId: string | null, instructorId: string | null) =>
    ['default-availability', companyId, instructorId] as const,

  dailyOverrides: (companyId: string | null, instructorId: string | null) =>
    ['daily-overrides', companyId, instructorId] as const,

  publishedWeeks: (companyId: string | null, instructorId: string | null, params?: Record<string, unknown>) =>
    ['published-weeks', companyId, instructorId, params] as const,

  // `v2` (REG-799): da «ogni settimana a sé»; le righe persistite prima
  // contenevano giorni ereditati dalla settimana prima e non vanno riusate.
  publicationWeek: (companyId: string | null, instructorId: string | null, weekStart: string) =>
    ['publication-week', companyId, instructorId, weekStart, 'v2'] as const,

  // ── REG-794: disponibilità di un istruttore per conto del titolare ──
  instructorAvailabilityMode: (companyId: string | null, instructorId: string | null) =>
    ['instructor-availability-mode', companyId, instructorId] as const,

  /** Malattie e ferie (blocchi raggruppati in periodi); `null` = tutta la scuola. */
  instructorAbsences: (companyId: string | null, instructorId: string | null) =>
    ['instructor-absences', companyId, instructorId] as const,

  // ── Giorno della scuola (REG-794): disponibilità di tutti gli istruttori, per settimana ──
  schoolAvailability: (companyId: string | null, weekStart: string) =>
    ['school-availability', companyId, weekStart] as const,
} as const;
