import {
  AutoscuolaSwapOfferWithDetails,
  AutoscuolaWaitlistOfferWithSlot,
  AutoscuolaAppointmentWithRelations,
  GroupLessonInvite,
} from './regloApi';

export type ConfirmationData = {
  id: string;
  acceptedByName: string;
  appointmentDate: string;
  appointmentTime: string;
  instructorName: string;
  vehicleName: string;
  appointmentType: string;
  /** Quando il compagno l'ha presa (ora della riga in casella). */
  acceptedAt?: string;
};

export type AvailableSlotsData = {
  date: string;
  /** Prenotazione «solo eccezioni»: posti liberi a breve (eccezione ultimo minuto). */
  lastMinute?: boolean;
};

export type HolidayDeclaredData = {
  date: string;
  label?: string;
  appointmentsCancelled: boolean;
  cancelledCount?: number;
};

export type WeeklyAbsenceData = {
  studentId: string;
  studentName: string;
  weekStart: string;
};

export type SickLeaveCancelledData = {
  appointmentId: string;
  instructorName: string;
};

export type AppointmentRescheduledData = {
  appointmentId: string;
  startsAt: string;
  oldStartsAt: string;
  /**
   * REG-604. L'inbox ricostruisce il sottotitolo dal payload, non dal testo
   * del push: senza questi due campi non sa che la riga è un esame e scrive
   * «00:00» quando l'orario non è stato ancora definito.
   * Opzionali: le notifiche già in posta da prima non li hanno.
   */
  isExam?: boolean;
  timeSet?: boolean;
  /** REG-1005: quale esame (solo se `isExam`). */
  examKind?: 'driving' | 'theory';
};

export type AppointmentCancelledData = {
  appointmentId: string;
  startsAt: string;
  instructorName?: string;
  cancellationKind?: string;
  /** REG-604: vedi `AppointmentRescheduledData`. */
  isExam?: boolean;
  timeSet?: boolean;
  /** REG-1005: quale esame (solo se `isExam`). */
  examKind?: 'driving' | 'theory';
};

/**
 * REG-604: esame fissato, o con l'orario appena definito.
 *
 * Un solo kind per i due casi — per l'allievo sono la stessa categoria
 * («notizie sul tuo esame») e il titolo del push li distingue già. `reason`
 * serve all'inbox per scegliere il sottotitolo.
 */
export type ExamScheduledData = {
  appointmentId?: string;
  startsAt: string;
  timeSet?: boolean;
  reason?: 'created' | 'time_set';
  /** REG-1005: quale esame. Assente (backend o posta di prima) = guida. */
  examKind?: 'driving' | 'theory';
};

/**
 * REG-1005 (D5) — esame respinto: push all'allievo al primo «Respinto».
 * Nel recupero dal server solo con `?supports=exam_failed`. Il tocco apre il
 * dettaglio dell'esame.
 */
export type ExamFailedData = {
  appointmentId: string;
  examKind?: 'driving' | 'theory';
  startsAt: string;
  attempt?: number;
};

/**
 * REG-758 — lo staff (o l'assistente vocale) ha fissato una o più guide
 * all'allievo. Il backend raggruppa le guide fissate di fila in un avviso solo:
 * `count` dice quante, `startsAt` è la prima per orario.
 */
export type AppointmentCreatedData = {
  appointmentId: string;
  appointmentIds?: string[];
  startsAt: string;
  count: number;
  isGroupLesson?: boolean;
};

/**
 * REG-742 — un allievo dell'istruttore si è preso una guida (app, posto
 * liberato o iscrizione a una guida di gruppo). Solo per l'istruttore della
 * guida, e solo se l'autoscuola ha acceso la riga «Nuova prenotazione».
 */
export type StudentBookedData = {
  appointmentId: string;
  startsAt: string;
  studentId: string | null;
  studentName: string;
  isGroupLesson?: boolean;
};

/**
 * Piano titolare/001 fase 4 — un allievo ha annullato una sua guida futura. Solo per il titolare, dalle righe
 * della campanella del web (`AutoscuolaNotification`), solo dal recupero (nessuna push).
 */
export type StudentCancellationData = {
  appointmentId: string | null;
  startsAt: string;
  studentId: string | null;
  studentName: string;
  instructorName: string | null;
};

/**
 * REG-830 — un collega ha salvato il foglio di una mia guida. Una notifica per
 * salvataggio (`editId`); `fields` dice cosa è cambiato, `presence` serve al
 * testo quando è cambiata solo la presenza. Il tocco apre quella guida.
 */
export type LessonEditedData = {
  editId: string;
  appointmentId: string;
  startsAt: string;
  studentId: string | null;
  studentName: string;
  actorName: string;
  fields: string[];
  presence?: 'checked_in' | 'no_show' | null;
};

export type AvailabilityPublishedData = {
  instructorId: string;
  instructorName: string;
  weekStart: string;
};

export type AppointmentLocationChangedData = {
  appointmentId: string;
  startsAt: string;
  oldLocationName: string;
  newLocationName: string;
};

export type TheoryExamCountdownData = {
  offsetDays: 7 | 3 | 1 | number;
  theoryExamAt: string | null;
};

export type TheoryQuizInactivityData = {
  inactiveDays: number;
};

export type StudentPhaseChangeData = {
  fromPhase: 'AWAITING' | 'TEORIA' | 'PRATICA' | 'PATENTATO';
  toPhase: 'AWAITING' | 'TEORIA' | 'PRATICA' | 'PATENTATO';
};

// Nudge titolare: N allievi pronti da >2 settimane senza esame in agenda.
export type ExamReadyNudgeData = {
  count: number;
};

/**
 * REG-865 — la segreteria ha rimandato indietro una voce del fascicolo
 * («Una cosa da rifare»). `message` è la frase pronta («Foto da rifare: il
 * viso non si vede bene. …»); `target` la voce rimandata. Il tocco apre i
 * passi da rifare.
 */
export type DossierRedoData = {
  redoId?: string | null;
  /** Per un documento in più `item` e `field` sono null e conta `target` (`other:<chiave>`). */
  item?: string | null;
  field?: string | null;
  target?: string | null;
  message?: string | null;
  requestedAt?: string | null;
  /**
   * Piano 018: `redo` = rifare ciò che c'è («Una cosa da rifare»); `missing` = caricare ciò che manca
   * («Una cosa da caricare»). Non è `kind`: `data.kind` è il tipo della push. Assente (push vecchie) = `redo`.
   */
  requestKind?: 'redo' | 'missing' | null;
};

/**
 * Piano 018 — la segreteria ha attivato il fascicolo a un già iscritto («Completa il tuo fascicolo»): tutto
 * (`full`) o solo alcune voci (`partial`, che per l'app sono richieste come le altre). Il tocco porta alla Home.
 */
export type DossierActivatedData = {
  mode?: 'full' | 'partial' | null;
  targets?: string[] | null;
  activatedAt?: string | null;
};

/** REG-866 — la segreteria ha approvato il fascicolo: si entra nella home. */
export type DossierApprovedData = {
  companyId?: string | null;
  approvedAt?: string | null;
  /** REG-981: il via a fascicolo incompleto (solo nella push, non nel recupero dell'elenco). */
  incomplete?: boolean | null;
};

/** REG-981 — la segreteria ha tolto il via: l'app si ferma sul fascicolo finché non torna. */
export type DossierRevokedData = { companyId?: string | null; revokedAt?: string | null; note?: string | null };

export type NotificationItem =
  | { kind: 'fascicolo_redo'; id: string; data: DossierRedoData }
  | { kind: 'fascicolo_approved'; id: string; data: DossierApprovedData }
  | { kind: 'fascicolo_revoked'; id: string; data: DossierRevokedData }
  | { kind: 'fascicolo_activated'; id: string; data: DossierActivatedData }
  | { kind: 'waitlist'; id: string; data: AutoscuolaWaitlistOfferWithSlot }
  | { kind: 'group_lesson_invite'; id: string; data: GroupLessonInvite }
  | { kind: 'swap'; id: string; data: AutoscuolaSwapOfferWithDetails }
  | { kind: 'confirmation'; id: string; data: ConfirmationData }
  | { kind: 'available_slots'; id: string; data: AvailableSlotsData }
  | { kind: 'holiday_declared'; id: string; data: HolidayDeclaredData }
  | { kind: 'weekly_absence'; id: string; data: WeeklyAbsenceData }
  | { kind: 'sick_leave_cancelled'; id: string; data: SickLeaveCancelledData }
  | { kind: 'appointment_rescheduled'; id: string; data: AppointmentRescheduledData }
  | { kind: 'appointment_cancelled'; id: string; data: AppointmentCancelledData }
  | { kind: 'availability_published'; id: string; data: AvailabilityPublishedData }
  | { kind: 'appointment_location_changed'; id: string; data: AppointmentLocationChangedData }
  | { kind: 'theory_exam_countdown'; id: string; data: TheoryExamCountdownData }
  | { kind: 'theory_quiz_inactivity'; id: string; data: TheoryQuizInactivityData }
  | { kind: 'student_phase_change'; id: string; data: StudentPhaseChangeData }
  | { kind: 'exam_ready_nudge'; id: string; data: ExamReadyNudgeData }
  | { kind: 'exam_scheduled'; id: string; data: ExamScheduledData }
  | { kind: 'exam_failed'; id: string; data: ExamFailedData }
  | { kind: 'appointment_created'; id: string; data: AppointmentCreatedData }
  | { kind: 'student_booked'; id: string; data: StudentBookedData }
  | { kind: 'student_cancellation'; id: string; data: StudentCancellationData }
  | { kind: 'lesson_edited_by_colleague'; id: string; data: LessonEditedData }
  | { kind: 'license_path_started'; id: string; data: LicensePathStartedData };

/**
 * REG-458 — l'autoscuola ha avviato un nuovo percorso patente per l'allievo
 * (tipicamente dopo che ne ha concluso un altro). Tiene il nome della patente
 * nuova: un messaggio senza categoria, a chi ne ha già una, non dice niente.
 */
export type LicensePathStartedData = {
  licenseCategory: string | null;
};

export type PersistedNotification = {
  kind: NotificationItem['kind'];
  id: string;
  data: any;
  receivedAt: string;
  read: boolean;
  dismissed: boolean;
};
