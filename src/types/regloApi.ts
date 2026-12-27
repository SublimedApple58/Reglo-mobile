export type IsoDate = string;
export type Uuid = string;

export type ApiSuccess<T> = { success: true; data: T };
export type ApiError = { success: false; message: string };
export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export type AutoscuolaRole = "OWNER" | "INSTRUCTOR_OWNER" | "INSTRUCTOR" | "STUDENT";

/** REG-458 — una patente già conseguita dall'allievo. */
export type ObtainedLicense = {
  licenseCategory: string | null;
  obtainedAt: IsoDate | null;
  /** Presente solo dove il backend lo manda (dettaglio allievo istruttore). */
  transmission?: string | null;
};

/**
 * REG-458 — un percorso patente dell'allievo. Le guide non hanno una colonna
 * che dica a quale percorso appartengono: si ricava dalla data, confrontandola
 * con `startedAt` (vedi `src/utils/licensePaths.ts`).
 */
export type LicensePath = {
  id: Uuid;
  licenseCategory: string | null;
  transmission: string | null;
  /** active | obtained | abandoned */
  status: string;
  startedAt: IsoDate;
  closedAt: IsoDate | null;
  obtainedAt: IsoDate | null;
};

export type AutoscuolaStudentPhase = "AWAITING" | "TEORIA" | "PRATICA" | "PATENTATO";

/** REG-451 — associazione allievo ↔ istruttore via QR / codice. */
export type InstructorLinkPerson = { id: string; name: string; initials: string };

export type InstructorLinkPreview =
  | { status: "invalid"; code: string | null }
  | {
      status: "ok";
      code: string;
      instructor: InstructorLinkPerson;
      companyName: string;
      /** Istruttore attuale, se diverso da quello del QR. */
      currentInstructor: InstructorLinkPerson | null;
      alreadyLinked: boolean;
    };

export type InstructorLinkResult =
  | { status: "invalid" }
  | { status: "linked"; instructor: InstructorLinkPerson; companyName: string };

/**
 * REG-862 / REG-877 — il fascicolo dell'allievo (`GET /api/autoscuole/me/fascicolo`).
 * `enabled: false` = modulo «Gestionale» spento: l'app non mostra niente.
 */
export type StudentDossierItemKey =
  | "personal_data"
  | "tax_code"
  | "identity_document"
  | "residence"
  | "photo_signature"
  | "medical_certificate"
  | "contract"
  | "guardian";

export type StudentDossierItem = {
  key: StudentDossierItemKey;
  title: string;
  /** done = fatto · todo = tocca all'allievo · waiting = aspetta il genitore · review = lo guarda la segreteria */
  state: "done" | "todo" | "waiting" | "review";
  detail: string | null;
  value: string | null;
  /** I campi della voce: destinazioni dei link diretti `/home/fascicolo/<voce>?campo=<campo>`. */
  fields: string[];
  issues: Array<{ code: string; severity: "error" | "review" | "notice"; field: string | null; message: string }>;
  /**
   * REG-865 — «Chiedi di rifare»: le richieste aperte della segreteria su questa
   * voce (lista vuota se non c'è niente da rifare; assente sui server precedenti).
   * Si chiudono da sole quando l'allievo rifà la voce con le API di sempre.
   */
  redo?: StudentDossierRedo[];
};

export type StudentDossierRedo = {
  /** La voce rimandata: `photo`, `signature`, `identity`, `residence_permit`, `health_card`, `medical_certificate`. */
  target: string;
  field: string | null;
  /**
   * I motivi rapidi. Di solito `{ code, label }` con la frase già in italiano; REG-981: se arriva solo il codice
   * (stringa, o `label` vuota) la frase la mette l'app (`reasonLabel` in `src/fascicolo/redo.ts`). Può essere vuota
   * (solo la nota).
   */
  reasons: Array<{ code: string; label?: string | null } | string>;
  note: string | null;
  /** La frase pronta («Foto da rifare: il viso non si vede bene. …»). */
  message: string;
  requestedAt: string;
  /** Nome di battesimo di chi l'ha chiesto. */
  requestedBy: string | null;
  /** Solo per i documenti in più (`other:<chiave>`): il nome dato dall'autoscuola. */
  label?: string | null;
};

export type StudentDossierPayload =
  | { enabled: false }
  | {
      enabled: true;
      /**
       * Piano 018 (solo con `?supports=requests`): `full` = il fascicolo di sempre (nuovo iscritto o fascicolo
       * attivato); `requests` = già iscritto «da non disturbare» con richieste aperte della segreteria: `items`,
       * `extraDocuments` e `outstanding` hanno SOLO le voci richieste, e non c'è mai percorso né «Continua».
       * Assente = server precedente, come `full`.
       */
      scope?: 'full' | 'requests';
      done: number;
      total: number;
      complete: boolean;
      items: StudentDossierItem[];
      /**
       * REG-865 — il cancello: `pending_review` = la segreteria non ha ancora
       * approvato il fascicolo, l'allievo resta su «In attesa di conferma» e non
       * entra nella home. `approved` (o assente, server precedenti) = entra.
       * Vale solo per chi si registra dall'app col modulo Gestionale acceso:
       * chi era iscritto prima è sempre `approved`.
       */
      gate?: 'pending_review' | 'approved';
      approvedAt?: string | null;
      /**
       * REG-965 — i documenti in più dell'autoscuola (`other:<chiave>`) che la
       * segreteria ha rimandato indietro: `todo` = da ricaricare (con `redo`),
       * `review` = ricaricato, lo sta guardando. Non sono voci del semaforo.
       * Lista vuota se non ce ne sono; assente sui server precedenti.
       */
      extraDocuments?: StudentDossierExtraDocument[];
      /** REG-981 — perché il cancello è chiuso o aperto (assente sui server precedenti: lo dice `gate`). */
      access?: StudentDossierAccess;
      /** REG-981 — cosa resta da fare dopo il via (assente sui server precedenti). */
      outstanding?: StudentDossierOutstanding;
    };

/**
 * REG-981 — il via della segreteria. `waiting_go` = non l'ha mai avuto (cancello chiuso, «In attesa di
 * conferma»); `inside` = ha il via e usa l'app, anche a fascicolo incompleto; `revoked` = il via gli è stato tolto:
 * l'app lo ferma sul fascicolo finché non torna. Togliere il via non tocca la fase né le guide prenotate.
 */
export type StudentDossierAccess = {
  status: 'waiting_go' | 'inside' | 'revoked';
  /** Solo con `revoked`. ISO 8601. */
  revokedAt: string | null;
  /** Nome di battesimo di chi ha tolto il via. */
  revokedBy: string | null;
  /** Nota facoltativa della segreteria per l'allievo (max 300 caratteri): si mostra nella schermata di blocco. */
  revokeNote: string | null;
};

/**
 * REG-981 — cosa resta del fascicolo, calcolato a ogni lettura. `todo`, `redo` e `waiting` non si sovrappongono;
 * le voci in verifica (`review`) non ci sono: all'allievo non tocca niente.
 */
export type StudentDossierOutstanding = {
  any: boolean;
  /** Voci mai completate (non rimandate). `field` = il primo campo da aprire. */
  todo: Array<{
    /** Anche un documento in più (`other:<chiave>`) chiesto dalla segreteria (piano 018). */
    key: StudentDossierItemKey | `other:${string}`;
    title: string;
    field: string | null;
    /**
     * Piano 018: la richiesta «da caricare» della segreteria. `target` = la voce chiesta (`photo`, `identity`,
     * `other:<chiave>`…): il passo si ricava da lì, non da `key`. `requestedAt` null (o assente) = voce che manca
     * ma nessuno l'ha chiesta (solo con `scope: "full"`). `message` = frase pronta del server.
     */
    target?: string | null;
    requestedAt?: string | null;
    requestedBy?: string | null;
    note?: string | null;
    message?: string | null;
  }>;
  /** Voci rimandate dalla segreteria e non ancora rifatte, anche i documenti in più (`other:<chiave>`). */
  redo: Array<StudentDossierRedo & { key: StudentDossierItemKey | `other:${string}` }>;
  /** Voci che aspettano altri (oggi solo la firma del genitore): niente da fare per l'allievo. */
  waiting: Array<{ key: StudentDossierItemKey; title: string }>;
};

export type StudentDossierExtraDocument = {
  /** `other:<chiave>`: la voce di `GET /api/students/me/documents`. */
  requirement: string;
  /** Come lo chiama l'autoscuola («Patente B già posseduta»). */
  label: string;
  state: 'todo' | 'review';
  redo: StudentDossierRedo | null;
};

/** REG-1005 — il prossimo esame di un tipo, letto dall'agenda (`/me`). */
export type StudentNextExam = {
  appointmentId: Uuid;
  kind: 'driving' | 'theory';
  startsAt: IsoDate;
  /** null = orario da definire. */
  endsAt: IsoDate | null;
  place: string | null;
  examiners?: string[];
  /** null = senza accompagnatore. */
  instructorName: string | null;
  vehicleName?: string | null;
};

/** REG-1005 (D5) — un esito d'esame dell'allievo, dal più recente. */
export type StudentExamResult = {
  appointmentId: Uuid;
  kind: 'driving' | 'theory';
  startsAt: IsoDate;
  outcome: 'idoneo' | 'respinto' | 'assente';
  outcomeAt: IsoDate | null;
  attempt: number | null;
};

export type StudentPhasePayload = {
  phase: AutoscuolaStudentPhase;
  theoryExamAt: IsoDate | null;
  drivingExamAt: IsoDate | null;
  /** REG-1005: assenti sul backend di prima → si ripiega su `theoryExamAt` / agenda. */
  nextTheoryExam?: StudentNextExam | null;
  nextDrivingExam?: StudentNextExam | null;
  examResults?: StudentExamResult[];
  pinkSheetIssuedAt?: IsoDate | null;
  pinkSheetExpiresAt?: IsoDate | null;
  /**
   * Active phases at the autoscuola level. New since the quiz-seats /
   * student-phase commercial rollout. Older backend versions may not return
   * this field — treat as `['PRATICA']` when absent.
   */
  phasesEnabled?: Array<"TEORIA" | "PRATICA">;
  /**
   * True when the student has been granted a nominal quiz license seat
   * (CompanyMember.quizSeatGrantedAt != null). Drives the quiz tab
   * visibility on mobile. Absent on legacy backends → assume false.
   */
  hasQuizAccess?: boolean;
  /**
   * Whether the autoscuola auto-assigns a quiz seat to every new student
   * at registration. Read-only on mobile (managed from the owner web app).
   * Absent on legacy backends → assume false.
   */
  autoAssignQuizOnSignup?: boolean;
  /**
   * License path the student is pursuing in PRATICA (category + transmission).
   * Set by the owner from the web app. Absent on legacy backends → treat as null.
   */
  licenseCategory?: string | null;
  transmission?: string | null;
  /**
   * REG-410 — true when a self-registered student must pick their own license
   * path at first access. Drives the blocking license-path gate. Absent on
   * legacy backends → assume false (never gate).
   */
  needsLicensePath?: boolean;
  /**
   * REG-458 — le patenti già conseguite, dalla più recente. Vuoto (o assente su
   * backend vecchi) per chi è al primo percorso, cioè quasi tutti. Serve a non
   * far regredire in silenzio la timeline del percorso quando l'allievo ne
   * comincia un secondo.
   */
  obtainedLicenses?: ObtainedLicense[];
  /**
   * REG-458 — tutti i percorsi, dal più vecchio. Assente su backend vecchi →
   * nessun filtro per percorso, come prima.
   */
  licensePaths?: LicensePath[];
};

export type ServiceKey = "DOC_MANAGER" | "WORKFLOWS" | "AI_ASSISTANT" | "AUTOSCUOLE";
export type CompanyServiceStatus = "ACTIVE" | "DISABLED";

export type CompanyService = {
  id: Uuid;
  companyId: Uuid;
  serviceKey: ServiceKey;
  status: CompanyServiceStatus;
  limits: Record<string, unknown> | null;
  createdAt: IsoDate;
  updatedAt: IsoDate;
};

export type CompanySummary = {
  id: Uuid;
  name: string;
  logoKey: string | null;
  logoUrl?: string | null;
  /** Copertina di Disponibilità (REG-639): foto della sede caricata dal titolare; null = segnaposto. */
  coverPhotoUrl?: string | null;
  role: "admin" | "member" | string;
  autoscuolaRole: AutoscuolaRole | null;
  services: CompanyService[];
  /**
   * REG-773 — modalità manutenzione dell'autoscuola (null = attiva). `blocked`
   * dice se blocca QUESTO membro: se sì l'app mostra solo MaintenanceScreen.
   * Assente sui backend precedenti.
   */
  maintenance?: CompanyMaintenance | null;
  /** Piano 025: Reglo Aula accesa per l'autoscuola → tessera «In aula» nella Home Quiz (contratto 010 §C). */
  aulaEnabled?: boolean;
};

/** REG-773 — `OWNER_ONLY`: solo titolari; `EVERYONE`: anche istruttori e allievi. */
export type MaintenanceScope = 'OWNER_ONLY' | 'EVERYONE';

export type CompanyMaintenance = {
  scope: MaintenanceScope;
  since: IsoDate | null;
  blocked: boolean;
};

export type UserPublic = {
  id: Uuid;
  name: string | null;
  /** REG-966: la fonte del nome (`name` = «Nome Cognome», derivato). Assenti sui server precedenti. */
  firstName?: string | null;
  lastName?: string | null;
  email: string;
  phone: string | null;
  role: string;
  /** Presenti solo nella risposta di /me */
  photoUrl?: string | null;
  signatureUrl?: string | null;
};

export type UploadMediaPayload = { key: string; url: string };

export type UserPhotosPayload = {
  users: Record<string, string | null>;
  instructors: Record<string, string | null>;
};

export type SignaturePoint = { x: number; y: number };
export type SignatureStrokeInput = { points: SignaturePoint[] };
export type UploadSignatureInput = {
  strokes: SignatureStrokeInput[];
  width: number;
  height: number;
  strokeWidth: number;
};

export type AuthPayload = {
  token: string;
  expiresAt: IsoDate;
  user: UserPublic;
  activeCompanyId: Uuid | null;
  autoscuolaRole: AutoscuolaRole | null;
  instructorId?: Uuid | null;
  companies: CompanySummary[];
};

/** «Primo accesso» dell'allievo creato dall'autoscuola col solo telefono. */
export type FirstAccessStartResult = {
  /** Permesso temporaneo (30 min) per completare i dati. */
  activationToken: string;
  firstName: string;
  lastName: string;
  /** E.164, es. +393331234567 */
  phone: string;
  companyName: string | null;
  /**
   * REG-819 — il passo Disponibilità (assente sui server vecchi: fasce e
   * regole predefinite, passo rimandabile). `due: false` = non va chiesto.
   */
  availability?: PreLoginAvailability & { due?: boolean };
  /** Flusso unico (10/12): modulo Gestionale acceso → dopo l'ingresso si continua con i documenti. */
  gestionale?: boolean;
};

export type FirstAccessCompleteInput = {
  activationToken: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  /** YYYY-MM-DD */
  birthDate: string;
  /** REG-802 — disponibilità scelte nello step prima del riepilogo. */
  availability?: { ranges: StudentRangesByDay };
  /** REG-819 — «Configura in seguito»: il server scrive il rinvio. */
  availabilityLater?: boolean;
};

export type MePayload = {
  user: UserPublic;
  activeCompanyId: Uuid | null;
  autoscuolaRole: AutoscuolaRole | null;
  instructorId?: Uuid | null;
  companies: CompanySummary[];
  /** REG-773 — stato della manutenzione dell'autoscuola attiva. */
  maintenance?: CompanyMaintenance | null;
  /**
   * REG-802 — cosa manca all'allievo nell'autoscuola attiva (null = niente).
   * Assente con un backend precedente al REG-802: vedi `resolveOnboarding`.
   */
  onboarding?: StudentOnboarding | null;
  /**
   * REG-975 — codice quiz personale (6 caratteri, senza 0/O/1/I/L) per entrare col proprio profilo dai PC della sala
   * quiz dell'autoscuola. null = non è un allievo col posto quiz; assente = backend precedente al REG-975.
   */
  quizCode?: string | null;
};

/** REG-802 — step dell'onboarding dell'allievo, decisi dal server. */
/** `license` (REG-812): patente e cambio per chi si è registrato da solo. */
export type OnboardingStepKey = 'name' | 'email' | 'phone' | 'license' | 'availability';
export type OnboardingStep = { key: OnboardingStepKey; required: boolean };
export type StudentOnboarding = { steps: OnboardingStep[] };

/** REG-802 — fasce delle disponibilità dell'allievo (fisse in V1, decise dal server). */
export type StudentBandKey = 'morning' | 'afternoon' | 'evening';
export type StudentAvailabilityBand = { key: StudentBandKey; label: string; startMinutes: number; endMinutes: number };
/** "0"=Dom … "6"=Sab → fasce scelte (solo i giorni con almeno una fascia). */
export type StudentBandsByDay = Partial<Record<'0' | '1' | '2' | '3' | '4' | '5' | '6', StudentBandKey[]>>;
/** REG-813 — un orario in minuti dalla mezzanotte. */
export type StudentTimeRange = { startMinutes: number; endMinutes: number };
/** REG-813 — "0"=Dom … "6"=Sab → orari veri del giorno (fasce o «un orario preciso»). */
export type StudentRangesByDay = Partial<Record<'0' | '1' | '2' | '3' | '4' | '5' | '6', StudentTimeRange[]>>;
/** REG-813 — regole di «Un orario preciso» (`minDurationMinutes` = guida più breve dell'autoscuola). */
export type StudentRangeRules = {
  minMinutes: number;
  maxMinutes: number;
  stepMinutes: number;
  maxPerDay: number;
  minDurationMinutes: number;
};
export type StudentAvailabilityPayload = {
  bands: StudentAvailabilityBand[];
  /** Solo fasce (app fino al REG-802): un orario preciso qui è arrotondato. Usare `ranges`. */
  days: StudentBandsByDay;
  /** REG-813 — gli orari veri; assente con un backend precedente. */
  ranges?: StudentRangesByDay;
  rules?: StudentRangeRules;
  /** Quando l'allievo le ha confermate dall'app (null = mai). */
  confirmedAt: string | null;
  hasAvailability: boolean;
};

export type CompleteOnboardingInput = {
  firstName?: string;
  lastName?: string;
  /** E.164 */
  phone?: string;
  availability?: { ranges: StudentRangesByDay };
};

export type LogoutPayload = { success: true };
export type DeleteAccountInput = { confirm: true };
export type DeleteAccountPayload = { deleted: true };
export type SelectCompanyPayload = { activeCompanyId: Uuid };

export type AutoscuolaStudent = {
  id: Uuid;
  companyId: Uuid;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  status: string;
  notes: string | null;
  assignedInstructorId?: Uuid | null;
  // Pursued license path (category + transmission). Returned by /api/autoscuole/students.
  licenseCategory?: string | null;
  transmission?: string | null;
  // Whether the student may participate in group driving lessons (Guide di gruppo).
  groupLessonsOptIn?: boolean;
  // Fase del percorso (AWAITING/TEORIA/PRATICA/PATENTATO).
  studentPhase?: AutoscuolaStudentPhase;
  // Segnale interno "pronto per l'esame" (solo PRATICA). Non vincola nulla.
  examReady?: boolean;
  examReadyAt?: IsoDate | null;
  // REG-458 — le patenti GIÀ conseguite, dalla più recente. Assente al primo
  // percorso, cioè per quasi tutti. All'istruttore serve sapere che chi ha in
  // auto guida già: cambia come gli parla.
  //
  // ⚠️ Arriva da `/api/autoscuole/students`, che è quello che il dettaglio
  // allievo chiama davvero. Il campo precedente (`lastObtainedLicense`) era
  // dichiarato qui ma il backend lo metteva su `instructor-settings`: il tipo
  // prometteva un dato che non arrivava mai, e la riga è rimasta vuota per
  // tutti dal rilascio fino al 2026-10-09. Se aggiungi un campo qui, verifica
  // da quale endpoint arriva.
  obtainedLicenses?: ObtainedLicense[];
  // REG-458 — tutti i percorsi, dal più vecchio. Assente per chi ne ha uno
  // solo. Serve a capire a quale percorso appartiene una guida: senza, lo
  // storico guide mostra quelle della patente precedente dentro il percorso
  // nuovo.
  licensePaths?: LicensePath[];
  // Luogo di default (REG-392): mostrato nel dettaglio allievo; precompila il
  // campo Luogo nel form di prenotazione alla selezione dell'allievo.
  defaultLocationId?: Uuid | null;
  defaultLocationName?: string | null;
  // REG-705: luoghi dove fa guida (vuoto = tutti). Il principale è
  // `defaultLocationId` ed è sempre tra questi quando ce ne sono.
  locationIds?: Uuid[];
  createdAt: IsoDate;
  updatedAt: IsoDate;
};

export type AutoscuolaCase = {
  id: Uuid;
  companyId: Uuid;
  studentId: Uuid;
  category: string | null;
  status: string;
  theoryExamAt: IsoDate | null;
  drivingExamAt: IsoDate | null;
  pinkSheetExpiresAt: IsoDate | null;
  medicalExpiresAt: IsoDate | null;
  createdAt: IsoDate;
  updatedAt: IsoDate;
};

export type AutoscuolaCaseWithStudent = AutoscuolaCase & {
  student: AutoscuolaStudent;
};

export type AutoscuolaInstructor = {
  id: Uuid;
  companyId: Uuid;
  userId?: Uuid | null;
  name: string;
  phone: string | null;
  status: string;
  autonomousMode?: boolean;
  createdAt: IsoDate;
  updatedAt: IsoDate;
};

export type AutoscuolaVehicle = {
  id: Uuid;
  companyId: Uuid;
  name: string;
  plate: string | null;
  // active | inactive | maintenance.
  status: string;
  // Exclusive owner: when set, the vehicle is reserved to this instructor and
  // hidden from others. An instructor may own several exclusive vehicles.
  assignedInstructorId: Uuid | null;
  // Shared-pool membership. Empty + no exclusive owner = open to all instructors.
  poolInstructorIds: Uuid[];
  followsInstructorAvailability: boolean;
  // License category (B | AM | A1 | A2 | A) + transmission (manual | automatic)
  // this vehicle serves. Drives category-aware matching (Vehicles module).
  licenseCategory: string;
  transmission: string;
  /** Colore dell'auto 3D (chiave di `CAR_COLOR_KEYS`, REG-638); null = tinta dell'istruttore. */
  color?: string | null;
  createdAt: IsoDate;
  updatedAt: IsoDate;
};

export type AutoscuolaLocation = {
  id: Uuid;
  companyId: Uuid;
  createdByUserId: Uuid | null;
  name: string;
  address: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
  placeId: string | null;
  isDefault: boolean;
  isPrecise: boolean;
  /** REG-639: foto di copertina (solo la sede), URL pubblico; null = segnaposto. */
  coverPhotoUrl?: string | null;
  /** REG-409: patenti che fa il luogo (vuoto = tutte, o interruttore spento). */
  licenseCategories?: string[];
  /** REG-725: cambio per patente, `{ B: "automatic" }`; assente = entrambi. */
  licenseTransmissions?: Record<string, string> | null;
};

/**
 * REG-637 — un cambio dello stato pagamento di una guida. `paid`/`unpaid`/
 * `cleared` sono gesti manuali ("Segna pagata"…); `credit_applied`/
 * `credit_refunded` arrivano dal ledger crediti. `actorName` null = utente
 * eliminato o gesto di sistema.
 */
export type PaymentHistoryKind = 'paid' | 'unpaid' | 'cleared' | 'credit_applied' | 'credit_refunded';
export type PaymentHistoryEvent = {
  id: Uuid;
  kind: PaymentHistoryKind;
  at: IsoDate;
  actorName: string | null;
};

export type AutoscuolaAppointment = {
  id: Uuid;
  companyId: Uuid;
  studentId: Uuid;
  caseId: Uuid | null;
  slotId: Uuid | null;
  type: string;
  types?: string[];
  rating?: number | null;
  /** Pagellino della guida (REG-443): vuoto sulle guide precedenti alla feature. */
  evaluations?: AppointmentEvaluationRow[];
  startsAt: IsoDate;
  endsAt: IsoDate | null;
  status: string;
  instructorId: Uuid | null;
  vehicleId: Uuid | null;
  locationId: Uuid | null;
  // Set when this appointment is a seat of a group lesson (type === "group_lesson").
  groupLessonId?: Uuid | null;
  /** Capienza reale della guida di gruppo (libera, ≤12) — annotata dal BE sull'agenda. */
  groupLessonCapacity?: number | null;
  /** Tipo guida di gruppo ("standard" | "moto") — annotato dal BE sull'agenda. */
  groupLessonKind?: string | null;
  /** Tipo guida moto di una guida di GRUPPO moto ("birilli" | "strada" | null) — annotato dal BE sull'agenda (container-level, REG-406). */
  groupLessonMotoType?: 'birilli' | 'strada' | null;
  /** Posti occupati della guida di gruppo (per lo storico allievo: N/M). */
  groupLessonFilled?: number | null;
  /** Guida moto: "birilli" (area chiusa, coni) | "strada" | null (non-moto / non impostato). Sola lettura su mobile. */
  motoLessonType?: 'birilli' | 'strada' | null;
  /**
   * Esito di un esame (REG-513): "idoneo" | "respinto" | null = non ancora
   * registrato. L'istruttore lo segna dal foglio esame; un idoneo porta
   * l'allievo a PATENTATO lato server.
   */
  examOutcome?: 'idoneo' | 'respinto' | 'assente' | null;
  /** REG-640: esaminatori esterni dell'esame (nomi liberi), uguali su tutte le righe. */
  examiners?: string[];
  notes: string | null;
  cancelledAt?: IsoDate | null;
  cancellationKind?: string | null;
  cancellationReason?: string | null;
  /** REG-623: guida annullata tolta dall'agenda («Togli dall'agenda»), resta nello storico. */
  agendaDismissedAt?: IsoDate | null;
  /** Penale addebitata per annullamento tardivo (in centesimi/euro come da BE). */
  penaltyAmount?: number | null;
  /** Soglia oltre la quale l'annullamento è considerato tardivo. */
  penaltyCutoffAt?: IsoDate | null;
  /** Decisione autoscuola sulla cancellazione tardiva: "charged" | "dismissed" | null. */
  lateCancellationAction?: string | null;
  /**
   * REG-585 — istruttori AGGIUNTIVI di una guida di gruppo o di un esame.
   * `instructorId`/`instructor` restano il principale; questi sono i colleghi
   * che la condividono: la vedono in agenda e ci possono agire come lui.
   */
  coInstructors?: Array<{ id: Uuid; name: string }> | null;
  /**
   * Tracciamento pagamento manuale della guida (REG-450): "paid" | "unpaid" | null.
   * Arriva solo dal ramo FULL di `/api/autoscuole/appointments` (il ramo `light`
   * non lo seleziona): sulle viste allievo seedate light resta `undefined`.
   */
  manualPaymentStatus?: string | null;
  /** La guida è già saldata da un credito del pacchetto → non è "da pagare". */
  creditApplied?: boolean | null;
  /**
   * REG-637 — chi/quando sullo stato pagamento, dal più recente. Arriva solo
   * allo staff sulla lista guide di UN allievo (`studentId`, ramo FULL): mai
   * all'allievo, mai sull'agenda. Vuoto sulle guide segnate prima di REG-637.
   */
  paymentHistory?: PaymentHistoryEvent[];
  /** REG-830: chi ha segnato presente/assente e quando. Assenti sui backend vecchi e sulle guide segnate prima. */
  outcomeAt?: string | null;
  outcomeBy?: { name: string | null } | null;
  /** La guida nasce a pagamento (Stripe automatico oppure posto di guida di gruppo). */
  paymentRequired?: boolean | null;
  replacedByAppointmentId?: Uuid | null;
  /**
   * «Obbligatoria» (REG-838): la guida sta dentro le ore dell'obbligo del
   * percorso in corso (guide fatte e in programma, fuori annullate e assenze).
   * La regola è solo del BE, la stessa del contatore: l'app non la ricalcola.
   */
  mandatoryLesson?: boolean;
  /** L'allievo ha l'esame di guida il giorno dopo questa guida. */
  examNextDay?: boolean;
  createdAt: IsoDate;
  updatedAt: IsoDate;
};

/**
 * Avanzamento dell'obbligo guide di un allievo (REG-838,
 * `/api/autoscuole/students/driving-progress`): guide completate del percorso
 * in corso, in minuti a mezz'ore. Stessi numeri della scheda allievo web.
 * `completedLessons` / `requiredLessons` / `remaining` sono i campi storici a
 * conteggio.
 */
export type StudentDrivingProgress = {
  completedMinutes: number;
  requiredMinutes: number;
  remainingMinutes: number;
  isCompleted: boolean;
  completedLessons: number;
  requiredLessons: number;
  remaining: number;
};

export type AutoscuolaAppointmentWithRelations = AutoscuolaAppointment & {
  student: AutoscuolaStudent;
  case: AutoscuolaCase | null;
  instructor: AutoscuolaInstructor | null;
  vehicle: AutoscuolaVehicle | null;
  // Follow car (auto al seguito) for moto lessons, when the school requires it.
  followVehicle?: AutoscuolaVehicle | null;
  // Extra motos a moto guida occupies beyond the primary one.
  extraMotoVehicles?: AutoscuolaVehicle[] | null;
  location: AutoscuolaLocation | null;
};

// ── Group lessons (Guide di gruppo) ──────────────────────────────────
export type GroupLessonParticipant = {
  appointmentId: Uuid;
  studentId: Uuid;
  studentName: string | null;
  /** Presence outcome of this seat: "present"/"absent" once reviewed, else
   *  "pending" (upcoming, or past-but-unconfirmed). Correctable any time. */
  attendance: 'present' | 'absent' | 'pending';
  /** Per-student note on this seat (instructor → student), null if none. */
  notes: string | null;
  /** Moto group: the moto assigned to this participant (null = a rotazione). */
  vehicleId?: Uuid | null;
  vehicleName?: string | null;
  /** Category of the ASSIGNED moto (not the student's). */
  licenseCategory?: string | null;
  /** REG-636 — the license the student pursues (staff, moto groups only). */
  studentLicenseCategory?: string | null;
  studentTransmission?: string | null;
  /**
   * Piano 020 fase 4 (reglo `0d35efd1`) — pagellino del posto, solo allo staff:
   * `ratedCount` = voci con un voto (le «non valutabili» non contano), `average`
   * NON arrotondata (l'app mostra una cifra decimale con la virgola),
   * `average`/`scaleMax` null con scale miste o senza voti (= compilato senza
   * media). `null` = da compilare (nessuna riga), e anche per allievo/posti
   * anonimi; assente dai backend vecchi → la riga del roster non ne parla.
   */
  evaluation?: { ratedCount: number; average: number | null; scaleMax: number | null } | null;
  /** Chi ha segnato la presenza del posto e quando, come sulla guida singola. Assente dai backend vecchi. */
  outcomeAt?: string | null;
  outcomeBy?: { name: string | null } | null;
};

/** A moto in a group's fleet (kind="moto"). */
export type GroupLessonFleetVehicle = {
  id: Uuid;
  name: string;
  licenseCategory: string | null;
  transmission: string | null;
};

export type GroupLesson = {
  id: Uuid;
  startsAt: IsoDate;
  endsAt: IsoDate | null;
  capacity: number;
  status: string;
  /** "standard" (one shared vehicle) | "moto" (moto fleet + shared follow car). */
  kind?: string;
  /** Moto group: tipo guida moto condiviso ("birilli" | "strada" | null), REG-406. */
  motoLessonType?: 'birilli' | 'strada' | null;
  priceAmount: number;
  notes: string | null;
  instructorId: Uuid | null;
  instructorName: string | null;
  /** REG-585: colleghi che portano la guida insieme al principale. */
  coInstructors?: Array<{ id: Uuid; name: string }> | null;
  vehicleId: Uuid | null;
  vehicleName: string | null;
  licenseCategory: string | null;
  transmission: string | null;
  /** Moto group: shared follow car. */
  followVehicleId?: Uuid | null;
  followVehicleName?: string | null;
  /** Moto group: the reserved moto fleet. */
  fleet?: GroupLessonFleetVehicle[];
  filledSeats: number;
  openSeats: number;
  participants: GroupLessonParticipant[];
};

export type GroupLessonInvite = {
  /** Null only in countOnly (badge) responses — the list flow always gets one. */
  inviteId: Uuid;
  groupLessonId: Uuid;
  startsAt: IsoDate;
  endsAt: IsoDate | null;
  capacity: number;
  /** "standard" | "moto". Moto: the specific moto is assigned only at acceptance. */
  kind?: string;
  /** Moto group: tipo guida moto condiviso ("birilli" | "strada" | null), REG-406.
   *  Mostrato sulla card invito per scegliere a quale iscriversi. */
  motoLessonType?: 'birilli' | 'strada' | null;
  filledSeats: number;
  openSeats: number;
  instructorName: string | null;
  /** REG-980: id dell'istruttore (foto e profilo). Assente sui backend vecchi, null senza istruttore. */
  instructorId?: Uuid | null;
  vehicleName: string | null;
  notes: string | null;
  expiresAt: IsoDate;
  /**
   * REG-421 — false when the student's bookings are blocked by the school: the
   * card is shown but DISABLED (not hidden, no join CTA). Absent on legacy
   * backends → treat as bookable (true). Moto-exact-ineligible groups are
   * filtered out server-side, so they never arrive here at all.
   */
  bookable?: boolean;
};

export type GroupLessonInvitee = { id: Uuid; name: string | null };

export type CreateGroupLessonInput = {
  startsAt: IsoDate;
  endsAt: IsoDate;
  /** "standard" (default) | "moto" (fleet + shared follow car). */
  kind?: 'standard' | 'moto';
  vehicleId?: Uuid | null;
  /** Moto group: the chosen moto fleet. */
  vehicleIds?: Uuid[];
  /** Moto group: shared follow car (category B). */
  followVehicleId?: Uuid | null;
  /** Moto group: tipo guida moto condiviso ("birilli" | "strada" | null), REG-406. */
  motoLessonType?: 'birilli' | 'strada' | null;
  instructorId?: Uuid | null;
  /** Capienza massima (3 o 4 allievi). Default BE: 3. */
  capacity?: number;
  studentIds?: Uuid[];
  notes?: string;
};

export type GetAppointmentsParams = {
  from?: IsoDate;
  to?: IsoDate;
  studentId?: Uuid;
  instructorId?: Uuid;
  status?: string;
  type?: string;
  limit?: number;
  light?: boolean;
};

export type LatestStudentAppointmentNote = {
  appointmentId: Uuid;
  startsAt: IsoDate;
  note: string;
};

export type AgendaBootstrapParams = {
  from: IsoDate;
  to: IsoDate;
  instructorId?: Uuid;
  vehicleId?: Uuid;
  status?: string;
  type?: string;
  limit?: number;
  /** Titolare (piano titolare/001 fase 7): `1` = anche le note del giorno (`dayNotes`). */
  officeNotes?: '1';
};

/** REG-632: nota del giorno dell'agenda (solo ufficio). `date` = YYYY-MM-DD. */
export type AgendaDayNote = { date: string; text: string };

export type AgendaBootstrapPayload = {
  appointments: AutoscuolaAppointmentWithRelations[];
  students: AutoscuolaStudent[];
  instructors: AutoscuolaInstructor[];
  vehicles: AutoscuolaVehicle[];
  instructorBlocks?: InstructorBlock[];
  /** Solo con `officeNotes=1` e per il titolare. */
  dayNotes?: AgendaDayNote[];
  meta: {
    from: IsoDate;
    to: IsoDate;
    generatedAt: IsoDate;
    count: number;
    cache?: boolean;
  };
};

export type AutoscuolaOverview = {
  studentsCount: number;
  activeCasesCount: number;
  upcomingAppointmentsCount: number;
  overdueInstallmentsCount: number;
};

export type AutoscuolaDeadlineItem = {
  id: string;
  caseId: Uuid;
  studentId: Uuid;
  studentName: string;
  deadlineType: string;
  deadlineDate: IsoDate;
  status: "overdue" | "soon" | "ok";
  caseStatus: string;
};

/**
 * REG-795: fasce di un istruttore come nell'agenda web (settimane pubblicate,
 * eccezioni, luoghi), da `GET /api/autoscuole/agenda/availability`.
 */
export type AgendaAvailabilityWindow = {
  startMinutes: number;
  endMinutes: number;
  locationName?: string | null;
  locationId?: string | null;
  inWeekly?: boolean;
};

export type AgendaInstructorAvailability = {
  instructorId: Uuid;
  instructorName: string;
  /** Giorno `YYYY-MM-DD` → fasce; un giorno senza fasce non c'è. */
  days: Record<string, AgendaAvailabilityWindow[]>;
};

export type AutoscuolaAvailabilitySlot = {
  id: Uuid;
  companyId: Uuid;
  ownerType: "student" | "instructor" | "vehicle" | string;
  ownerId: Uuid;
  startsAt: IsoDate;
  endsAt: IsoDate;
  status: "open" | "held" | "booked" | "cancelled" | string;
  createdAt: IsoDate;
  updatedAt: IsoDate;
};

export type AutoscuolaBookingRequest = {
  id: Uuid;
  companyId: Uuid;
  studentId: Uuid;
  desiredDate: IsoDate;
  status: "pending" | "matched" | "cancelled" | string;
  createdAt: IsoDate;
  updatedAt: IsoDate;
};

export type AutoscuolaWaitlistOffer = {
  id: Uuid;
  companyId: Uuid;
  slotId: Uuid;
  status: "broadcasted" | "accepted" | "expired" | string;
  sentAt: IsoDate;
  expiresAt: IsoDate;
  createdAt: IsoDate;
  updatedAt: IsoDate;
};

export type AutoscuolaWaitlistOfferWithSlot = AutoscuolaWaitlistOffer & {
  slot: AutoscuolaAvailabilitySlot;
  /** REG-705e: luogo della fascia, solo con «Disponibilità per luogo» accesa. */
  locationId?: Uuid | null;
  locationName?: string | null;
};

export type AutoscuolaWaitlistResponse = {
  id: Uuid;
  offerId: Uuid;
  studentId: Uuid;
  status: "accepted" | "declined" | "expired" | string;
  respondedAt: IsoDate;
  createdAt: IsoDate;
  updatedAt: IsoDate;
};

export type AutoscuolaSwapOfferWithDetails = {
  id: Uuid;
  companyId: Uuid;
  appointmentId: Uuid;
  requestingStudentId: Uuid;
  requestingStudentName: string;
  status: string;
  sentAt: IsoDate;
  expiresAt: IsoDate;
  appointment: {
    startsAt: IsoDate;
    endsAt: IsoDate | null;
    type: string;
    instructorName: string | null;
    vehicleName: string | null;
    /** REG-705e: luogo della guida ceduta (backend nuovo; assente sui vecchi). */
    locationId?: Uuid | null;
    locationName?: string | null;
  };
};

export type RespondSwapOfferInput = {
  studentId: Uuid;
  response: "accept" | "decline";
};

export type RespondSwapOfferResult =
  | { accepted: true; appointment: AutoscuolaAppointment }
  | { accepted: false };

export type InstructorSwapInput = {
  appointmentIdA: Uuid;
  appointmentIdB: Uuid;
};

export type CreateStudentInput = {
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  status?: string;
  notes?: string;
};

export type CreateCaseInput = {
  studentId: Uuid;
  category?: string;
  status?: string;
  theoryExamAt?: IsoDate;
  drivingExamAt?: IsoDate;
  pinkSheetExpiresAt?: IsoDate;
  medicalExpiresAt?: IsoDate;
};

export type UpdateCaseStatusInput = { status: string };

export type CreateAppointmentInput = {
  studentId: Uuid;
  caseId?: Uuid | null;
  type: string;
  startsAt: IsoDate;
  endsAt?: IsoDate | null;
  instructorId: Uuid;
  vehicleId: Uuid;
  locationId?: Uuid | null;
  notes?: string;
};

export type UpdateAppointmentStatusInput = {
  status: string;
  lessonType?: string;
  lessonTypes?: string[];
};

/** Voce del pagellino di valutazione dell'autoscuola (REG-443). */
export type EvaluationItem = {
  id: Uuid;
  label: string;
  /** Numero di stelline della voce: 3 o 5. */
  scaleMax: number;
  position: number;
  /** true = voce non più in uso, mostrata solo perché questa guida ha un voto. */
  archived: boolean;
};

/** Punteggio di una voce sulla guida, come arriva nello storico. */
export type AppointmentEvaluationRow = {
  itemId: Uuid;
  label: string;
  scaleMax: number;
  /** null quando la voce è "non valutabile" su questa guida. */
  score: number | null;
  /** La voce non si applicava a questa guida: si mostra, ma non fa media. */
  notApplicable?: boolean;
};

/**
 * Configurazione del pagellino dell'autoscuola (Altro → Pagellino): le voci
 * ATTIVE in ordine + l'interruttore. `archived` non c'è: qui le voci archiviate
 * non esistono, si vedono solo dentro la guida che ha il loro voto.
 */
export type EvaluationSheetItem = {
  id: Uuid;
  label: string;
  /** Numero di stelline della voce: 3 o 5. */
  scaleMax: number;
  position: number;
};

export type EvaluationSheetConfig = {
  enabled: boolean;
  items: EvaluationSheetItem[];
};

/** Payload del salvataggio: l'ordine dell'array È l'ordine del pagellino. */
export type SaveEvaluationSheetInput = {
  enabled: boolean;
  items: Array<{ id?: Uuid; label: string; scaleMax: number }>;
};

/** Pagellino di UNA guida: interruttore, voci e punteggi già dati. */
export type AppointmentEvaluation = {
  enabled: boolean;
  items: EvaluationItem[];
  scores: Array<{ itemId: Uuid; score: number | null; notApplicable?: boolean }>;
  /**
   * Road novembre R2: l'ultimo voto per voce dato all'allievo nelle guide
   * prima di questa (il suo «livello»). Il foglio lo mostra in oro tenue e non
   * lo salva. Assente dai server vecchi.
   */
  previous?: Array<{ itemId: Uuid; score: number; scaleMax: number; appointmentId: Uuid; startsAt: string }>;
};

export type UpdateAppointmentDetailsInput = {
  lessonType?: string;
  lessonTypes?: string[];
  rating?: number | null;
  /**
   * Pagellino: un punteggio per voce, salvato insieme agli altri dettagli.
   * `notApplicable: true` (con `score: null`) = voce non valutabile su questa
   * guida: la riga si salva comunque, ma resta fuori dalla media.
   */
  evaluations?: Array<{ itemId: Uuid; score: number | null; notApplicable?: boolean }>;
  notes?: string | null;
  locationId?: Uuid | null;
  /** Reassign the appointment to a different company vehicle (null = unassign). */
  vehicleId?: Uuid | null;
  /**
   * Replace the extra motos a moto guida occupies beyond the primary one
   * (stored as additional role="primary" join rows). Empty array clears them.
   */
  extraMotoVehicleIds?: Uuid[];
  /** Set/replace the follow car (auto al seguito). null = remove it. */
  followVehicleId?: Uuid | null;
  /** Tipo guida moto (REG-753: Road passa una «birilli» a «strada» prima di partire). */
  motoLessonType?: 'birilli' | 'strada' | null;
  /**
   * Reassign the appointment to a different instructor (single-lesson
   * override; does NOT change the student's assignedInstructorId). Server
   * verifies availability and returns `INSTRUCTOR_UNAVAILABLE` on conflict.
   */
  instructorId?: Uuid;
  /**
   * Nuova durata della guida in minuti (endsAt = startsAt + durationMin, lo
   * start non cambia). Consentita anche sulle guide passate; se la durata cresce
   * su una guida futura il BE ricontrolla i conflitti veicolo/istruttore.
   */
  durationMin?: number;
};

export type InstructorAvailabilityResult =
  | { available: true }
  | {
      available: false;
      reason: "OVERLAP" | "BLOCK" | "HOLIDAY" | "INSTRUCTOR_INACTIVE";
      detail: string;
    };

export type CheckInstructorAvailabilityInput = {
  instructorId: Uuid;
  startsAt: IsoDate;
  endsAt: IsoDate;
  excludeAppointmentId?: Uuid;
};

export type CreateLocationInput = {
  name: string;
  isPrecise: boolean;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  placeId?: string | null;
};

export type UpdateLocationInput = Partial<CreateLocationInput>;

export type CreateInstructorInput = { name: string; phone?: string };
export type LicenseCategory = "B" | "BE" | "AMQ" | "B1" | "C" | "CE" | "D" | "DE" | "AM" | "A1" | "A2" | "A";
export type Transmission = "manual" | "automatic";
export type CreateVehicleInput = {
  name: string;
  plate?: string;
  licenseCategory?: LicenseCategory;
  transmission?: Transmission;
  assignedInstructorId?: Uuid | null;
  poolInstructorIds?: Uuid[];
  followsInstructorAvailability?: boolean;
};
export type UpdateInstructorInput = {
  name?: string;
  phone?: string | null;
  status?: string;
  userId?: Uuid | null;
};
export type UpdateVehicleInput = {
  name?: string;
  plate?: string | null;
  // active | inactive | maintenance.
  status?: string;
  assignedInstructorId?: Uuid | null;
  poolInstructorIds?: Uuid[];
  followsInstructorAvailability?: boolean;
  licenseCategory?: LicenseCategory;
  transmission?: Transmission;
};

export type TimeRange = {
  startMinutes: number;
  endMinutes: number;
  /** REG-705c: luogo della fascia; assente = tutti i luoghi. */
  locationId?: string | null;
};

export type DailyAvailabilityOverride = {
  id: Uuid;
  companyId: Uuid;
  ownerType: string;
  ownerId: Uuid;
  date: IsoDate;
  ranges: TimeRange[];
};

export type SetDailyAvailabilityOverrideInput = {
  ownerType: 'instructor' | 'vehicle';
  ownerId: Uuid;
  date: string; // YYYY-MM-DD
  ranges: TimeRange[];
};

export type DeleteDailyAvailabilityOverrideInput = {
  ownerType: 'instructor' | 'vehicle';
  ownerId: Uuid;
  date: string; // YYYY-MM-DD
};

export type SetRecurringAvailabilityOverrideInput = {
  ownerType: 'instructor' | 'vehicle';
  ownerId: Uuid;
  dayOfWeek: number; // 0=Sun, 6=Sat
  ranges: TimeRange[]; // empty = absent
  weeksAhead?: number; // 1-52
};

export type CreateAvailabilitySlotsInput = {
  ownerType: "student" | "instructor" | "vehicle";
  ownerId: Uuid;
  startsAt: IsoDate;
  endsAt: IsoDate;
  startsAt2?: IsoDate;
  endsAt2?: IsoDate;
  daysOfWeek?: number[];
  weeks?: number;
  ranges?: TimeRange[];
  // Per-weekday schedule (0=Sun..6=Sat). When present the backend persists it as
  // authoritative and derives the flat fields above from a representative day.
  scheduleByDay?: Record<number, TimeRange[]>;
};

// Returned by getDefaultAvailability. `scheduleByDay` is always present (legacy
// shared records are projected onto each active day server-side).
export type DefaultAvailability = {
  daysOfWeek: number[];
  ranges: TimeRange[];
  scheduleByDay: Record<number, TimeRange[]>;
};

export type CreateBookingRequestInput = {
  studentId: Uuid;
  preferredDate: IsoDate;
  durationMinutes: number;
  lessonType?: string;
  preferredStartTime?: string;
  preferredEndTime?: string;
  maxDays?: number;
  selectedStartsAt?: IsoDate;
  excludeStartsAt?: IsoDate;
  requestId?: Uuid;
  instructorId?: Uuid;
  /** REG-705e: luogo dello slot scelto (dall'`AvailableSlot`); assente = come prima. */
  locationId?: Uuid | null;
};

export type RespondWaitlistOfferInput = {
  studentId: Uuid;
  response: "accept" | "decline";
};

export type CreateSlotsResult = { count: number };

export type CreateBookingRequestResult =
  | { matched: true; appointment: AutoscuolaAppointment; request: AutoscuolaBookingRequest }
  | {
      matched: false;
      request: AutoscuolaBookingRequest;
      suggestion?: { startsAt: IsoDate; endsAt: IsoDate };
    };

export type RespondWaitlistOfferResult =
  | { accepted: true; appointment: AutoscuolaAppointment; response: AutoscuolaWaitlistResponse }
  | { accepted: false; response: AutoscuolaWaitlistResponse };

export type CancelAppointmentResult =
  | { rescheduled: true; newStartsAt: IsoDate }
  | { rescheduled: false; broadcasted?: boolean };


export type RescheduleAppointmentInput = {
  startsAt: IsoDate;
  endsAt?: IsoDate | null;
};

export type RescheduleAppointmentResult = AutoscuolaAppointment;

export type LoginInput = { email: string; password: string };
/** REG-812 — l'autoscuola di un codice di invito (`student-register/check`). */
export type SignupSchool = {
  company: { name: string; logoUrl: string | null };
  /** Codice di un istruttore: l'allievo entra nel suo gruppo. */
  instructorName: string | null;
  /** REG-818: lo stesso istruttore con foto e colore (assente sui server vecchi). */
  instructor?: { name: string; photoUrl: string | null; color: string | null } | null;
  /** Codice di un luogo. */
  locationName: string | null;
  /** false = l'autoscuola assegna lei la patente (REG-424). */
  asksLicensePath: boolean;
  /**
   * REG-819 — quello che serve al passo Disponibilità prima del login
   * (assente sui server vecchi: fasce e regole predefinite, passo rimandabile).
   */
  availability?: PreLoginAvailability;
  /**
   * Flusso unico (10/12): modulo Gestionale acceso → la registrazione continua
   * con i passi del fascicolo. Assente sui server precedenti = spento.
   */
  gestionale?: boolean;
};

/** REG-819 — disponibilità senza sessione (`student-register/check`, `first-access/start`). */
export type PreLoginAvailability = {
  /** true = si parte dalle guide: il passo non si può rimandare. */
  required: boolean;
  bands: StudentAvailabilityBand[];
  rules: StudentRangeRules;
  /**
   * REG-837 (`student-register/check`) — false = l'allievo non prenoterà
   * dall'app: il passo si salta. Assente sui server precedenti = da chiedere.
   */
  due?: boolean;
  /** REG-837 — come `due`, per ogni patente che l'allievo può scegliere. */
  dueByLicense?: Record<string, boolean>;
};

export type StudentRegisterInput = {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  schoolCode: string;
  /** REG-500: consenso agli avvisi di servizio su WhatsApp, dato in registrazione. */
  whatsappConsent?: boolean;
  // REG-819 — percorso unico: tutto in un colpo solo, alla fine.
  /** YYYY-MM-DD */
  birthDate?: string;
  /** Solo se l'autoscuola lascia la scelta all'allievo. */
  licenseCategory?: LicenseCategory;
  transmission?: Transmission;
  availability?: { ranges: StudentRangesByDay };
  /** «Configura in seguito» sulle disponibilità. */
  availabilityLater?: boolean;
};

/** REG-500: avvisi su WhatsApp dal profilo. `enabled: false` = revoca (come STOP). */
export type WhatsAppPreference = {
  enabled: boolean;
  hasPhone?: boolean;
  /**
   * Riaccendere non basta: c'è una revoca (STOP) che si toglie solo scrivendo
   * START a Reglo su WhatsApp. L'app apre `startUrl` con il testo già pronto.
   */
  needsStart?: boolean;
  /** `https://wa.me/<numero Reglo>?text=START`, `null` se WhatsApp non è attivo. */
  startUrl?: string | null;
};

// Self-service password reset (OTP via email)
export type PasswordResetRequestInput = { email: string };
export type PasswordResetVerifyInput = { email: string; code: string };
export type PasswordResetConfirmInput = {
  email: string;
  code: string;
  password: string;
  confirmPassword: string;
};
/** request/verify return only an ack; the generic message is shown as-is. */
export type PasswordResetAck = { message?: string };
/**
 * confirm returns the full AuthPayload (auto-login) when the account can enter,
 * or only a message (e.g. no company membership → log in manually).
 */
export type PasswordResetConfirmResult =
  | { autoLogin: true; payload: AuthPayload }
  | { autoLogin: false; message?: string };

export type SelectCompanyInput = { companyId: Uuid };
/**
 * REG-966: nome e cognome separati (modulo Gestionale spento); `name` resta per
 * le app di istruttore e titolare. Col Gestionale acceso il server rifiuta il
 * cambio del nome (403 `name_locked`): l'allievo manda solo `phone`.
 */
export type UpdateProfileInput = { name?: string; firstName?: string; lastName?: string; phone?: string };
export type AutoscuolaSettings = {
  /**
   * REG-1005: gli esami che il backend sa creare. Assente = backend di prima,
   * che non conosce l'esame di teoria né «assente» (vedi `backendKnowsTheoryExam`).
   */
  examKinds?: Array<'driving' | 'theory'>;
  availabilityWeeks: number;
  studentReminderMinutes: 120 | 60 | 30 | 20 | 15;
  instructorReminderMinutes: 120 | 60 | 30 | 20 | 15;
  slotFillChannels?: Array<'push' | 'whatsapp' | 'email'>;
  studentReminderChannels?: Array<'push' | 'whatsapp' | 'email'>;
  instructorReminderChannels?: Array<'push' | 'whatsapp' | 'email'>;
  autoPaymentsEnabled?: boolean;
  lessonCreditFlowEnabled?: boolean;
  /**
   * Il credito è OBBLIGATORIO per prenotare. Con i crediti attivi ma NON
   * obbligatori l'autoscuola incassa a mano → "modalità manuale" (REG-450),
   * vedi `src/utils/lessonPayments.ts`. Default BE quando assente: `true`.
   */
  lessonCreditsRequired?: boolean;
  /**
   * REG-840: «Le guide si contano», l'unità unica dell'autoscuola (crediti,
   * limite settimanale, debito). Assente = backend precedente = guide.
   */
  lessonCreditUnit?: 'lessons' | 'minutes';
  lessonPrice30?: number;
  lessonPrice60?: number;
  penaltyCutoffHoursPreset?: 1 | 2 | 4 | 6 | 12 | 24 | 48 | 50 | 72;
  penaltyPercentPreset?: 25 | 50 | 75 | 100;
  paymentNotificationChannels?: Array<'push' | 'email'>;
  ficVatTypeId?: string | null;
  ficPaymentMethodId?: string | null;
  lessonPolicyEnabled?: boolean;
  lessonRequiredTypesEnabled?: boolean;
  lessonRequiredTypes?: Array<'manovre' | 'urbano' | 'extraurbano' | 'notturna' | 'autostrada' | 'parcheggio' | 'altro'>;
  lessonTypeConstraints?: Partial<
    Record<
      'manovre' | 'urbano' | 'extraurbano' | 'notturna' | 'autostrada' | 'parcheggio' | 'altro',
      { daysOfWeek: number[]; startMinutes: number; endMinutes: number } | null
    >
  >;
  bookingSlotDurations?: number[];
  appBookingActors?: 'students' | 'instructors' | 'both';
  instructorBookingMode?: 'manual_full' | 'manual_engine';
  swapEnabled?: boolean;
  studentCancellationEnabled?: boolean;
  studentNotesEnabled?: boolean;
  instructorClustersEnabled?: boolean;
  autoCheckinEnabled?: boolean;
  vehiclesEnabled?: boolean;
  /**
   * REG-638 Reglo Road: modulo acceso dal backoffice, sola lettura. Nasce
   * spento e vale SOLO `=== true` (vedi `useRoadEnabled`).
   */
  roadEnabled?: boolean;
  // "Auto al seguito" opt-in per license category (moto): a guida for an enabled
  // category additionally reserves a follow car.
  followCarRules?: Partial<Record<'AM' | 'A1' | 'A2' | 'A', { enabled: boolean }>>;
  groupLessonsEnabled?: boolean;
  // REG-705: «Disponibilità per luogo» (valore salvato: vale solo con ≥ 2 luoghi).
  availabilityByLocation?: boolean;
  locationChangeBufferEnabled?: boolean;
  locationChangeBufferMinutes?: number;
  quizEnabled?: boolean;
  // ── Aspetto: colore dei blocchi guida in agenda (setting company). ──
  // Replica lato mobile del pannello web "Aspetto". Vedi
  // `src/utils/agendaColors.ts` + docs/features/agenda-block-colors.md.
  // Criterio con cui colorare le guide individuali normali in agenda.
  agendaColorCriterion?: AgendaColorCriterion;
  // Colori personalizzati per voce (per criterio + eccezioni), hex `#RRGGBB`.
  agendaColorOverrides?: AgendaColorOverrides;
  // On/off delle eccezioni pre-costruite (exam_ready/moto).
  agendaColorExceptions?: AgendaColorExceptions;
  // REG-622: bordo sulle guide a cambio automatico (on/off) e suo colore
  // (null = nero standard). Il backend risolve già l'eredità dai setting vecchi.
  automaticLessonMarker?: boolean;
  automaticLessonMarkerColor?: string | null;
  // REG-633: nome del veicolo nei blocchi guida del calendario (spento di
  // default; conta solo col modulo veicoli attivo).
  agendaShowVehicle?: boolean;
  /**
   * REG-449 (web «Aspetto»): ordine delle colonne istruttore. Parziale: chi
   * non c'è va in coda in ordine alfabetico. Usato dal giorno della scuola (REG-794).
   */
  agendaInstructorOrder?: string[];
};

// ── Aspetto / colori agenda ──────────────────────────────────────────────────
// Criterio colore dei blocchi guida: "durata" (default storico) | "patente".
export type AgendaColorCriterion = 'durata' | 'patente';

// Colori personalizzati del titolare: un namespace per criterio + le eccezioni.
export type AgendaColorOverrides = {
  durata?: Record<string, string>;
  patente?: Record<string, string>;
  eccezioni?: Record<string, string>;
};

// Stato on/off delle eccezioni pre-costruite (chiave → attiva).
export type AgendaColorExceptions = Record<string, boolean>;

export type MobileBookingOptions = {
  bookingSlotDurations: number[];
  lessonTypeSelectionEnabled?: boolean;
  availableLessonTypes: Array<
    'manovre' | 'urbano' | 'extraurbano' | 'notturna' | 'autostrada' | 'parcheggio' | 'altro'
  >;
  instructorPreferenceEnabled?: boolean;
  /**
   * REG-784: crediti per prenotare. `insufficient` = con «Servono crediti per
   * prenotare» non ci sta nemmeno la guida più corta: la home mostra la card
   * con la moneta (`title`, «Crediti finiti» o «Mancano 30 minuti»).
   */
  lessonCredits?: {
    required: boolean;
    unit: 'lessons' | 'minutes';
    available: number;
    availableLabel: string;
    insufficient: boolean;
    missingLabel: string;
    title: string | null;
  };
  weeklyBookingLimit?: {
    enabled: boolean;
    /** REG-782: con `minutes` contano `limitMinutes`/`currentMinutes`; `limit`/`current` restano in guide. */
    unit?: 'lessons' | 'minutes';
    limit?: number;
    current?: number;
    limitMinutes?: number;
    currentMinutes?: number;
    reached?: boolean;
    examPriority?: {
      active: boolean;
      examDate: string | null;
    } | null;
  };
  assignedInstructorId?: string | null;
  assignedInstructorName?: string | null;
  assignedInstructorPhone?: string | null;
  isLockedToInstructor?: boolean;
  weeklyAbsenceEnabled?: boolean;
  appBookingActors?: 'students' | 'instructors' | 'both';
  swapEnabled?: boolean;
  studentCancellationEnabled?: boolean;
  examPriority?: { active: boolean; examDate: string | null };
  blockedByExamPriority?: boolean;
  /** Blocco prenotazioni (manuale del titolare o automatico per debito). */
  bookingBlocked?: boolean;
  /** Perché è bloccato: manuale del titolare o automatico per guide da pagare. */
  bookingBlockReason?: 'manual' | 'unpaid_threshold' | null;
  /** Guide da pagare (solo col blocco automatico per debito acceso). Sempre guide. */
  unpaidLessonCount?: number | null;
  /** REG-840: lo stesso debito in minuti, e l'unità con cui scriverlo («3 h da pagare»). */
  unpaidMinutes?: number | null;
  unpaidUnit?: 'lessons' | 'minutes' | null;
  /** Prenotazione «solo eccezioni»: quando l'allievo può prenotare. Assente =
   *  backend precedente → si deduce da `appBookingActors`/`bookingBlocked`. */
  bookingPolicy?: StudentBookingPolicy;
};

/** Stato della prenotazione dell'allievo, deciso dal server (`booking-options`). */
export type StudentBookingMode = 'open' | 'exceptions' | 'closed';
/** Perché ora non può prenotare niente (null = nessun blocco). */
export type StudentBookingHold = 'blocked' | 'awaiting' | 'theory' | 'license_missing' | null;
export type StudentBookingExceptions = {
  enabled: boolean;
  slotFill: boolean;
  groupSeats: boolean;
  lastMinute: boolean;
  lastMinuteHours: number;
};
export type StudentBookingPolicy = {
  mode: StudentBookingMode;
  hold: StudentBookingHold;
  exceptions: Omit<StudentBookingExceptions, 'enabled'>;
  /** Fine della finestra «ultimo minuto» (solo mode exceptions con l'eccezione accesa). */
  lastMinuteUntil: IsoDate | null;
};

export type AvailableSlot = {
  startsAt: IsoDate;
  endsAt: IsoDate;
  /** REG-705d/e: presenti solo con «Disponibilità per luogo» accesa. `null` =
   *  fascia senza luogo. Due slot alla stessa ora possono differire per luogo. */
  locationId?: Uuid | null;
  locationName?: string | null;
};

export type InstructorBookingMode = 'manual_full' | 'manual_engine';

export type InstructorBookingSuggestion = {
  startsAt: IsoDate;
  endsAt: IsoDate;
  instructorId: Uuid;
  vehicleId: Uuid;
  suggestedLessonType: string;
  durationMinutes: number;
};

export type SuggestInstructorBookingInput = {
  studentId: Uuid;
  preferredDate?: string;
};

export type ConfirmInstructorBookingInput = {
  studentId: Uuid;
  startsAt: IsoDate;
  endsAt: IsoDate;
  instructorId: Uuid;
  vehicleId: Uuid | null;
  // Follow car (auto al seguito) + extra motos for moto lessons.
  followVehicleId?: Uuid | null;
  extraMotoVehicleIds?: Uuid[];
  // Tipo guida moto (birilli/strada) scelto in creazione. Solo guide moto.
  motoLessonType?: 'birilli' | 'strada' | null;
  locationId?: Uuid | null;
  lessonType?: string;
  types?: string[];
  skipWeeklyLimitCheck?: boolean;
  // Registra la guida anche se lo start è nel passato (dopo conferma utente).
  allowPast?: boolean;
  // REG-484: l'utente ha confermato di rinunciare alla pausa dopo la guida.
  confirmNoBuffer?: boolean;
  // REG-784: l'utente ha confermato di prenotare per un allievo senza crediti.
  confirmLessonCredits?: boolean;
};

export type ConfirmInstructorBookingBatchInput = {
  studentId: Uuid;
  instructorId: Uuid;
  vehicleId: Uuid | null;
  // Follow car (auto al seguito) + extra motos applied to every entry.
  followVehicleId?: Uuid | null;
  extraMotoVehicleIds?: Uuid[];
  // Tipo guida moto (birilli/strada) applicato a ogni slot del batch.
  motoLessonType?: 'birilli' | 'strada' | null;
  lessonType?: string;
  types?: string[];
  skipWeeklyLimitCheck?: boolean;
  // Vedi ConfirmInstructorBookingInput.allowPast.
  allowPast?: boolean;
  // REG-784: vedi ConfirmInstructorBookingInput.confirmLessonCredits.
  confirmLessonCredits?: boolean;
  entries: Array<{
    startsAt: IsoDate;
    endsAt: IsoDate;
    /**
     * Auto al seguito solo per QUESTA data (REG-608). Tre stati distinti, da
     * non appiattire: **assente** = eredita quella condivisa del batch,
     * `null` = nessuna auto al seguito, id = quell'auto.
     */
    followVehicleId?: Uuid | null;
  }>;
};

export type ConfirmInstructorBookingBatchResult = {
  created: number;
  appointments: AutoscuolaAppointment[];
};

/** Auto al seguito libera in uno slot (REG-608). */
export type FreeFollowCar = {
  id: Uuid;
  name: string;
  transmission: string | null;
};

/**
 * Esito della prova a vuoto per UNA data del batch: se non si puo' creare,
 * `conflict.label` e' la frase gia' pronta (le stesse parole del web) e
 * `freeFollowCars` dice con cosa si puo' sostituire l'auto occupata.
 */
export type BookingBatchCheckEntry = {
  index: number;
  startsAt: IsoDate;
  endsAt: IsoDate;
  conflict?: {
    kind: 'instructor' | 'block' | 'overlap' | 'vehicle';
    inGroupLesson?: boolean;
    role?: 'primary' | 'extra_moto' | 'follow';
    vehicleId?: Uuid;
    vehicleName?: string;
    label: string;
  };
  /** Valorizzata solo quando il conflitto e' sull'auto al seguito: e' l'unico
   *  caso in cui cambiare mezzo risolve. Lista vuota = nessuna auto libera. */
  freeFollowCars?: FreeFollowCar[];
};

export type CheckInstructorBookingBatchInput = {
  instructorId: Uuid;
  vehicleId: Uuid | null;
  followVehicleId?: Uuid | null;
  extraMotoVehicleIds?: Uuid[];
  entries: Array<{ startsAt: IsoDate; endsAt: IsoDate; followVehicleId?: Uuid | null }>;
};

export type CheckInstructorBookingBatchResult = {
  entries: BookingBatchCheckEntry[];
  freeCount: number;
  conflictCount: number;
  /** Un'auto libera in TUTTE le date in conflitto: la scorciatoia "per tutte". */
  suggestedForAll: { id: Uuid; name: string } | null;
};

export type InstructorBlock = {
  id: Uuid;
  companyId: Uuid;
  instructorId: Uuid;
  startsAt: IsoDate;
  endsAt: IsoDate;
  reason: string | null;
  description: string | null;
  createdAt: IsoDate;
  updatedAt: IsoDate;
};

export type CreateInstructorBlockInput = {
  /** Solo titolare: blocco per un altro istruttore (senza = il proprio). */
  instructorId?: Uuid;
  startsAt: IsoDate;
  endsAt: IsoDate;
  reason?: string;
  description?: string;
  recurring?: boolean;
  recurringWeeks?: number;
};

export type UpdateInstructorBlockInput = {
  startsAt?: IsoDate;
  endsAt?: IsoDate;
  reason?: string;
  description?: string | null;
};

/* REG-1004 — presenti delle lezioni teoriche (backend `reglo/docs/features/presenze-teoria.md`). */
export type TheoryAttendanceStatus = 'present' | 'proposed';

export type TheoryLessonAttendanceRow = {
  studentId: Uuid;
  name: string;
  firstName: string | null;
  lastName: string | null;
  /** `proposed` = dal QR del quiz in Aula, da confermare con la PUT. */
  status: TheoryAttendanceStatus;
  source: 'manual' | 'aula_qr';
  markedBy: { id: Uuid; name: string } | null;
  markedAt: IsoDate | null;
};

export type TheoryLessonAttendance = {
  lesson: {
    id: Uuid;
    startsAt: IsoDate;
    endsAt: IsoDate;
    description: string | null;
    /** `id` = AutoscuolaInstructor (come `InstructorBlock.instructorId`). */
    instructor: { id: Uuid; name: string };
  };
  rows: TheoryLessonAttendanceRow[];
  presentCount: number;
};

/** Una lezione teorica a cui l'allievo è stato presente (solo confermate). */
export type StudentTheoryLesson = {
  blockId: Uuid;
  startsAt: IsoDate;
  endsAt: IsoDate;
  description: string | null;
  instructor: { id: Uuid; name: string };
};

export type RegisterPushTokenInput = {
  token: string;
  platform: 'ios' | 'android';
  deviceId?: string;
  appVersion?: string;
};

export type UnregisterPushTokenInput = {
  token?: string;
};

export type DateAvailabilityMap = {
  dates: Record<string, boolean>;
  instructorsByDate: Record<string, string[]>;
  holidays?: string[];
  /**
   * Limite settimanale attivo per l'allievo: il limite e le settimane già
   * occupate (chiave = lunedì «YYYY-MM-DD»). `full` = settimana al completo,
   * il calendario ne spegne i giorni. Assente se il limite non c'è o l'allievo
   * ne è esente.
   */
  weeklyLimit?: {
    unit: 'lessons' | 'minutes';
    lessons: number;
    minutes: number;
    weeks: Record<string, { lessons: number; minutes: number; full: boolean }>;
  };
};

export type AutoscuolaHoliday = {
  id: string;
  companyId: string;
  date: string;
  label: string | null;
  createdBy: string | null;
  createdAt: string;
};

export type OutOfAvailabilityAppointment = {
  id: string;
  startsAt: string;
  endsAt: string;
  type: string;
  status: string;
  groupLessonId: string | null;
  studentName: string;
  instructorName: string | null;
  vehicleName: string | null;
  outOfAvailabilityFor: ('instructor' | 'vehicle')[];
};

export type InstructorClusterSettings = {
  bookingSlotDurations?: number[];
  roundedHoursOnly?: boolean;
  appBookingActors?: 'students' | 'instructors' | 'both';
  // REG-426: override "chi prenota" per bucket di percorso patente (moto/auto/pro).
  // Assente/vuoto = nessun override (vale il default cluster o autoscuola).
  appBookingActorsByPath?: {
    moto?: 'students' | 'instructors' | 'both';
    auto?: 'students' | 'instructors' | 'both';
    pro?: 'students' | 'instructors' | 'both';
  };
  // Prenotazione allievi «solo eccezioni» del gruppo (assente = come l'autoscuola).
  studentBookingExceptions?: StudentBookingExceptions;
  studentBookingExceptionsByPath?: {
    moto?: StudentBookingExceptions;
    auto?: StudentBookingExceptions;
    pro?: StudentBookingExceptions;
  };
  instructorBookingMode?: 'manual_full' | 'manual_engine';
  swapEnabled?: boolean;
  studentCancellationEnabled?: boolean;
  swapNotifyMode?: 'all' | 'available_only';
  bookingCutoffEnabled?: boolean;
  bookingCutoffTime?: string;
  weeklyBookingLimitEnabled?: boolean;
  weeklyBookingLimit?: number;
  /** REG-782: limite a guide o a ore (minuti). */
  weeklyBookingLimitUnit?: 'lessons' | 'minutes';
  weeklyBookingLimitMinutes?: number;
  emptySlotNotificationEnabled?: boolean;
  emptySlotNotificationTarget?: 'all' | 'availability_matching';
  emptySlotNotificationTimes?: string[];
  restrictedTimeRangeEnabled?: boolean;
  restrictedTimeRangeStart?: string;
  restrictedTimeRangeEnd?: string;
  weeklyAbsenceEnabled?: boolean;
  availabilityMode?: AvailabilityMode;
};

export type AvailabilityMode = 'default' | 'publication';
export type InstructorPublishedWeek = { id: string; weekStart: string; publishedAt: string };

// ── Instructor Hours ──
export type InstructorHoursDayBreakdown = {
  date: string;
  dayLabel: string;
  totalMinutes: number;
  outsideWorkingHoursMinutes: number;
  appointmentCount: number;
  theoryMinutes: number; // ore di lezione teorica, categoria separata (non guida)
};

export type InstructorHoursEntry = {
  instructorId: string;
  instructorName: string;
  workingHoursStart: string | null;
  workingHoursEnd: string | null;
  weekly: {
    totalMinutes: number;
    outsideWorkingHoursMinutes: number;
    theoryMinutes: number;
    byDay: InstructorHoursDayBreakdown[];
  };
  monthly: {
    monthLabel: string;
    totalMinutes: number;
    outsideWorkingHoursMinutes: number;
    theoryMinutes: number;
  };
};

export type InstructorHoursResponse = InstructorHoursEntry[];

// Range-based reporting (period selector). Buckets = days (span ≤ 14) or weeks.
export type InstructorHoursBucket = {
  key: string;
  label: string;
  startDate: string; // ISO YYYY-MM-DD (day, or week Monday)
  totalMinutes: number;
  outsideWorkingHoursMinutes: number;
  appointmentCount: number;
  theoryMinutes: number; // ore di lezione teorica, categoria separata
};

export type InstructorHoursRange = {
  instructorId: string;
  instructorName: string;
  workingHoursStart: string | null;
  workingHoursEnd: string | null;
  rangeStart: string; // ISO YYYY-MM-DD inclusive
  rangeEnd: string; // ISO YYYY-MM-DD inclusive
  granularity: 'day' | 'week';
  total: { totalMinutes: number; outsideWorkingHoursMinutes: number; appointmentCount: number; theoryMinutes: number };
  buckets: InstructorHoursBucket[];
};

export type InstructorHoursRangeResponse = InstructorHoursRange[];

/** GET/PATCH /api/autoscuole/students/:id/owner (piano titolare/001 fase 3): l'allievo visto dal titolare. */
export type StudentOwnerState = {
  phone: string | null;
  studentPhase: AutoscuolaStudentPhase;
  phasesEnabled: Array<'TEORIA' | 'PRATICA'>;
  hasQuizSeat: boolean;
  bookingBlocked: boolean;
  /** «manual» = dal titolare; «unpaid_threshold» = automatico per debito. */
  bookingBlockReason: string | null;
  bookingBlockUntil: string | null;
  weeklyBookingLimitExempt: boolean;
  assignedInstructorId: string | null;
  autonomousInstructors: Array<{ id: string; name: string }>;
  credits: { available: number; unit: 'lessons' | 'minutes' | string; label: string | null } | null;
};
/** Un campo per richiesta: il primo presente vince (vedi la route). */
export type StudentOwnerPatch =
  | { bookingBlocked: boolean; bookingBlockUntil?: string | null }
  | { weeklyBookingLimitExempt: boolean }
  | { assignedInstructorId: string | null }
  | { phone: string }
  | { creditsDelta: number; creditsUnit?: 'lessons' | 'minutes' }
  | { phase: AutoscuolaStudentPhase; theoryExamDate?: string | null; grantSeat?: boolean };

/** POST /api/autoscuole/company-users: «Aggiungi istruttore» / «Nuovo allievo». */
export type CreateCompanyUserInput =
  | { role: 'INSTRUCTOR'; name: string; email: string; password: string }
  | {
      role: 'STUDENT';
      name: string;
      phone?: string;
      loginWithPhone?: boolean;
      whatsappConsent?: boolean;
      email?: string;
      password?: string;
      licenseCategory?: string;
      transmission?: string;
      studentPhase?: 'AWAITING' | 'TEORIA' | 'PRATICA';
      assignedInstructorId?: string | null;
    };

/** «Invia comunicato» (POST /broadcast, piano titolare/001 fase 4). `role` null = tutti. */
export type BroadcastRole = 'STUDENT' | 'INSTRUCTOR' | 'OWNER';
export type BroadcastInput = { title: string; body: string; role: BroadcastRole | null; dryRun?: boolean };
/** Fase 7 (Segretaria): `GET /voice/overview` (stato della linea + richiamate in attesa) e `GET /voice/calls`. */
export type VoiceCallbackTask = {
  id: string;
  phoneNumber: string;
  reason: string | null;
  status: string;
  createdAt: IsoDate;
  student: { id: string; name: string | null; phone: string | null } | null;
};
export type VoiceOverview = { featureEnabled: boolean; lineOn: boolean; tasks: VoiceCallbackTask[] };
export type VoiceCallRow = {
  id: string;
  fromNumber: string | null;
  status: string;
  outcome: string | null;
  summary: string | null;
  startedAt: IsoDate;
  durationSec: number | null;
  needsCallback: boolean;
  student: { id: string; name: string | null } | null;
};
export type VoiceCallsPage = { items: VoiceCallRow[]; nextCursor: string | null };

/** Sala quiz (titolare): `GET /sala-quiz`, come Impostazioni › Sala quiz del web. `available` = modulo Teoria acceso. */
export type SalaQuizStation = { id: string; name: string; lastSeenAt: string | null; createdAt: string; quizzesThisWeek: number };
export type SalaQuizInfo = { available: boolean; stations: SalaQuizStation[] };

/** Fase 7 (Abbonamento, sola lettura): `GET /plan`, come Area personale › Abbonamento del web. Cifre in centesimi. */
export type CompanyPlanInfo = {
  plan: {
    billingPeriod: 'monthly' | 'annual';
    renewsAt: IsoDate | null;
    instructorSeats: number;
    instructorSeatPriceCents: number;
    voiceEnabled: boolean;
    voicePriceCents: number;
    totalCents: number;
  } | null;
  licensePurchases: { id: string; seats: number; seatPriceCents: number; totalCents: number; purchasedAt: IsoDate }[];
};

/** Fase 7 (Utenti): ruoli dello staff che il titolare può dare o cambiare dall'app. */
export type StaffRole = 'OWNER' | 'INSTRUCTOR_OWNER' | 'INSTRUCTOR';
/** Una riga di `GET /company-users`: persona dello staff (`active`) o invito in attesa (`invited`, id = invito). */
export type CompanyStaffRow = {
  id: string;
  name: string;
  email: string;
  autoscuolaRole: StaffRole;
  status: 'active' | 'invited';
};
export type CompanyStaff = { users: CompanyStaffRow[]; me: string };

export type BroadcastResult = {
  targeted: number;
  sent: number;
  failed: number;
  dryRun?: boolean;
  /** Solo col dry-run: persone per destinatario (`all` = tutti). */
  counts?: Record<'all' | BroadcastRole, number>;
};

/** Cancellazione tardiva o assenza da decidere (GET /students/bootstrap → `late`). */
export type LateCancellation = {
  id: string;
  kind: 'no_show' | 'late_cancellation';
  startsAt: IsoDate;
  cancelledAt: IsoDate | null;
  createdAt: IsoDate;
  timeDeltaMinutes: number | null;
  penaltyCutoffHours: number;
  studentName: string | null;
  studentId: string;
  instructorName: string | null;
  lessonType: string;
  durationMinutes: number;
  studentLateCancellationsCount: number;
  creditApplied: boolean;
};

/** Solo i pezzi di GET /api/autoscuole/students/bootstrap che servono al titolare in app. */
export type StudentsBootstrapLite = {
  late: LateCancellation[];
  quiz: { phasesEnabled: string[]; available: number; signupStartPhase: 'AWAITING' | 'TEORIA' | 'PRATICA' } | null;
  instructors: AutoscuolaInstructor[];
  settings: { weeklyLimit: boolean; defaultLicense: string; defaultTransmission: string } | null;
};

/** GET /api/autoscuole/instructors/overview (piano titolare/001 fase 2). */
export type InstructorAbsenceBlock = {
  id: string;
  instructorId: string;
  startsAt: IsoDate;
  endsAt: IsoDate;
  reason: 'sick_leave' | 'ferie';
};
export type InstructorsOverview = {
  emails: Record<string, string | null>;
  blocks: InstructorAbsenceBlock[];
};

export type CompanyBookingDefaults = {
  bookingSlotDurations: number[];
  roundedHoursOnly: boolean;
  appBookingActors: 'students' | 'instructors' | 'both';
  /** Eccezioni efficaci dell'autoscuola (mai salvate = valore storico). */
  studentBookingExceptions?: StudentBookingExceptions;
  instructorBookingMode: 'manual_full' | 'manual_engine';
  swapEnabled: boolean;
  swapNotifyMode: 'all' | 'available_only';
  bookingCutoffEnabled: boolean;
  bookingCutoffTime: string;
  weeklyBookingLimitEnabled: boolean;
  weeklyBookingLimit: number;
  weeklyBookingLimitUnit?: 'lessons' | 'minutes';
  weeklyBookingLimitMinutes?: number;
  emptySlotNotificationEnabled: boolean;
  emptySlotNotificationTarget: 'all' | 'availability_matching';
  emptySlotNotificationTimes: string[];
  restrictedTimeRangeEnabled: boolean;
  restrictedTimeRangeStart: string;
  restrictedTimeRangeEnd: string;
  weeklyAbsenceEnabled: boolean;
  studentCancellationEnabled: boolean;
  quizEnabled: boolean;
};

// ── Quiz ─────────────────────────────────────────────────────────────────────

/** `AULA` = quiz collettivo di Reglo Aula (contratto 010 §B1): solo nello storico, `passed` sempre null. */
export type QuizSessionMode = 'EXAM' | 'PRACTICE' | 'CHAPTER' | 'REVIEW' | 'TOPIC' | 'SCHEDA' | 'SCHEDA_ESAME' | 'AULA';

/** Il tema di teoria di una domanda, per «Ripassa il tema» (piano 025, contratto 010 §C). */
export type QuizTheoryTopicRef = { chapterNumber: number; slug: string; title: string };
/** Il tema di una sessione `TOPIC` (risultato e storico). */
export type QuizSessionTopic = { id: string; slug: string; title: string; chapterNumber: number };

export type QuizChapterProgress = {
  id: Uuid;
  chapterNumber: number;
  description: string;
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
};

export type QuizQuestion = {
  id: Uuid;
  questionText: string;
  imageUrl: string | null;
  chapterNumber: number;
};

export type QuizQuestionWithAnswer = QuizQuestion & {
  correctAnswer: boolean;
  hint: { title: string; descriptionHtml: string } | null;
  wrongCount?: number;
  timesAnswered?: number;
  correctRate?: number;
  /** Solo nelle domande sbagliate del risultato. */
  theoryTopic?: QuizTheoryTopicRef | null;
};

export type StartQuizSessionInput = {
  mode: QuizSessionMode;
  chapterId?: Uuid;
  /** Obbligatorio per `TOPIC`. */
  topicId?: string;
};

export type StartQuizSessionResult = {
  sessionId: Uuid;
  questions: QuizQuestionWithAnswer[];
  timeLimitSec: number | null;
  totalQuestions: number;
};

export type SubmitQuizAnswerResult = {
  isCorrect: boolean;
  correctAnswer: boolean;
  hint: { title: string; descriptionHtml: string } | null;
  theoryTopic?: QuizTheoryTopicRef | null;
  sessionStatus: 'in_progress' | 'completed' | 'auto_failed';
  correctCount: number;
  wrongCount: number;
};

export type QuizSessionResult = {
  id: Uuid;
  mode: QuizSessionMode;
  status: string;
  passed: boolean | null;
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  durationSec: number | null;
  startedAt: IsoDate;
  completedAt: IsoDate | null;
  timeLimitSec: number | null;
  schedaNumber: number | null;
  chapterDescription: string | null;
  /** Sessioni `TOPIC`: il tema. */
  topic?: QuizSessionTopic | null;
  chaptersBreakdown: Array<{
    chapterNumber: number;
    description: string;
    correct: number;
    wrong: number;
    total: number;
  }>;
  wrongAnswers: QuizQuestionWithAnswer[];
};

export type QuizStudentStats = {
  totalSessions: number;
  examsPassed: number;
  examsFailed: number;
  examPassRate: number;
  readinessScore: number;
  chaptersProgress: QuizChapterProgress[];
  recentSessions: Array<{
    id: Uuid;
    mode: QuizSessionMode;
    completedAt: IsoDate | null;
    passed: boolean | null;
    correctCount: number;
    wrongCount: number;
    totalQuestions: number;
    /** Sessioni `TOPIC`: il tema. */
    topic?: QuizSessionTopic | null;
  }>;
  weakChapters: Array<{
    chapterNumber: number;
    description: string;
    correctRate: number;
  }>;
};

// ── Quiz Schede ──────────────────────────────────────────────────────────────

export type QuizChapterSchedeProgress = {
  id: Uuid;
  chapterNumber: number;
  description: string;
  totalSchede: number;
  completedSchede: number;
  passedSchede: number;
  failedSchede: number;
  correctRate: number;
};

export type QuizSchedaSummary = {
  id: Uuid;
  schedaNumber: number;
  totalQuestions: number;
  status: 'not_started' | 'in_progress' | 'passed' | 'failed';
  errorCount: number | null;
  correctCount: number | null;
  completedAt: IsoDate | null;
  sessionId: Uuid | null;
};

export type QuizChapterSchedeResponse = {
  chapter: { id: Uuid; chapterNumber: number; description: string };
  schede: QuizSchedaSummary[];
  summary: {
    totalSchede: number;
    completedCount: number;
    passedCount: number;
    failedCount: number;
    correctRate: number;
  };
};

export type QuizSchedaQuestionWithAnswer = QuizQuestionWithAnswer & {
  answered: { studentAnswer: boolean; isCorrect: boolean } | null;
};

export type StartSchedaSessionResult = {
  sessionId: Uuid;
  questions: QuizSchedaQuestionWithAnswer[];
  timeLimitSec: null;
  totalQuestions: number;
  schedaNumber: number;
  chapterDescription: string;
  resuming: boolean;
  correctCount: number;
  wrongCount: number;
};

// ── Exam Schede ─────────────────────────────────────────────────────────────

export type ExamSchedeProgressResponse = {
  schede: QuizSchedaSummary[];
  summary: {
    totalSchede: number;
    completedCount: number;
    passedCount: number;
    failedCount: number;
    correctRate: number;
  };
};

export type StartExamSchedaSessionResult = {
  sessionId: Uuid;
  questions: QuizSchedaQuestionWithAnswer[];
  timeLimitSec: number;
  totalQuestions: number;
  schedaNumber: number;
  resuming: boolean;
  correctCount: number;
  wrongCount: number;
};

// Public app config (pre-login) — drives the force-update gate.
export type AppConfig = {
  minSupportedVersion: { ios: string; android: string };
};

// ─── REG-638 Reglo Road ──────────────────────────────────────────────────────
// Contratto: reglo/docs/features/reglo-road.md. Tutte le date sono ISO UTC.

/** Punto GPS: [tMs, lat, lng, speedMs|null, heading|null, accuracyM|null]. */
export type RoadPoint = [number, number, number, number | null, number | null, number | null];

export type RoadLesson = {
  appointmentId: Uuid;
  startsAt: string;
  endsAt: string;
  status: string;
  student: { id: Uuid; name: string } | null;
  instructor: { id: Uuid; name: string; color: string | null } | null;
  /** `licenseCategory` dal REG-753 (assente con un server vecchio): AM/A1/A2/A = guida in moto. */
  vehicle: { id: Uuid; name: string; plate: string | null; licenseCategory?: string } | null;
  /** REG-753: l'auto al seguito di una guida moto (null se non prenotata). */
  followVehicle?: { id: Uuid; name: string; plate: string | null } | null;
  /** REG-753: tipo guida moto; «birilli» → all'avvio si chiede di passarla a «strada». */
  motoLessonType?: 'birilli' | 'strada' | null;
  /** Variante colore dell'auto 3D, già risolta dal server (veicolo → tinta istruttore → bianco). */
  carColor?: string | null;
  /**
   * Ricca 07/11 — solo per la guida IN CORSO: la fine che vale mentre si guida.
   * Con «Mantieni la durata prenotata» e avvio in anticipo è inizio anticipato
   * + durata (partita 8:45 una guida 9:00–10:00 → 9:45); altrimenti = `endsAt`.
   * Assente con un server vecchio: vale `endsAt`.
   */
  roadEndsAt?: string;
  /**
   * REG-836 — solo per la guida IN CORSO: quando Road si chiude da sola (fine
   * prevista + 15 min, o l'ora spostata da «Continua 15 min»). Assente negli
   * esami e con un server vecchio: niente chiusura automatica.
   */
  roadAutoEndAt?: string;
  /** R4 Road Exam: l'esame intero (in esame `student` è null). */
  exam?: { appointmentIds: Uuid[]; studentCount: number; place: string | null; examiners: string[] } | null;
  /** REG-801: l'uscita di gruppo (in gruppo `student` è null). */
  group?: RoadGroupInfo | null;
};

// ─── REG-801 Road per le guide di gruppo ────────────────────────────────────

/** "road" = mappa e GPS; "yard" = piazzale (moto in Birilli), senza mappa. */
export type RoadSurface = 'road' | 'yard';

export type RoadGroupInfo = {
  groupLessonId: Uuid;
  kind: 'standard' | 'moto';
  motoLessonType: 'birilli' | 'strada' | null;
  surface: RoadSurface;
  capacity: number;
  participantCount: number;
};

export type RoadGroupVehicle = { id: Uuid; name: string; plate: string | null; licenseCategory?: string; color?: string | null };

/** Un posto della guida di gruppo (prima di partire). */
export type RoadGroupSeat = {
  appointmentId: Uuid;
  studentId: Uuid;
  name: string;
  status: string;
  vehicle: RoadGroupVehicle | null;
};

/** La guida di gruppo su cui si può entrare in Road adesso (`/road/state`). */
export type RoadGroupLesson = RoadGroupInfo & {
  startsAt: string;
  endsAt: string;
  instructor: { id: Uuid; name: string; color: string | null } | null;
  vehicle: RoadGroupVehicle | null;
  followVehicle: { id: Uuid; name: string; plate: string | null } | null;
  carColor: string | null;
  seats: RoadGroupSeat[];
  /** Gruppo moto senza tipo: prima di partire si chiede «Strada» o «Piazzale». */
  needsSurface: boolean;
  /** Road già avviata (da te o da un collega): si riprende quella. */
  session: { id: Uuid; startedBy: string | null } | null;
};

export type RoadGroupAttendance = 'present' | 'absent' | 'left';

export type RoadParticipant = {
  appointmentId: Uuid;
  studentId: Uuid;
  name: string;
  attendance: RoadGroupAttendance;
  joinedAt: string | null;
  leftAt: string | null;
  vehicle: RoadGroupVehicle | null;
  evaluation?: RoadEvaluationSummary | null;
};

/** «Chi guida adesso» (gruppi auto): un turno alla guida. */
export type RoadTurn = { id: Uuid; studentId: Uuid; startedAt: string; endedAt: string | null };

export type RoadGroupStartInput = {
  groupLessonId: Uuid;
  absentAppointmentIds?: Uuid[];
  surface?: RoadSurface;
};

export type RoadSessionStatus = 'active' | 'completed' | 'abandoned';

export type RoadSession = {
  id: Uuid;
  appointmentId: Uuid;
  status: RoadSessionStatus;
  startedAt: string;
  endedAt: string | null;
  distanceMeters: number;
  durationSec: number;
  lastSeq: number;
  last: {
    lat: number;
    lng: number;
    speed: number | null;
    heading: number | null;
    street: string | null;
    at: string | null;
  } | null;
  /** REG-648: il giro scelto alla partenza (null = senza giro). */
  plan?: RoadStoredPlan | null;
  /** REG-648: a fine guida, le tappe raggiunte. */
  planReached?: { reached: string[]; total: number } | null;
  /** R4: "exam" = Road Exam (solo tracciato); "group" = guida di gruppo (REG-801); assente = guida. */
  mode?: 'lesson' | 'exam' | 'group';
  /** REG-801: dove si svolge l'uscita di gruppo (assente = strada). */
  surface?: RoadSurface;
  groupLessonId?: Uuid | null;
  /** R4: esaminatori dell'esame registrato. */
  examiners?: string[];
  /** REG-836: chiusa da sola alla scadenza («Chiusa da sola alle …» nel riepilogo). */
  autoClosed?: boolean;
};

/** Una tappa del giro della prossima guida (REG-647/648). */
export type RoadPlanStop = {
  key: string;
  source: 'student' | 'school' | 'exam';
  kind: string | null;
  /** La via, o il nome della voce / del percorso d'esame. */
  title: string;
  /** Una riga: «Precedenza da migliorare 3 volte in 2 guide». */
  reason: string;
  lat: number;
  lng: number;
  street?: string | null;
  /** Minuti di strada dalla tappa prima (o dalla partenza). */
  minutes: number;
  errors?: number | null;
  lastAt?: string | null;
  examRouteId: string | null;
  endLat: number | null;
  endLng: number | null;
};

export type RoadPlan = { stops: RoadPlanStop[]; minutes: number };
/** `custom`: giro modificato dall'istruttore (REG-668), tiene il suo ordine. */
export type RoadStoredPlan = RoadPlan & { chosenAt: string; custom?: boolean };
/** REG-668: il giro modificato di una guida futura, salvato sul server. */
export type SavedRoadPlan = RoadPlan & { updatedAt: string };

/** Punto critico dell'allievo: i suoi errori ripetuti (REG-647). */
export type RoadStudentHotspot = {
  key: string;
  kind: string;
  label: string;
  lat: number;
  lng: number;
  street: string | null;
  errors: number;
  sessions: number;
  lastAt: string;
  /** REG-677: l'ultima nota scritta dall'istruttore su quel punto (assente dai backend precedenti). */
  note?: string | null;
  /** REG-677: ripassi «Meglio» / «Ancora no» fatti in guida. */
  checks?: { better: number; worse: number };
  lastCheck?: { outcome: RoadHotspotOutcome; at: string } | null;
  /** REG-677: open = da lavorare, improving = l'ultima volta meglio, overcome = superato. */
  status?: 'open' | 'improving' | 'overcome';
  /** Fix road-fix-allievo: ripetuto in almeno 2 guide (false = solo dall'ultima guida). Assente dai backend precedenti. */
  repeated?: boolean;
  /** Ha segnalazioni dell'ultima guida con l'allievo (solo in guida, da `getRoadPlan`). */
  lastGuide?: boolean;
  /** Zona: lunghezza (50 | 100 | 200) e tratto della zona più recente del punto; null/assente = punto. */
  extentM?: number | null;
  extent?: Array<[number, number]> | null;
};

/** REG-677: com'è andata ripassando sul punto critico. */
export type RoadHotspotOutcome = 'better' | 'worse';

/** REG-677: un ripasso sul punto critico, segnato con un tocco durante la guida. */
export type RoadHotspotCheck = {
  id?: Uuid;
  clientId: string;
  hotspotKey?: string;
  kind: string;
  label: string;
  lat: number;
  lng: number;
  outcome: RoadHotspotOutcome;
  recordedAt: string;
};

export type AddRoadHotspotCheckInput = {
  clientId: string;
  hotspotKey: string;
  kind: string;
  label: string;
  lat: number;
  lng: number;
  outcome: RoadHotspotOutcome;
  recordedAt: string;
};

/** REG-676: una svolta del giro (Google Routes, testo in italiano). */
export type RoadRouteStep = {
  lat: number;
  lng: number;
  /** Manovra di Google (`TURN_RIGHT`, `ROUNDABOUT_LEFT`, …). */
  maneuver: string;
  text: string;
};

export type RoadPlanResponse = {
  planEnabled: boolean;
  planAlertsEnabled: boolean;
  /** Null con «Proponi il giro» spento. */
  plan: RoadPlan | null;
  studentHotspots: RoadStudentHotspot[];
};

/** REG-648/653: la linea suggerita chiusa in sede e l'ordine delle tappe. */
export type RoadPlanRouteResponse = {
  /** `[[lat,lng],…]`, null se la Routes API non risponde. */
  line: Array<[number, number]> | null;
  lengthMeters: number | null;
  /** Le chiavi delle tappe nell'ordine della linea. */
  order: string[];
  /** La sede dove si chiude la linea, o null. */
  end: { lat: number; lng: number } | null;
  /** REG-676: le svolte nell'ordine della linea (assenti dai backend precedenti). */
  steps?: RoadRouteStep[];
};

export type RoadSessionWithLesson = RoadSession & { lesson: RoadLesson };

/** REG-696 + Road novembre R3/R7: modifica di una segnalazione (PATCH), sempre. */
export type UpdateRoadMarkerInput = {
  sentiment?: 'good' | 'bad' | null;
  /** R3: cambio tipo (il server ricalcola l'etichetta). */
  kind?: string;
  lat?: number;
  lng?: number;
  /** R3: via della nuova posizione (dal telefono); senza, la cerca il server. */
  street?: string | null;
  recordedAt?: string;
  note?: string | null;
  /** R7: zona = tratto di 50 | 100 | 200 m; null = torna punto. */
  extentM?: number | null;
  /** REG-801: nei gruppi, l'allievo a cui va la segnalazione. */
  studentId?: Uuid;
  /** REG-832: conferma dell'avviso «Guida di <nome>» (guida di un collega). */
  confirmOtherInstructor?: boolean;
};

/** R7 (Tiziano 10/11/2026): la «zona» è un tratto della strada percorsa, lungo così (metri). */
export const ROAD_MARKER_EXTENTS = [50, 100, 200] as const;
export type RoadMarkerExtentM = (typeof ROAD_MARKER_EXTENTS)[number];

export type RoadMarker = {
  id: Uuid;
  clientId: string;
  /** Chiave base (`stop`, `precedenza`, …) o `custom:<id>`. */
  kind: string;
  label: string;
  note: string | null;
  lat: number;
  lng: number;
  street: string | null;
  /** «Fatto bene» / «da migliorare»; null = neutra (segnalazioni prima del segno). */
  sentiment?: 'good' | 'bad' | null;
  /** R7: zona = tratto di `extentM` metri; null/assente = punto. */
  extentM?: number | null;
  /** R7: il tratto [lat, lng][] calcolato dal server a guida finita (null = non ancora / punto). */
  extent?: Array<[number, number]> | null;
  /** REG-801: nei gruppi, l'allievo della segnalazione. */
  studentId?: Uuid | null;
  recordedAt: string;
  /** REG-832: modificata (o aggiunta, `added`) a guida finita: da chi e quando. */
  edited?: RoadMarkerEdited | null;
};

/** REG-832: la firma «Modificata da / Aggiunta da Nome · data» di una segnalazione. */
export type RoadMarkerEdited = { by: string | null; at: string; added: boolean };

export type RoadCatalog = {
  base: Array<{ key: string; label: string }>;
  custom: Array<{ id: string; label: string }>;
  /** REG-801: gli esercizi del piazzale (`yard:<key>`); assente coi server vecchi. */
  yard?: Array<{ key: string; label: string }>;
};

export type RoadState = {
  roadEnabled: boolean;
  /** REG-648: «Proponi il giro» e «Avvisi delle tappe» (accesi se il server non li manda). */
  planEnabled?: boolean;
  planAlertsEnabled?: boolean;
  catalog: RoadCatalog;
  activeSession: RoadSessionWithLesson | null;
  eligibleLesson: RoadLesson | null;
  /** REG-801: la guida di gruppo di adesso (assente coi server vecchi). */
  eligibleGroupLesson?: RoadGroupLesson | null;
};

export type RoadStartResult = RoadSessionWithLesson & { resumed: boolean };

/** Road libero: veicolo proponibile per una guida che parte adesso. */
export type RoadFreeVehicle = {
  id: Uuid;
  name: string;
  plate: string | null;
  licenseCategory: string;
  transmission: string;
  carColor: string;
  /** Già impegnato in un'altra guida adesso. */
  busy: boolean;
  /** Istruttore che la sta usando adesso (se `busy`). Assente sui backend vecchi. */
  busyWith?: string | null;
  /** «la tua»: esclusiva o preferita dell'istruttore. Assente sui backend vecchi. */
  mine?: boolean;
  /** Prossima guida di oggi con quest'auto («libera fino alle 16:00»). */
  freeUntil?: string | null;
};

/** Allievo suggerito nella tab Road, col motivo (ordine e testi dal server). */
export type RoadSuggestion = {
  id: Uuid;
  name: string;
  kind: 'agenda' | 'exam' | 'idle' | 'frequent';
  /** «Esame il 12 novembre», «Nessuna guida da 9 giorni», «14ª guida · ultima giovedì». */
  reason: string;
  /** «Patente B · 14ª guida · 11 h fatte». */
  detail: string;
};

/** Riassunto per voce delle ultime guide Road di un allievo. */
export type RoadBriefing = {
  /** «L'ultima volta» oppure «Nelle ultime 5 guide». */
  title: string;
  sessions: number;
  lastAt: string;
  lines: Array<{ kind: string; label: string; tone: 'good' | 'bad' | 'neutral'; detail: string | null }>;
};

/** Guida Road recente dell'istruttore (tab Road «Ultime guide»). */
export type RoadRecentSession = RoadSessionWithLesson & {
  markerCount: number;
  markerGood: number;
  markerBad: number;
  thumb: Array<[number, number]>;
};

export type RoadFreeOptions = {
  durations: number[];
  defaultDuration: number;
  vehicles: RoadFreeVehicle[];
  defaultVehicleId: Uuid | null;
  recentStudents: Array<{ id: Uuid; name: string }>;
  /** La guida dell'istruttore di adesso: allora si entra in Road su quella. */
  currentLesson: RoadLesson | null;
  todayCount: number;
  nextLessonAt: string | null;
  /** Allievi con le prenotazioni bloccate adesso. Assente sui backend vecchi. */
  blockedStudentIds?: Uuid[];
  // ── tab Road «mappa corta» (27/10); assenti sui backend vecchi ──
  nextLesson?: { startsAt: string; studentName: string | null } | null;
  suggestions?: RoadSuggestion[];
  /** Briefing per allievo suggerito (chiave = id allievo). */
  briefings?: Record<string, RoadBriefing>;
  /** Ultima guida finita da poco col pagellino da compilare. */
  toClose?: {
    sessionId: Uuid;
    appointmentId: Uuid;
    evalTotal: number;
    evalDone: number;
    /** REG-829: la guida del promemoria (può non essere fra le ultime guide: senza percorso). Assente sui backend vecchi. */
    session?: RoadRecentSession;
  } | null;
  recentSessions?: RoadRecentSession[];
  /** Sede di default con coordinate: pin sulla mappa. */
  headquarters?: { name: string; lat: number; lng: number } | null;
};

export type RoadFreeStartInput = {
  studentId: Uuid;
  vehicleId: Uuid;
  durationMin: number;
  confirmWeeklyLimit?: boolean;
  confirmNoBuffer?: boolean;
  /** L'allievo ha le prenotazioni bloccate: l'istruttore procede comunque (come in agenda). */
  confirmStudentBlocked?: boolean;
  /** REG-649: le tappe scelte; null/assente = senza giro. */
  plan?: RoadPlan | null;
};

export type RoadPointsResult = {
  accepted: boolean;
  duplicate?: boolean;
  /** REG-836: `AUTO_ENDED` = la guida si è chiusa da sola alla scadenza. */
  reason?: 'SESSION_CLOSED' | 'AUTO_ENDED';
};

export type RoadEvaluationSummary = {
  items: Array<{ label: string; scaleMax: number; score: number | null; notApplicable: boolean }>;
  updatedAt: string;
};

export type RoadDetail = RoadSessionWithLesson & {
  markers: RoadMarker[];
  /** [lat, lng, tMs] in ordine. REG-665: traccia pulita (e sulle strade a guida finita). */
  track: Array<[number, number, number]>;
  /** REG-665: soste di almeno 5 minuti (assente dai backend precedenti). */
  stops?: RoadStop[];
  evaluation?: RoadEvaluationSummary | null;
  /** REG-677: i ripassi sui punti critici fatti in questa guida. */
  hotspotChecks?: RoadHotspotCheck[];
  /** REG-801: gruppo, una riga per allievo (presenze, moto, pagellino). */
  participants?: RoadParticipant[];
  /** REG-801: gruppo auto, i turni alla guida. */
  turns?: RoadTurn[];
  /** REG-801: resoconto di un allievo, i suoi tratti separati ([lat, lng, tMs]). */
  segments?: Array<Array<[number, number, number]>>;
  /**
   * REG-801 (29/11): l'uscita di gruppo vista dall'allievo, senza nomi: il giro
   * intero ([lat, lng], vuoto in piazzale), quanto è durata, in quanti erano e
   * i suoi turni come frazioni 0–1 della durata (vuoto senza turni).
   */
  outing?: { track: Array<[number, number]>; present: number; durationSec: number; mine: Array<[number, number]> };
  /**
   * REG-832: le segnalazioni si possono correggere a guida finita (`allowed`);
   * `otherInstructor` = la guida è di un collega, prima serve l'avviso.
   * Assente coi server vecchi, per l'allievo e nelle uscite di gruppo.
   */
  edit?: { allowed: boolean; otherInstructor: boolean };
};

/** REG-665: l'auto è rimasta ferma qui per `minutes` minuti (≥ 5). */
export type RoadStop = { lat: number; lng: number; startMs: number; endMs: number; minutes: number };

/** Punto critico (REG-643/646): dove gli allievi dell'autoscuola sbagliano più spesso. */
export type RoadHotspot = {
  /** `kind~lat4~lng4`: stabile, va nell'URL del dettaglio. */
  key: string;
  kind: string;
  label: string;
  lat: number;
  lng: number;
  street: string | null;
  errors: number;
  students: number;
  sessions: number;
  lastAt: string;
  examRoutes: Array<{ id: Uuid; name: string }>;
};

export type RoadHotspots = {
  from: string;
  to: string;
  hotspots: RoadHotspot[];
  /** Anche le segnalazioni «da migliorare» sotto soglia (stato vuoto). */
  totalErrors: number;
  examRoutes: number;
};

/** Dettaglio di un punto: l'istruttore riceve solo le sue guide (`hiddenSessions` = le altre). */
export type RoadHotspotDetail = {
  hotspot: RoadHotspot;
  sessions: Array<{
    id: Uuid;
    startedAt: string;
    student: { id: Uuid; name: string | null } | null;
    instructor: { id: Uuid; name: string } | null;
    errors: number;
    lastAt: string;
  }>;
  students: Array<{ id: Uuid; name: string | null; errors: number }>;
  hiddenSessions: number;
};

/** Percorso d'esame dell'autoscuola (REG-641), coordinate [lat, lng]. */
export type RoadExamRoute = {
  id: Uuid;
  name: string;
  examSite: string | null;
  licenseCategories: string[];
  path: Array<[number, number]>;
  lengthMeters: number;
  /** R4: esaminatori (vuoto = «Senza esaminatore»); assenti con server vecchi. */
  examiners?: string[];
  /** R4: "exam" = registrato con Road Exam, "drawn" = disegnato dal titolare. */
  origin?: 'drawn' | 'exam';
  /** R4: quando si è svolto l'esame registrato. */
  examAt?: string | null;
  /** R4: via del primo punto («Parte da Via …»); null se non trovata. */
  startStreet?: string | null;
  createdAt?: string;
};

/** R4: percorsi d'esame raggruppati per esaminatore (`?by=examiner`). */
export type RoadExaminerGroup = {
  /** Minuscole; `""` = «Senza esaminatore». */
  key: string;
  name: string | null;
  lastExamAt: string | null;
  routes: RoadExamRoute[];
};

/** Percorso Road di una guida nello storico allievo (`GET /road/students/[id]`). */
export type RoadStudentItem = {
  id: Uuid;
  appointmentId: Uuid;
  status: RoadSessionStatus;
  distanceMeters: number;
  durationSec: number;
  markerCount: number;
  markerGood: number;
  markerBad: number;
  /** Miniatura del percorso: [lat, lng]. */
  thumb: Array<[number, number]>;
  /** REG-660: inizio della guida (assente sui backend vecchi). */
  startedAt?: string;
  /** REG-660: pagellino della guida; null col pagellino spento. */
  evaluation?: { done: number; total: number } | null;
};

/** `GET /road/students/[id]`: guide, briefing e (REG-660) punti dell'allievo. */
export type RoadStudentRoad = {
  items: RoadStudentItem[];
  briefing?: RoadBriefing | null;
  hotspots?: RoadStudentHotspot[];
};

/** Ricca 8+9: ultime tracce dell'allievo (tutti gli istruttori) per il tasto «Storico» in guida. */
export type RoadStudentHistory = {
  items: Array<{ id: string; startedAt: string; track: Array<[number, number]> }>;
};

export type AddRoadMarkerInput = {
  clientId: string;
  kind: string;
  label?: string | null;
  note?: string | null;
  /** REG-801: in piazzale la posizione non serve (la mette il server). */
  lat?: number;
  lng?: number;
  street?: string | null;
  sentiment?: 'good' | 'bad' | null;
  /** R7: zona = tratto di 50 | 100 | 200 m; assente = punto. */
  extentM?: number | null;
  /** REG-801: nei gruppi, l'allievo a cui va la segnalazione (obbligatorio). */
  studentId?: Uuid;
  recordedAt?: string;
  /** REG-832: aggiunta a mano a guida finita (l'ora la ricava il server dal percorso). */
  manual?: boolean;
  /** REG-832: conferma dell'avviso «Guida di <nome>» (guida di un collega). */
  confirmOtherInstructor?: boolean;
};

/** Codici errore delle route Road (`payload.code` del RegloApiError). */
export type RoadErrorCode =
  | 'ROAD_DISABLED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'NOT_ELIGIBLE'
  | 'TOO_EARLY'
  | 'SESSION_CLOSED'
  // REG-801 gruppi
  | 'SURFACE_REQUIRED'
  | 'GROUP_STARTED'
  | 'STUDENT_REQUIRED'
  | 'NOT_PRESENT'
  | 'HAS_MARKERS'
  | 'LAST_PARTICIPANT'
  | 'NOT_GROUP'
  | 'GROUP_MODE'
  | 'INVALID';

// ── REG-850: lettura dei documenti sul telefono (POST /api/documents/read) ──

export type ReadableDocumentKind =
  | 'health_card'
  | 'identity_card'
  | 'passport'
  | 'residence_permit'
  | 'driving_license'
  | 'paper_identity_card';

/** `high` = verificato (cifra di controllo, codice fiscale); `medium` = grafia da guardare; `low` = da controllare. */
export type ReadingConfidence = 'high' | 'medium' | 'low';
export type ReadingSource = 'barcode' | 'mrz' | 'tax_code' | 'text';
export type ReadField<T> = { value: T; confidence: ReadingConfidence; source: ReadingSource };

export type ReadBirthPlace =
  | {
      kind: 'municipality';
      code: string;
      name: string;
      province: string | null;
      today: { code: string; name: string; province: string | null } | null;
    }
  | { kind: 'country'; code: string; name: string | null };

export type DocumentReadFields = {
  firstName?: ReadField<string>;
  lastName?: ReadField<string>;
  taxCode?: ReadField<string>;
  sex?: ReadField<'M' | 'F'>;
  /** `YYYY-MM-DD` */
  birthDate?: ReadField<string>;
  birthPlace?: ReadField<ReadBirthPlace>;
  /** ISO 3166 alpha-3 */
  citizenship?: ReadField<string>;
  documentNumber?: ReadField<string>;
  issuedAt?: ReadField<string>;
  expiresAt?: ReadField<string>;
  issuer?: ReadField<string>;
};

export type DocumentReadingFinding = {
  code: string;
  severity: 'error' | 'review' | 'notice';
  field?: string;
  message: string;
};

export type DocumentReading = {
  kind: ReadableDocumentKind;
  fields: DocumentReadFields;
  mrz: { documentKind: 'passport' | 'identity_card' | 'residence_permit' | 'other'; fullyChecked: boolean } | null;
  findings: DocumentReadingFinding[];
};

export type DocumentReadingInput = {
  kind: ReadableDocumentKind;
  barcodes?: string[];
  lines?: string[];
  known?: {
    taxCode?: string | null;
    firstName?: string | null;
    lastName?: string | null;
    birthDate?: string | null;
    sex?: 'M' | 'F' | null;
  };
};

// ── REG-845/853: anagrafica del fascicolo (GET/PATCH /api/students/me/personal-data) ──

export type PersonalDataPlace = { code: string; name: string | null; province: string | null };

export type PersonalDataView = {
  userId: string;
  displayName: string;
  fields: {
    firstName: string | null;
    lastName: string | null;
    taxCode: string | null;
    sex: 'M' | 'F' | null;
    /** `YYYY-MM-DD` */
    birthDate: string | null;
    birthMunicipality: PersonalDataPlace | null;
    birthCountry: { code: string; name: string | null } | null;
    birthForeignPlace: string | null;
    citizenship: string | null;
    residence: {
      municipality: PersonalDataPlace | null;
      streetType: string | null;
      street: string | null;
      number: string | null;
      postalCode: string | null;
    };
  };
  confirmedAt: string | null;
  /** Solo se nome e cognome mancano: la divisione proposta del nome di oggi. */
  suggestedSplit: { firstName: string; lastName: string } | null;
};

/** Solo i campi che cambiano; `confirm: true` = l'allievo conferma che sono giusti. */
export type PersonalDataPatch = Partial<{
  firstName: string | null;
  lastName: string | null;
  taxCode: string | null;
  sex: 'M' | 'F' | null;
  birthDate: string | null;
  /** Nati in Italia: codice catastale (esclude `birthCountry`). */
  birthMunicipalityCode: string | null;
  /** Nati all'estero: codice Z (esclude `birthMunicipalityCode`). */
  birthCountry: string | null;
  /** ISO 3166 alpha-3 (`ITA`). */
  citizenship: string | null;
  residenceMunicipalityCode: string | null;
  residenceStreetType: string | null;
  residenceStreet: string | null;
  residenceNumber: string | null;
  residencePostalCode: string | null;
  confirm: boolean;
}>;

/** Comune dell'elenco ufficiale (REG-879, `/api/geo/comuni`). */
export type GeoComune = {
  catastale: string;
  nome: string;
  provincia: { sigla: string | null; nome: string | null };
  validoAl: string | null;
  attivo: boolean;
};

/** Stato estero dell'elenco ufficiale (`/api/geo/stati-esteri`). */
export type GeoStatoEstero = { codice: string; nome: string; iso3: string | null };

// ── REG-849/854: documenti del fascicolo (`/api/students/me/documents…`) ──

export type IdentityDocumentType = 'identity_card' | 'paper_identity_card' | 'passport' | 'driving_license';
export type StudentDocumentStatus = 'missing' | 'review' | 'ok' | 'expired';

export type StudentDocumentItem = {
  requirement: { key: string; kind: string; holder: string; label: string; required: boolean; twoSided: boolean };
  status: StudentDocumentStatus;
  document: {
    id: string;
    documentType: string | null;
    number: string | null;
    issuer: string | null;
    issuedAt: string | null;
    expiresAt: string | null;
    confirmedAt: string | null;
    readAt: string | null;
    readData: unknown;
    /** URL firmati di 5 minuti. */
    front: string | null;
    back: string | null;
  } | null;
};

export type DocumentUploadTicket = {
  key: string;
  uploadUrl: string;
  method: 'PUT';
  headers: Record<string, string>;
  expiresIn: number;
};

/** Solo i campi che cambiano; le chiavi arrivano da `createMyDocumentUpload`. */
// ── REG-851/962/857: certificato medico e anamnestico (GET/PUT /api/students/me/medical-certificate, GET …/medical-history) ──

export type MedicalDoctorType = 'monocratic' | 'commission';

export type MedicalCertificateView = {
  caseId: string;
  licenseCategory: string | null;
  protocol: string | null;
  /** `YYYY-MM-DD` */
  visitAt: string | null;
  doctorType: MedicalDoctorType | null;
  expiresAt: string | null;
  restrictionCodes: string[];
  /** Ricerca del protocollo alla Motorizzazione (arriva col collegamento F3). */
  lookupAvailable: boolean;
  state: 'ok' | 'review' | 'missing';
  issues: Array<{ code: string; severity: string; message: string }>;
};

export type MedicalCertificatePatch = Partial<{
  caseId: string;
  protocol: string | null;
  visitAt: string | null;
  doctorType: MedicalDoctorType | null;
}>;

export type MedicalHistoryCase = {
  caseId: string;
  licenseCategory: string | null;
  verifiedAt: string | null;
  verifiedBy: string | null;
};

/** REG-860 — genitore dei minorenni (`GET/PUT /api/students/me/guardian`). */
export type GuardianView = {
  name: string;
  /** `invited` = link pronto, in attesa della firma; `completed` = ha firmato. */
  status: 'invited' | 'completed';
  linkExpiresAt: string | null;
  completedAt: string | null;
};

/** Il link da condividere (sempre lo stesso) e il testo pronto, dal server. */
export type GuardianShareResult = { guardian: GuardianView; share: { url: string; text: string } };

/** REG-858 — contratto e informativa in vigore (`GET /api/students/me/contract`). */
export type StudentContractDoc = { kind: 'contract' | 'privacy'; title: string; body: string };
export type StudentContractState = {
  /** null finché l'autoscuola non pubblica il contratto. */
  contract: { pages: string; docs: StudentContractDoc[] } | null;
  signed: boolean;
  signedAt: string | null;
  minor: boolean;
  guardian: { name: string | null; signed: boolean } | null;
};

export type StudentDocumentPatch = Partial<{
  documentType: IdentityDocumentType | null;
  frontKey: string | null;
  backKey: string | null;
  number: string | null;
  issuer: string | null;
  issuedAt: string | null;
  expiresAt: string | null;
  readData: unknown;
  confirm: boolean;
}>;

/*
 * ── Teoria (piano 025; contratto del backend `reglo/plans/quiz/010-teoria-e-aula-in-app.md` §C) ──
 * Forme del server per la lezione di un tema. Le figure si disegnano SEMPRE da `media` (`imageUrl` è del web).
 */

/** Figura pronta per l'app: URL assoluto e pubblico che non scade, chiave stabile, ritaglio del bianco. */
export type TheoryFigureMedia = {
  url: string;
  /** Percorso senza host («quiz/images/550.gif»): chiave della cache. */
  key: string;
  /** Riquadro utile [x, y, w, h, W, H] in px dell'originale (W×H = immagine intera); null = già piena. */
  crop: [number, number, number, number, number, number] | null;
  /** Il disegno occupa meno del 60% del quadro (segnale col pannello, figure A/B): va mostrato più grande. */
  composite: boolean;
};

export type TheorySourceQuote = { sourceId: string; ref: string; quote: string };

export type TheoryBlock =
  | { type: 'heading'; text: string }
  | { type: 'text'; text: string }
  | { type: 'bullets'; items: string[] }
  | { type: 'rule'; text: string; source: TheorySourceQuote }
  /** «Attenzione nei quiz»: il tranello frequente. */
  | { type: 'quizTrap'; text: string }
  | { type: 'image'; r2Key: string; caption?: string; media: TheoryFigureMedia | null }
  | {
      type: 'sign';
      r2Key: string;
      name: string;
      explanation?: string;
      /** Citazione «fig. II.1» del Regolamento (non l'immagine). */
      figure?: { sourceId: string; ref: string };
      media: TheoryFigureMedia | null;
    }
  | {
      type: 'quizRef';
      questionId: string;
      question: { id: string; questionText: string; media: TheoryFigureMedia | null; correctAnswer: boolean } | null;
    };

export type TheorySource = {
  id: string;
  title: string;
  ref: string;
  url: string | null;
  /** YYYY-MM-DD */
  vigenteAl: string | null;
  notice: string | null;
};

export type TheoryProgress = { attemptedCount: number; correctCount: number };

export type TheoryTopicPage = {
  id: string;
  slug: string;
  title: string;
  /** «company» = lezione riscritta dall'autoscuola. */
  variant: 'base' | 'company';
  baseChanged: boolean;
  updatedAt: string | null;
  blocks: TheoryBlock[];
  quotes: TheorySourceQuote[];
  sources: TheorySource[];
  /** Cambia solo se cambia il contenuto. */
  version: string;
};

/** Un tema nell'elenco (argomento o elenco completo): miniatura sempre come immagine (`coverMedia`). */
export type TheoryTopicSummary = {
  id: string;
  slug: string;
  title: string;
  order: number;
  questionCount: number;
  customized: boolean;
  progress: TheoryProgress | null;
  coverMedia: TheoryFigureMedia | null;
};

/** `GET /api/autoscuole/quiz/teoria`: tutti gli argomenti con tutti i temi (ricerca, «Studia»). */
export type TheoryOverview = {
  id: string;
  chapterNumber: number;
  description: string;
  topics: TheoryTopicSummary[];
}[];

/** `GET /api/autoscuole/quiz/teoria/[n]/temi/[slug]`. */
export type TheoryTopicResponse = {
  chapter: { id: string; chapterNumber: number; description: string };
  topic: TheoryTopicPage & {
    order: number;
    position: number;
    topicCount: number;
    questionCount: number;
    progress: TheoryProgress | null;
  };
  prev: { slug: string; title: string } | null;
  next: { slug: string; title: string } | null;
};

/**
 * `GET /api/autoscuole/quiz/teoria/[n]/completo`: l'argomento con tutte le lezioni. Posizione, totale e
 * precedente/successivo del tema si ricavano dall'ordine di `topics`.
 */
export type TheoryChapterBundle = {
  chapter: { id: string; chapterNumber: number; description: string; totalQuestions: number };
  intro: TheoryTopicPage | null;
  topics: (TheoryTopicSummary & { page: TheoryTopicPage })[];
  version: string;
};

/*
 * ── Reglo Aula dal vivo (piano 025 §2.8–2.9; contratto 010 §C, «AULA — contratto definitivo») ──
 * Route autenticate `/api/autoscuole/aula/live/[code]/{join,state,answer,presence}`. Errori sempre per `code`.
 */
export type AulaLiveStatus = 'LOBBY' | 'QUESTION_OPEN' | 'QUESTION_REVEALED' | 'IN_PROGRESS' | 'REVIEWING' | 'ENDED';

export type AulaLiveQuestion = {
  id: string;
  text: string;
  /** Figura: si disegna SEMPRE da `media` (ritaglio [x, y, w, h, W, H]); `imageUrl`/`imageCrop` sono del web. */
  media: TheoryFigureMedia | null;
  imageUrl: string | null;
  correctAnswer: boolean | null;
};

/** LIVE: la risposta alla domanda corrente. EXAM: le risposte date (e a correzione fatta esito e punteggio). */
export type AulaLiveYou =
  | { answered: boolean; answer: boolean | null; correct: boolean | null }
  | { answers: Record<string, boolean>; perQuestion?: Record<string, boolean>; score?: number; total?: number };

export type AulaLiveSnapshot = {
  code: string;
  title: string | null;
  /** Impronta opaca: si rimanda in `?rev=`, mai confrontata in altro modo. */
  rev: string;
  status: AulaLiveStatus;
  mode: 'LIVE' | 'EXAM';
  names: string[];
  participantCount: number;
  totalQuestions: number;
  /** LIVE: indice della domanda corrente (da 0). */
  currentIndex: number | null;
  answeredCount: number | null;
  question: AulaLiveQuestion | null;
  questions: AulaLiveQuestion[] | null;
  reveal: {
    counts: { correct: number; wrong: number; noAnswer: number };
    results: { name: string; answered: boolean; answer: boolean | null; correct: boolean | null }[];
  } | null;
  summary: {
    total: number;
    accuracy: number | null;
    rows: { name: string; score: number; answered: number }[];
  } | null;
  examResults: { total: number; rows: { name: string; score: number; answered: number }[] } | null;
  you: AulaLiveYou | null;
};

/** `POST …/join`: il nome con cui l'allievo è in classe («Sofia R.») e lo stato attuale. */
export type AulaJoinResult = { name: string; snapshot: AulaLiveSnapshot };

/* ── Piano allievi/005: «Il tuo percorso», timeline delle tappe ─────────────────────────────────────────────
 * GET /api/autoscuole/me/timeline (allievo) e GET /api/autoscuole/students/[id]/timeline (staff). Contratto in
 * `plans/allievi/005-spec-timeline-backend.md`: lista GIÀ ordinata dal server, una sola `next` per patente. */
export type TimelineKind =
  | 'enrollment'
  | 'dossier_complete'
  | 'theory_lessons'
  | 'theory_ready'
  | 'theory_exam'
  | 'pink_sheet'
  | 'first_lesson'
  | 'required_lessons'
  | 'driving_ready'
  | 'driving_exam'
  | 'license';

export type TimelineItem = {
  id: string;
  kind: TimelineKind;
  at: IsoDate | null;
  state: 'done' | 'next' | 'upcoming';
  beforeReglo?: boolean;
  attempt?: number;
  outcome?: 'passed' | 'failed' | null;
  timeTbd?: boolean;
  place?: string | null;
  instructorName?: string | null;
  schoolName?: string | null;
  count?: { done: number; total: number } | null;
  missing?: string[] | null;
  validUntil?: IsoDate | null;
  expired?: boolean;
  deadline?: IsoDate | null;
  markedBy?: { name: string; at: IsoDate } | null;
  ref?: { type: 'exam' | 'lesson'; id: string } | null;
};

export type TimelinePath = { id: string; label: string; items: TimelineItem[] };

export type TimelinePayload = { now: IsoDate; paths: TimelinePath[] };
