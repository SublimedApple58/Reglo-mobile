import { authStorage, createApiClient } from './apiClient';
import {
  AgendaBootstrapParams,
  StudentDrivingProgress,
  AgendaBootstrapPayload,
  AppConfig,
  MaintenanceScope,
  InstructorLinkPreview,
  InstructorLinkResult,
  AuthPayload,
  FirstAccessCompleteInput,
  FirstAccessStartResult,
  AutoscuolaAppointment,
  AutoscuolaAppointmentWithRelations,
  AutoscuolaAvailabilitySlot,
  AgendaInstructorAvailability,
  AutoscuolaCase,
  AutoscuolaCaseWithStudent,
  AutoscuolaDeadlineItem,
  AutoscuolaInstructor,
  AvailabilityMode,
  AutoscuolaOverview,
  AutoscuolaStudent,
  AutoscuolaVehicle,
  AutoscuolaWaitlistOfferWithSlot,
  GroupLesson,
  GroupLessonInvite,
  GroupLessonInvitee,
  CreateGroupLessonInput,
  CancelAppointmentResult,
  CreateAppointmentInput,
  CreateAvailabilitySlotsInput,
  DefaultAvailability,
  CreateBookingRequestInput,
  CreateBookingRequestResult,
  CreateCaseInput,
  CreateInstructorInput,
  CreateSlotsResult,
  CreateStudentInput,
  CreateVehicleInput,
  UpdateInstructorInput,
  LoginInput,
  LogoutPayload,
  MePayload,
  CompleteOnboardingInput,
  StudentAvailabilityPayload,
  StudentRangesByDay,
  StudentOnboarding,
  GetAppointmentsParams,
  UpdateProfileInput,
  WhatsAppPreference,
  RespondWaitlistOfferInput,
  RespondWaitlistOfferResult,
  AutoscuolaSwapOfferWithDetails,
  RespondSwapOfferInput,
  RespondSwapOfferResult,
  InstructorSwapInput,
  RegisterPushTokenInput,
  MobileBookingOptions,
  AvailableSlot,
  SuggestInstructorBookingInput,
  InstructorBookingSuggestion,
  ConfirmInstructorBookingInput,
  ConfirmInstructorBookingBatchInput,
  ConfirmInstructorBookingBatchResult,
  CheckInstructorBookingBatchInput,
  CheckInstructorBookingBatchResult,
  LatestStudentAppointmentNote,
  DeleteAccountInput,
  DeleteAccountPayload,
  SelectCompanyInput,
  SelectCompanyPayload,
  SignupSchool,
  StudentRegisterInput,
  PasswordResetRequestInput,
  PasswordResetVerifyInput,
  PasswordResetConfirmInput,
  PasswordResetConfirmResult,
  UnregisterPushTokenInput,
  RescheduleAppointmentInput,
  RescheduleAppointmentResult,
  AppointmentEvaluation,
  EvaluationSheetConfig,
  SaveEvaluationSheetInput,
  UpdateAppointmentDetailsInput,
  UpdateAppointmentStatusInput,
  UpdateCaseStatusInput,
  UpdateVehicleInput,
  UserPublic,
  UploadMediaPayload,
  UploadSignatureInput,
  UserPhotosPayload,
  AutoscuolaSettings,
  CreateInstructorBlockInput,
  UpdateInstructorBlockInput,
  TheoryLessonAttendance,
  StudentTheoryLesson,
  InstructorBlock,
  AutoscuolaHoliday,
  DailyAvailabilityOverride,
  SetDailyAvailabilityOverrideInput,
  DeleteDailyAvailabilityOverrideInput,
  SetRecurringAvailabilityOverrideInput,
  TimeRange,
  OutOfAvailabilityAppointment,
  DateAvailabilityMap,
  InstructorClusterSettings,
  CompanyBookingDefaults,
  InstructorHoursResponse,
  InstructorHoursRangeResponse,
  InstructorsOverview,
  StudentOwnerState,
  StudentOwnerPatch,
  CreateCompanyUserInput,
  BroadcastInput,
  CompanyPlanInfo,
  SalaQuizInfo,
  VoiceCallsPage,
  VoiceOverview,
  CompanyStaff,
  StaffRole,
  BroadcastResult,
  StudentsBootstrapLite,
  QuizChapterProgress,
  StartQuizSessionInput,
  StartQuizSessionResult,
  SubmitQuizAnswerResult,
  QuizSessionResult,
  QuizStudentStats,
  QuizChapterSchedeProgress,
  QuizChapterSchedeResponse,
  TheoryChapterBundle,
  TheoryOverview,
  TheoryTopicResponse,
  AulaJoinResult,
  AulaLiveSnapshot,
  StartSchedaSessionResult,
  ExamSchedeProgressResponse,
  StartExamSchedaSessionResult,
  AutoscuolaLocation,
  CreateLocationInput,
  UpdateLocationInput,
  StudentPhasePayload,
  StudentDossierPayload,
  TimelinePayload,
  CheckInstructorAvailabilityInput,
  InstructorAvailabilityResult,
  PaymentHistoryEvent,
  RoadState,
  RoadStartResult,
  RoadGroupStartInput,
  RoadGroupAttendance,
  RoadFreeOptions,
  RoadFreeStartInput,
  RoadPlan,
  RoadPlanResponse,
  RoadPlanRouteResponse,
  AddRoadHotspotCheckInput,
  RoadPlanStop,
  SavedRoadPlan,
  RoadDetail,
  RoadExamRoute,
  RoadExaminerGroup,
  RoadStoredPlan,
  RoadHotspotDetail,
  RoadHotspots,
  RoadStudentItem,
  RoadStudentRoad,
  RoadStudentHistory,
  RoadBriefing,
  RoadMarker,
  RoadPoint,
  RoadPointsResult,
  AddRoadMarkerInput,
  UpdateRoadMarkerInput,
  DocumentReading,
  DocumentReadingInput,
  PersonalDataView,
  PersonalDataPatch,
  GeoComune,
  GeoStatoEstero,
  StudentDocumentItem,
  DocumentUploadTicket,
  StudentDocumentPatch,
  MedicalCertificatePatch,
  MedicalCertificateView,
  MedicalHistoryCase,
  GuardianView,
  GuardianShareResult,
  StudentContractState,
} from '../types/regloApi';

export const createRegloApi = (baseUrl?: string) => {
  const client = createApiClient(baseUrl);

  return {
    // Public, pre-login: drives the force-update gate (minimum supported version).
    getAppConfig: async () =>
      client.request<AppConfig>('/api/mobile/app-config'),
    login: async (input: LoginInput) => {
      const payload = await client.request<AuthPayload>('/api/mobile/auth/login', {
        method: 'POST',
        body: input,
      });
      await authStorage.setToken(payload.token);
      await authStorage.setActiveCompanyId(payload.activeCompanyId);
      return payload;
    },
    /** REG-812: il codice di invito esiste? Torna l'autoscuola (e istruttore/luogo). */
    checkSignupCode: async (schoolCode: string) =>
      client.request<SignupSchool>('/api/mobile/auth/student-register/check', {
        method: 'POST',
        body: { schoolCode },
      }),
    /** REG-812: l'email è libera? */
    checkSignupEmail: async (email: string) =>
      client.request<{ emailAvailable: boolean }>('/api/mobile/auth/student-register/check', {
        method: 'POST',
        body: { email },
      }),
    studentRegister: async (input: StudentRegisterInput) => {
      const payload = await client.request<AuthPayload>('/api/mobile/auth/student-register', {
        method: 'POST',
        body: input,
      });
      await authStorage.setToken(payload.token);
      await authStorage.setActiveCompanyId(payload.activeCompanyId);
      return payload;
    },
    // ── «Primo accesso» dell'allievo creato col solo telefono ──
    firstAccessStart: async (phone: string) =>
      client.request<FirstAccessStartResult>('/api/mobile/auth/first-access/start', {
        method: 'POST',
        body: { phone },
      }),
    firstAccessComplete: async (input: FirstAccessCompleteInput) => {
      const payload = await client.request<AuthPayload>('/api/mobile/auth/first-access/complete', {
        method: 'POST',
        body: input,
      });
      await authStorage.setToken(payload.token);
      await authStorage.setActiveCompanyId(payload.activeCompanyId);
      return payload;
    },
    // ── Password reset (OTP via email) ──
    passwordResetRequest: async (input: PasswordResetRequestInput) => {
      // Server always answers 200 with a generic message (no enumeration); the
      // screen shows its own generic copy, so we only care that it didn't throw.
      await client.request<unknown>('/api/mobile/auth/password-reset/request', {
        method: 'POST',
        body: input,
      });
    },
    passwordResetVerify: async (input: PasswordResetVerifyInput) => {
      // Throws RegloApiError (400) when the code is wrong/expired.
      await client.request<unknown>('/api/mobile/auth/password-reset/verify', {
        method: 'POST',
        body: input,
      });
    },
    passwordResetConfirm: async (
      input: PasswordResetConfirmInput,
    ): Promise<PasswordResetConfirmResult> => {
      // On success the server returns the full AuthPayload (auto-login) OR only
      // a message (no company membership). `request` returns `data` or undefined.
      const payload = (await client.request<AuthPayload>(
        '/api/mobile/auth/password-reset/confirm',
        { method: 'POST', body: input },
      )) as AuthPayload | undefined;

      if (payload?.token) {
        await authStorage.setToken(payload.token);
        await authStorage.setActiveCompanyId(payload.activeCompanyId);
        return { autoLogin: true, payload };
      }
      return { autoLogin: false };
    },
    logout: async () => {
      const payload = await client.request<LogoutPayload>('/api/mobile/auth/logout', {
        method: 'POST',
      });
      await authStorage.clear();
      return payload;
    },
    deleteAccount: async (input: DeleteAccountInput = { confirm: true }) =>
      client.request<DeleteAccountPayload>('/api/mobile/auth/delete-account', {
        method: 'POST',
        body: input,
      }),
    me: async () => client.request<MePayload>('/api/mobile/me'),
    /** REG-802 — fine dell'onboarding: il server ricontrolla gli step dovuti. */
    completeOnboarding: async (input: CompleteOnboardingInput) =>
      client.request<{ onboarding: StudentOnboarding | null }>('/api/autoscuole/me/onboarding', {
        method: 'POST',
        body: input,
      }),
    /** REG-802 — le disponibilità a fasce dell'allievo (sempre le sue). */
    getMyAvailability: async () =>
      client.request<StudentAvailabilityPayload>('/api/autoscuole/me/availability'),
    saveMyAvailability: async (ranges: StudentRangesByDay) =>
      client.request<StudentAvailabilityPayload>('/api/autoscuole/me/availability', {
        method: 'PUT',
        body: { ranges },
      }),
    /** REG-802 — disponibilità a fasce di un allievo, per istruttore e titolare (sola lettura). */
    getStudentAvailability: async (studentId: string) =>
      client.request<StudentAvailabilityPayload>(`/api/autoscuole/students/${studentId}/availability`),
    /** «Configura in seguito» (solo prima della fase guide: in fase guide il server risponde 409). */
    snoozeMyAvailability: async () =>
      client.request<{ snoozedUntil: string }>('/api/autoscuole/me/availability/snooze', { method: 'POST' }),
    /** REG-773 — il titolare mette in manutenzione l'autoscuola. Lo sblocco è solo del backoffice. */
    activateMaintenance: async (input: { scope: MaintenanceScope; confirmName: string }) =>
      client.request<{ scope: MaintenanceScope | null; since: string | null }>('/api/autoscuole/maintenance', {
        method: 'POST',
        body: input,
      }),
    selectCompany: async (input: SelectCompanyInput) => {
      const payload = await client.request<SelectCompanyPayload>('/api/mobile/auth/select-company', {
        method: 'POST',
        body: input,
      });
      await authStorage.setActiveCompanyId(payload.activeCompanyId);
      return payload;
    },
    getWhatsAppPreference: async () =>
      client.request<WhatsAppPreference>('/api/mobile/me/whatsapp', { method: 'GET' }),
    setWhatsAppPreference: async (enabled: boolean) =>
      client.request<WhatsAppPreference>('/api/mobile/me/whatsapp', {
        method: 'PATCH',
        body: { enabled },
      }),
    updateProfile: async (input: UpdateProfileInput) =>
      client.request<UserPublic>('/api/mobile/profile', {
        method: 'PATCH',
        body: input,
      }),
    uploadProfilePhoto: async (file: { uri: string; name: string; type: string }) => {
      const form = new FormData();
      // React Native accetta { uri, name, type } come parte multipart.
      form.append('file', file as unknown as Blob);
      return client.request<UploadMediaPayload>('/api/mobile/profile/photo', {
        method: 'POST',
        body: form,
        timeoutMs: 60_000,
      });
    },
    uploadSignature: async (input: UploadSignatureInput) =>
      client.request<UploadMediaPayload>('/api/mobile/profile/signature', {
        method: 'POST',
        body: input,
      }),
    getUserPhotos: async (userIds: string[], instructorIds: string[] = []) =>
      client.request<UserPhotosPayload>('/api/autoscuole/user-photos', {
        params: {
          ids: userIds.join(',') || undefined,
          instructorIds: instructorIds.join(',') || undefined,
        },
      }),
    getAutoscuolaSettings: async () =>
      client.request<AutoscuolaSettings>('/api/autoscuole/settings'),
    getMyPhase: async () =>
      client.request<StudentPhasePayload>('/api/autoscuole/me'),
    // REG-862 — il fascicolo (modulo «Gestionale»): voci, «5 di 8», link ai campi.
    // Piano 018: `supports=requests` = l'app sa mostrare le sole richieste della segreteria ai già iscritti
    // «da non disturbare» (`scope: "requests"`); senza, il server risponde come alle app di prima.
    // Piano allievi/005 — «Il tuo percorso»: le tappe già ordinate (allievo e staff, stesso costruttore lato server).
    getMyTimeline: async () => client.request<TimelinePayload>('/api/autoscuole/me/timeline'),
    getStudentTimeline: async (studentId: string) =>
      client.request<TimelinePayload>(`/api/autoscuole/students/${studentId}/timeline`),
    getMyDossier: async () =>
      client.request<StudentDossierPayload>('/api/autoscuole/me/fascicolo', { params: { supports: 'requests' } }),
    // REG-410 — a self-registered student sets their OWN license path at first
    // access (self-scoped, mirrors the owner-side setter on the web).
    setLicensePath: async (input: { licenseCategory: string; transmission: string }) =>
      client.request<{
        licenseCategory: string;
        transmission: string;
        needsLicensePath: boolean;
      }>('/api/autoscuole/me/license-path', { method: 'PATCH', body: input }),
    // REG-451 — l'allievo si associa a un istruttore dal QR della sua card
    // (o col codice a mano). `code` accetta anche l'URL completo del QR.
    getInstructorLinkPreview: async (code: string) =>
      client.request<InstructorLinkPreview>('/api/autoscuole/me/instructor-link', {
        params: { code },
      }),
    linkInstructor: async (code: string) =>
      client.request<InstructorLinkResult>('/api/autoscuole/me/instructor-link', {
        method: 'POST',
        body: { code },
      }),
    updateAutoscuolaSettings: async (input: Partial<AutoscuolaSettings>) =>
      client.request<AutoscuolaSettings>('/api/autoscuole/settings', {
        method: 'PATCH',
        body: input,
      }),
    // Colori agenda (pannello "Aspetto") — endpoint SCOPED gestibile anche dagli
    // istruttori (non solo titolari): scrive solo i campi colore dell'agenda.
    updateAgendaColorSettings: async (
      input: Partial<
        Pick<
          AutoscuolaSettings,
          | 'agendaColorCriterion'
          | 'agendaColorOverrides'
          | 'agendaColorExceptions'
          | 'automaticLessonMarker'
          | 'automaticLessonMarkerColor'
          | 'agendaShowVehicle'
        >
      >,
    ) =>
      client.request<AutoscuolaSettings>('/api/autoscuole/agenda-colors', {
        method: 'PATCH',
        body: input,
      }),

    getInstructorSettings: async () =>
      client.request<{
        autonomousMode: boolean;
        settings: InstructorClusterSettings;
        companyDefaults: CompanyBookingDefaults;
        students: Array<{ id: string; firstName: string; lastName: string; assignedInstructorId: string | null; licenseCategory?: string | null; transmission?: string | null; studentPhase?: string; examReady?: boolean; examReadyAt?: string | null }>;
        assignedStudentIds: string[];
        /** Codice di invito personale: gli allievi che si registrano con questo codice entrano nel gruppo dell'istruttore. */
        inviteCode?: string | null;
        instructorId?: string;
        autonomousInstructors?: Array<{ id: string; name: string }>;
        publishedWeeks?: Array<{ id: string; weekStart: string; publishedAt: string }>;
      }>('/api/autoscuole/instructor-settings'),

    updateInstructorSettings: async (
      // REG-426: appBookingActors / appBookingActorsByPath accettano anche `null`
      // per AZZERARE il campo (torna al default). Gli altri campi restano com'erano.
      input: Omit<
        Partial<InstructorClusterSettings>,
        | 'appBookingActors'
        | 'appBookingActorsByPath'
        | 'studentBookingExceptions'
        | 'studentBookingExceptionsByPath'
      > & {
        assignStudentIds?: string[];
        appBookingActors?: 'students' | 'instructors' | 'both' | null;
        appBookingActorsByPath?: {
          moto?: 'students' | 'instructors' | 'both';
          auto?: 'students' | 'instructors' | 'both';
          pro?: 'students' | 'instructors' | 'both';
        } | null;
        // `null` = il gruppo torna a ereditare le eccezioni dell'autoscuola.
        studentBookingExceptions?: InstructorClusterSettings['studentBookingExceptions'] | null;
        studentBookingExceptionsByPath?: InstructorClusterSettings['studentBookingExceptionsByPath'] | null;
      },
    ) =>
      client.request<InstructorClusterSettings>('/api/autoscuole/instructor-settings', {
        method: 'PATCH',
        body: input,
      }),

    /**
     * REG-1005: `kind` e `vehicleId` li conosce solo il backend nuovo (`examKinds`
     * in /settings). Il backend di prima li scarta: `kind: 'theory'` si manda
     * SOLO se `backendKnowsTheoryExam`, altrimenti nascerebbe un esame di guida.
     */
    createExam: async (input: { studentIds: string[]; startsAt: string; endsAt?: string; instructorId?: string; notes?: string; examiners?: string[]; kind?: 'driving' | 'theory'; vehicleId?: string | null }) =>
      client.request<{ count: number; kind?: 'driving' | 'theory' }>('/api/autoscuole/exam', {
        method: 'POST',
        body: input,
      }),

    updateExamTime: async (input: { appointmentIds: string[]; startsAt: string; endsAt?: string }) =>
      client.request<unknown>('/api/autoscuole/exam', {
        method: 'PATCH',
        body: input,
      }),
    /**
     * REG-585 — accompagnatori aggiuntivi di un esame. Stessa PATCH dell'orario:
     * è la presenza di `coInstructorIds` a distinguere le due cose. Le righe di
     * un esame sono una per allievo, quindi si mandano tutte.
     */
    updateExamCoInstructors: async (input: { appointmentIds: string[]; coInstructorIds: string[] }) =>
      client.request<unknown>('/api/autoscuole/exam', {
        method: 'PATCH',
        body: input,
      }),

    /**
     * REG-640 — note ed esaminatori di un esame. Stessa PATCH: senza `startsAt`
     * né `coInstructorIds` il BE la legge come modifica dei dettagli. Un campo
     * assente resta com'è.
     */
    updateExamDetails: async (input: { appointmentIds: string[]; notes?: string | null; examiners?: string[]; vehicleId?: string | null }) =>
      client.request<unknown>('/api/autoscuole/exam', {
        method: 'PATCH',
        body: input,
      }),
    /** REG-640 — nomi di esaminatori già usati dall'autoscuola, il più recente prima. */
    getExamExaminerSuggestions: async () =>
      client.request<string[]>('/api/autoscuole/exam/examiners'),

    // ── Group lessons (Guide di gruppo) ──
    getGroupLessons: async (params?: { from?: string; to?: string }) =>
      client.request<GroupLesson[]>('/api/autoscuole/group-lessons', { params }),
    getGroupLesson: async (groupLessonId: string) =>
      client.request<GroupLesson>(`/api/autoscuole/group-lessons/${groupLessonId}`),
    updateGroupLesson: async (input: {
      groupLessonId: string;
      startsAt?: string;
      endsAt?: string;
      instructorId?: string | null;
      vehicleId?: string | null;
      /** Moto group: replace the fleet / change the shared follow car. */
      vehicleIds?: string[];
      followVehicleId?: string | null;
      /** Capienza massima (3 o 4) — il BE rifiuta sotto gli iscritti attuali. */
      capacity?: number;
      notes?: string | null;
      /**
       * REG-585 — i colleghi che la portano insieme al principale. Assente =
       * non toccarli; lista vuota = toglili tutti.
       */
      coInstructorIds?: string[];
    }) => {
      const { groupLessonId, ...body } = input;
      return client.request<unknown>(`/api/autoscuole/group-lessons/${groupLessonId}`, {
        method: 'PATCH',
        body,
      });
    },
    createGroupLesson: async (input: CreateGroupLessonInput) =>
      client.request<{ groupLessonId: string; participants: number; capacity: number }>(
        '/api/autoscuole/group-lessons',
        { method: 'POST', body: input },
      ),
    cancelGroupLesson: async (groupLessonId: string) =>
      client.request<unknown>(`/api/autoscuole/group-lessons/${groupLessonId}`, {
        method: 'DELETE',
      }),
    // Student withdraws themselves from a group lesson they are enrolled in.
    withdrawFromGroupLesson: async (groupLessonId: string) =>
      client.request<unknown>(`/api/autoscuole/group-lessons/${groupLessonId}/withdraw`, {
        method: 'POST',
      }),
    addGroupLessonParticipant: async (groupLessonId: string, studentId: string) =>
      client.request<unknown>(`/api/autoscuole/group-lessons/${groupLessonId}/participants`, {
        method: 'POST',
        body: { studentId },
      }),
    removeGroupLessonParticipant: async (groupLessonId: string, studentId: string) =>
      client.request<unknown>(`/api/autoscuole/group-lessons/${groupLessonId}/participants`, {
        method: 'DELETE',
        params: { studentId },
      }),
    // Presence outcome for a single seat (present/absent) — correctable any time.
    setGroupLessonSeatOutcome: async (
      groupLessonId: string,
      appointmentId: string,
      outcome: 'present' | 'absent',
    ) =>
      client.request<unknown>(`/api/autoscuole/group-lessons/${groupLessonId}/attendance`, {
        method: 'POST',
        body: { appointmentId, outcome },
      }),
    // REG-636 — change one participant's moto (null = a rotazione). A moto held
    // by a sibling is a swap: echo the sibling's seat in swapWithAppointmentId.
    setGroupLessonParticipantMoto: async (
      groupLessonId: string,
      payload: { appointmentId: string; vehicleId: string | null; swapWithAppointmentId?: string | null },
    ) =>
      client.request<unknown>(`/api/autoscuole/group-lessons/${groupLessonId}/participant-moto`, {
        method: 'POST',
        body: payload,
      }),
    markGroupLessonAllPresent: async (groupLessonId: string) =>
      client.request<unknown>(`/api/autoscuole/group-lessons/${groupLessonId}/attendance`, {
        method: 'POST',
        body: { all: true },
      }),
    inviteToGroupLesson: async (groupLessonId: string, expiresInHours?: number) =>
      client.request<{ inviteId: string; invitedCount: number }>(
        `/api/autoscuole/group-lessons/${groupLessonId}/invite`,
        {
          method: 'POST',
          body: { expiresInHours },
          // REG-617: gli invii veri ora partono DOPO la risposta, quindi la
          // richiesta e' corta. Il margine sopra i 15s di default resta come
          // cintura: su un'autoscuola grande il calcolo degli idonei legge
          // comunque qualche centinaio di righe, e un timeout qui si vedeva
          // come "Aborted" su un invito andato a buon fine.
          timeoutMs: 30_000,
        },
      ),
    getEligibleGroupLessonInvitees: async (groupLessonId: string) =>
      client.request<GroupLessonInvitee[]>(
        `/api/autoscuole/group-lessons/${groupLessonId}/eligible-invitees`,
      ),
    getGroupLessonInvites: async (studentId: string, limit?: number, countOnly?: boolean) =>
      client.request<GroupLessonInvite[]>('/api/autoscuole/group-lessons/invites', {
        params: { studentId, limit, ...(countOnly ? { countOnly: '1' } : {}) },
      }),
    respondGroupLessonInvite: async (
      inviteId: string,
      input: { studentId: string; response: 'accept' | 'decline' },
    ) =>
      client.request<{ accepted: boolean; appointmentId?: string }>(
        `/api/autoscuole/group-lessons/invites/${inviteId}/respond`,
        { method: 'POST', body: input },
      ),
    updateStudentGroupLessonOptIn: async (studentId: string, optIn: boolean) =>
      client.request<{ groupLessonsOptIn: boolean }>(
        `/api/autoscuole/students/${studentId}/group-lesson-opt-in`,
        { method: 'PATCH', body: { optIn } },
      ),

    // "Pronto per l'esame" — segnale interno impostabile da istruttore/titolare.
    setStudentExamReady: async (studentId: string, ready: boolean) =>
      client.request<{ examReady: boolean; examReadyAt: string | null }>(
        `/api/autoscuole/students/${studentId}/exam-ready`,
        { method: 'PATCH', body: { ready } },
      ),

    // Luogo di default dell'allievo (REG-392) — impostabile da istruttore/titolare.
    // null = nessun default (il form riparte dalla sede).
    setStudentDefaultLocation: async (studentId: string, locationId: string | null) =>
      client.request<{ defaultLocation: { id: string; name: string } | null; locationIds?: string[] }>(
        `/api/autoscuole/students/${studentId}/default-location`,
        { method: 'PATCH', body: { locationId } },
      ),

    // Luoghi dell'allievo (REG-705): sostituisce la lista; vuota = tutti i luoghi.
    // Il server riallinea il principale e lo restituisce.
    setStudentLocations: async (studentId: string, locationIds: string[]) =>
      client.request<{ locationIds: string[]; defaultLocationId: string | null }>(
        `/api/autoscuole/students/${studentId}/locations`,
        { method: 'PUT', body: { locationIds } },
      ),

    declareWeeklyAbsence: async (input: { weekStart: string }) =>
      client.request<unknown>('/api/autoscuole/weekly-absence', {
        method: 'POST',
        body: input,
      }),

    getWeeklyAbsences: async (weekStart: string) =>
      client.request<Array<{ id: string; weekStart: string }>>('/api/autoscuole/weekly-absence', {
        params: { weekStart },
      }),

    cancelWeeklyAbsence: async (weekStart: string) =>
      client.request<unknown>(`/api/autoscuole/weekly-absence?weekStart=${weekStart}`, {
        method: 'DELETE',
      }),

    getPublishedWeeks: async (params: { instructorId?: string; from?: string; to?: string }) =>
      client.request<Array<{ id: string; weekStart: string; publishedAt: string }>>('/api/autoscuole/availability/published-weeks', {
        params,
      }),

    publishWeek: async (input: { weekStart: string; instructorId?: string }) =>
      client.request<unknown>('/api/autoscuole/availability/published-weeks', {
        method: 'POST',
        body: input,
      }),

    unpublishWeek: async (input: { weekStart: string; instructorId?: string }) =>
      client.request<unknown>('/api/autoscuole/availability/published-weeks', {
        method: 'DELETE',
        body: input,
      }),

    createInstructorSickLeave: async (input: { instructorId?: string; startDate: string; startTime?: string; endDate: string }) =>
      client.request<{ blocksCreated: number; appointmentsCancelled: number }>('/api/autoscuole/instructor-sick-leave', {
        method: 'POST',
        body: input,
      }),

    // REG-794: ferie di un istruttore (il titolare passa `instructorId`, come per la malattia).
    createInstructorVacation: async (input: { instructorId?: string; startDate: string; startTime?: string; endDate: string }) =>
      client.request<{ blocksCreated: number; appointmentsCancelled: number }>('/api/autoscuole/instructor-vacation', {
        method: 'POST',
        body: input,
      }),

    // REG-794 B1: modalità di disponibilità di un istruttore, per il titolare.
    getInstructorAvailabilityMode: async (instructorId: string) =>
      client.request<{ instructorId: string; availabilityMode: AvailabilityMode }>(
        `/api/autoscuole/instructors/${instructorId}/availability-mode`,
      ),
    setInstructorAvailabilityMode: async (instructorId: string, availabilityMode: AvailabilityMode) =>
      client.request<{ instructorId: string; availabilityMode: AvailabilityMode }>(
        `/api/autoscuole/instructors/${instructorId}/availability-mode`,
        { method: 'PATCH', body: { availabilityMode } },
      ),

    getNotifications: async (limit = 20) =>
      client.request<Array<{ id: string; kind: string; data: Record<string, unknown>; createdAt: string }>>('/api/autoscuole/notifications', {
        // REG-758: dichiara i kind che questa build sa mostrare. Il server
        // manda `appointment_created` solo a chi lo dichiara: una build
        // vecchia lo mostrerebbe come una riga vuota e non letta.
        // REG-742: più kind separati da virgola (i params non ripetono la chiave).
        // REG-865/866: «Una cosa da rifare» e «Fascicolo approvato» (flusso unico, 10/12).
        // Piano titolare/001 fase 4: «X ha annullato» nella campanella del titolare.
        // Piano 018: «Completa il tuo fascicolo» (`fascicolo_activated`).
        params: { limit: String(limit), supports: 'appointment_created,student_booked,student_cancellation,lesson_edited_by_colleague,fascicolo_redo,fascicolo_approved,fascicolo_revoked,fascicolo_activated,exam_failed' },
      }),

    getOverview: async () => client.request<AutoscuolaOverview>('/api/autoscuole/overview'),
    getStudents: async (search?: string) =>
      client.request<AutoscuolaStudent[]>('/api/autoscuole/students', {
        params: search ? { search } : undefined,
      }),
    createStudent: async (input: CreateStudentInput) =>
      client.request<AutoscuolaStudent>('/api/autoscuole/students', {
        method: 'POST',
        body: input,
      }),
    getCases: async () => client.request<AutoscuolaCase[]>('/api/autoscuole/cases'),
    createCase: async (input: CreateCaseInput) =>
      client.request<AutoscuolaCase>('/api/autoscuole/cases', {
        method: 'POST',
        body: input,
      }),
    updateCaseStatus: async (caseId: string, input: UpdateCaseStatusInput) =>
      client.request<AutoscuolaCaseWithStudent>(`/api/autoscuole/cases/${caseId}/status`, {
        method: 'PATCH',
        body: input,
      }),
    getAppointments: async (params?: GetAppointmentsParams) =>
      client.request<AutoscuolaAppointmentWithRelations[]>('/api/autoscuole/appointments', {
        params,
      }),
    getAgendaBootstrap: async (params: AgendaBootstrapParams) =>
      client.request<AgendaBootstrapPayload>('/api/autoscuole/agenda/bootstrap', {
        params,
      }),
    getLatestStudentAppointmentNote: async (studentId: string, before?: string) =>
      client.request<LatestStudentAppointmentNote | null>(
        '/api/autoscuole/appointments/latest-note',
        {
          params: before ? { studentId, before } : { studentId },
        }
      ),
    createAppointment: async (input: CreateAppointmentInput) =>
      client.request<AutoscuolaAppointment>('/api/autoscuole/appointments', {
        method: 'POST',
        body: input,
      }),
    updateAppointmentStatus: async (appointmentId: string, input: UpdateAppointmentStatusInput) =>
      client.request<AutoscuolaAppointment>(
        `/api/autoscuole/appointments/${appointmentId}/status`,
        {
          method: 'PATCH',
          body: input,
        }
      ),
    /**
     * Pagellino di una guida: voci dell'autoscuola + punteggi già dati.
     * `client.request` scarta l'involucro {success,data}: qui arriva già `data`.
     */
    getAppointmentEvaluation: async (appointmentId: string) =>
      client.request<AppointmentEvaluation>(
        `/api/autoscuole/appointments/${appointmentId}/evaluation`,
      ),
    updateAppointmentDetails: async (appointmentId: string, input: UpdateAppointmentDetailsInput) =>
      client.request<AutoscuolaAppointment>(`/api/autoscuole/appointments/${appointmentId}`, {
        method: 'PATCH',
        body: input,
      }),
    /**
     * REG-830: il «Salva» unico del foglio guida. Presenza, nota, tipo,
     * pagellino e pagamento in una richiesta; i campi assenti non si toccano.
     * Guida di un collega senza `confirmOtherInstructor`: 409 con
     * `payload.code === 'OTHER_INSTRUCTOR_CONFIRM'` (si mostra l'avviso e si rimanda).
     */
    saveLessonSheet: async (
      appointmentId: string,
      input: {
        status?: 'checked_in' | 'no_show';
        lessonTypes?: string[];
        notes?: string;
        evaluations?: Array<{ itemId: string; score: number | null; notApplicable?: boolean }>;
        manualPaymentStatus?: 'paid' | 'unpaid';
        confirmOtherInstructor?: boolean;
      }
    ) =>
      client.request<{
        status: string;
        manualPaymentStatus: string | null;
        saved: string[];
        paymentEvent?: PaymentHistoryEvent | null;
      }>(`/api/autoscuole/appointments/${appointmentId}`, {
        method: 'PATCH',
        body: { ...input, sheet: true },
      }),
    /**
     * Segna una guida pagata / da pagare (REG-450). `null` azzera lo stato.
     * Permessi (titolare e istruttori, su qualsiasi guida dell'allievo) stanno
     * nel BE: l'errore torna già in italiano, si mostra così com'è.
     * REG-637: `paymentEvent` è la riga di storico appena scritta (null se lo
     * stato era già quello).
     */
    setManualPaymentStatus: async (
      appointmentId: string,
      status: 'paid' | 'unpaid' | null
    ) =>
      client.request<{ manualPaymentStatus: string | null; paymentEvent?: PaymentHistoryEvent | null }>(
        `/api/autoscuole/appointments/${appointmentId}/manual-payment`,
        {
          method: 'PATCH',
          body: { status },
        }
      ),
    checkInstructorAvailability: async (input: CheckInstructorAvailabilityInput) =>
      client.request<InstructorAvailabilityResult>(
        '/api/autoscuole/instructor-availability',
        {
          params: {
            instructorId: input.instructorId,
            startsAt: input.startsAt,
            endsAt: input.endsAt,
            ...(input.excludeAppointmentId
              ? { excludeAppointmentId: input.excludeAppointmentId }
              : {}),
          },
        },
      ),
    /**
     * Configurazione del pagellino dell'autoscuola (Altro → Pagellino).
     * Stesse action del pane Impostazioni web: permessi e archiviazione delle
     * voci tolte stanno lato server.
     */
    getEvaluationSheet: async () =>
      client.request<EvaluationSheetConfig>('/api/autoscuole/evaluation-sheet'),
    saveEvaluationSheet: async (input: SaveEvaluationSheetInput) =>
      client.request<EvaluationSheetConfig>('/api/autoscuole/evaluation-sheet', {
        method: 'PUT',
        body: input,
      }),
    getLocations: async () =>
      client.request<AutoscuolaLocation[]>('/api/autoscuole/locations'),
    createLocation: async (input: CreateLocationInput) =>
      client.request<AutoscuolaLocation>('/api/autoscuole/locations', {
        method: 'POST',
        body: input,
      }),
    updateLocation: async (id: string, input: UpdateLocationInput) =>
      client.request<AutoscuolaLocation>(`/api/autoscuole/locations/${id}`, {
        method: 'PATCH',
        body: input,
      }),
    deleteLocation: async (id: string) =>
      client.request<null>(`/api/autoscuole/locations/${id}`, { method: 'DELETE' }),
    /**
     * Esito esame (REG-513). `licenseNumber` omesso = non tocca il numero già
     * registrato: sull'app si segna l'esito, il numero lo inserisce chi ha la
     * tastiera davanti dal web.
     */
    setExamOutcome: async (
      appointmentId: string,
      outcome: 'idoneo' | 'respinto' | 'assente' | null,
    ) =>
      // `request` restituisce già `data`. REG-1005: `examKind` ed `effects` solo dal backend nuovo.
      client.request<{
        promoted?: boolean;
        examKind?: 'driving' | 'theory';
        effects?: { phase: 'PRATICA' | 'PATENTATO' | null; pinkSheetExpiresAt: string | null; attempt: number | null };
      } | null>(
        `/api/autoscuole/appointments/${appointmentId}/exam-outcome`,
        { method: 'POST', body: { outcome } },
      ),
    cancelAppointment: async (appointmentId: string) =>
      client.request<CancelAppointmentResult>(
        `/api/autoscuole/appointments/${appointmentId}/cancel`,
        {
          method: 'POST',
        }
      ),
    /**
     * Annullamento staff di una guida futura (REG-587): stesso percorso del web
     * (rilascia gli slot, notifica l'allievo, applica la regola del preavviso).
     * `fault: 'school'` = imprevisto dell'autoscuola → nessuna penale e la guida
     * non entra nella coda "Cancellazioni tardive".
     */
    annulAppointment: async (appointmentId: string, fault: 'student' | 'school') =>
      client.request<{ isLate: boolean; coverage: 'credit' | 'money' | 'none'; fault: 'student' | 'school' }>(
        `/api/autoscuole/appointments/${appointmentId}/annul`,
        { method: 'POST', body: { fault } },
      ),
    permanentlyCancelAppointment: async (appointmentId: string) =>
      client.request<{ success: boolean; message?: string }>(
        `/api/autoscuole/appointments/${appointmentId}/permanent-cancel`,
        {
          method: 'POST',
        }
      ),
    rescheduleAppointment: async (
      appointmentId: string,
      input: RescheduleAppointmentInput,
    ) =>
      client.request<RescheduleAppointmentResult>(
        `/api/autoscuole/appointments/${appointmentId}/reschedule`,
        {
          method: 'PATCH',
          body: input,
        },
      ),
    getOutOfAvailabilityAppointments: async (instructorId?: string) =>
      client.request<OutOfAvailabilityAppointment[]>(
        '/api/autoscuole/appointments/out-of-availability',
        {
          params: instructorId ? { instructorId } : {},
        }
      ),
    approveAvailabilityOverride: async (appointmentId: string) =>
      client.request<{ success: boolean }>(
        `/api/autoscuole/appointments/${appointmentId}/approve-override`,
        {
          method: 'POST',
        }
      ),
    getInstructors: async () =>
      client.request<AutoscuolaInstructor[]>('/api/autoscuole/instructors'),
    /**
     * Piano titolare/001 fase 2: email di ogni istruttore e malattie/ferie dalle ultime due settimane in avanti,
     * in una lettura (la stessa GET della pagina Istruttori del web). Solo staff.
     */
    getInstructorsOverview: async () =>
      client.request<InstructorsOverview>('/api/autoscuole/instructors/overview'),

    // ── Piano titolare/001 fase 3: allievi, nuovi utenti, cancellazioni tardive (route nuove del web) ──
    getStudentOwnerState: async (studentId: string) =>
      client.request<StudentOwnerState>(`/api/autoscuole/students/${studentId}/owner`),
    updateStudentOwner: async (studentId: string, patch: StudentOwnerPatch) =>
      client.request<StudentOwnerState>(`/api/autoscuole/students/${studentId}/owner`, { method: 'PATCH', body: patch }),
    createCompanyUser: async (input: CreateCompanyUserInput) =>
      client.request<unknown>('/api/autoscuole/company-users', { method: 'POST', body: input }),
    /** La stessa GET della lista Allievi del web: qui servono cancellazioni tardive, quiz, istruttori, impostazioni. */
    getStudentsBootstrap: async () =>
      client.request<StudentsBootstrapLite>('/api/autoscuole/students/bootstrap'),
    /**
     * «Invia comunicato» (titolare, piano titolare/001 fase 4): la push a tutti o a un ruolo, come il web. Con
     * `dryRun` non invia niente e torna i conteggi per ruolo (`counts`).
     */
    sendBroadcast: async (input: BroadcastInput) =>
      client.request<BroadcastResult>('/api/autoscuole/broadcast', { method: 'POST', body: input }),
    /** Fase 7 (Utenti): staff e inviti in attesa, cambio ruolo, rimozione, invito e ritiro dell'invito. */
    getVoiceOverview: async () => client.request<VoiceOverview>('/api/autoscuole/voice/overview'),
    getVoiceCalls: async (limit = 20) =>
      client.request<VoiceCallsPage>('/api/autoscuole/voice/calls', { params: { limit } }),
    getCompanyPlan: async () => client.request<CompanyPlanInfo>('/api/autoscuole/plan'),
    /** Sala quiz (titolare): postazioni collegate e codice a 6 cifre per collegarne una nuova. */
    getSalaQuiz: async () => client.request<SalaQuizInfo>('/api/autoscuole/sala-quiz'),
    createSalaQuizPairingCode: async () =>
      client.request<{ code: string; expiresAt: string }>('/api/autoscuole/sala-quiz/pairing-code', { method: 'POST' }),
    getCompanyStaff: async () => client.request<CompanyStaff>('/api/autoscuole/company-users'),
    setStaffRole: async (userId: string, autoscuolaRole: StaffRole) =>
      client.request<unknown>(`/api/autoscuole/company-users/${userId}`, { method: 'PATCH', body: { autoscuolaRole } }),
    removeStaff: async (userId: string) =>
      client.request<unknown>(`/api/autoscuole/company-users/${userId}`, { method: 'DELETE' }),
    inviteStaff: async (email: string, autoscuolaRole: StaffRole) =>
      client.request<unknown>('/api/autoscuole/company-users/invites', { method: 'POST', body: { email, autoscuolaRole } }),
    cancelStaffInvite: async (inviteId: string) =>
      client.request<unknown>(`/api/autoscuole/company-users/invites/${inviteId}`, { method: 'DELETE' }),
    /** Fase 7: «Togli dall'agenda» per le guide annullate di un blocco (solo visivo, REG-623). */
    dismissCancelledFromAgenda: async (appointmentIds: string[]) =>
      client.request<{ dismissed: number }>('/api/autoscuole/appointments/dismiss-cancelled', {
        method: 'POST',
        body: { appointmentIds },
      }),
    /** Fase 7: nota del giorno dell'agenda (REG-632); testo vuoto = la toglie. */
    saveDayNote: async (date: string, text: string) =>
      client.request<{ date: string; text: string | null }>('/api/autoscuole/day-notes', {
        method: 'PUT',
        body: { date, text },
      }),
    resolveLateCancellation: async (appointmentId: string, action: 'charge' | 'dismiss') =>
      client.request<unknown>(`/api/autoscuole/late-cancellations/${appointmentId}`, { method: 'POST', body: { action } }),
    createInstructor: async (input: CreateInstructorInput) =>
      client.request<AutoscuolaInstructor>('/api/autoscuole/instructors', {
        method: 'POST',
        body: input,
      }),
    updateInstructor: async (instructorId: string, input: UpdateInstructorInput) =>
      client.request<AutoscuolaInstructor>(`/api/autoscuole/instructors/${instructorId}`, {
        method: 'PATCH',
        body: input,
      }),
    getVehicles: async () => client.request<AutoscuolaVehicle[]>('/api/autoscuole/vehicles'),
    createVehicle: async (input: CreateVehicleInput) =>
      client.request<AutoscuolaVehicle>('/api/autoscuole/vehicles', {
        method: 'POST',
        body: input,
      }),
    updateVehicle: async (vehicleId: string, input: UpdateVehicleInput) =>
      client.request<AutoscuolaVehicle>(`/api/autoscuole/vehicles/${vehicleId}`, {
        method: 'PATCH',
        body: input,
      }),
    deleteVehicle: async (vehicleId: string) =>
      client.request<AutoscuolaVehicle>(`/api/autoscuole/vehicles/${vehicleId}`, {
        method: 'DELETE',
      }),
    getDeadlines: async () =>
      client.request<AutoscuolaDeadlineItem[]>('/api/autoscuole/deadlines'),

    createAvailabilitySlots: async (input: CreateAvailabilitySlotsInput) =>
      client.request<CreateSlotsResult>('/api/autoscuole/availability/slots', {
        method: 'POST',
        body: input,
      }),
    deleteAvailabilitySlots: async (input: CreateAvailabilitySlotsInput) =>
      client.request<CreateSlotsResult>('/api/autoscuole/availability/slots', {
        method: 'DELETE',
        body: input,
      }),
    getAvailabilitySlots: async (params: {
      ownerType: string;
      // Senza ownerId (REG-794): gli slot di TUTTI gli istruttori dell'autoscuola.
      ownerId?: string;
      date?: string;
      // Inclusive date range — when both are set the backend returns slots for
      // every day in [from, to] in one response (one round-trip for a week).
      from?: string;
      to?: string;
    }) =>
      client.request<AutoscuolaAvailabilitySlot[]>('/api/autoscuole/availability/slots', {
        params,
      }),
    /**
     * REG-795: disponibilità di TUTTI gli istruttori come nell'agenda web.
     * `from` e `to` in `YYYY-MM-DD`, `to` escluso (1–42 giorni). Solo titolari.
     */
    getAgendaAvailability: async (params: { from: string; to: string }) =>
      client.request<AgendaInstructorAvailability[]>('/api/autoscuole/agenda/availability', {
        params,
      }),
    setDailyAvailabilityOverride: async (input: SetDailyAvailabilityOverrideInput) =>
      client.request<DailyAvailabilityOverride>('/api/autoscuole/availability/overrides', {
        method: 'POST',
        body: input,
      }),
    deleteDailyAvailabilityOverride: async (input: DeleteDailyAvailabilityOverrideInput) =>
      client.request<void>('/api/autoscuole/availability/overrides', {
        method: 'DELETE',
        body: input,
      }),
    setRecurringAvailabilityOverride: async (input: SetRecurringAvailabilityOverrideInput) =>
      client.request<{ count: number }>('/api/autoscuole/availability/overrides/recurring', {
        method: 'POST',
        body: input,
      }),
    getDefaultAvailability: async (params: {
      ownerType: string;
      ownerId: string;
    }) =>
      client.request<DefaultAvailability | null>('/api/autoscuole/availability/default', {
        params,
      }),
    getDailyAvailabilityOverrides: async (params: {
      ownerType: 'instructor' | 'vehicle';
      ownerId: string;
      from?: string;
      to?: string;
    }) =>
      client.request<DailyAvailabilityOverride[]>('/api/autoscuole/availability/overrides', {
        params,
      }),
    createBookingRequest: async (input: CreateBookingRequestInput) =>
      client.request<CreateBookingRequestResult>('/api/autoscuole/booking-requests', {
        method: 'POST',
        body: input,
      }),
    getBookingOptions: async (studentId: string) =>
      client.request<MobileBookingOptions>('/api/autoscuole/booking-options', {
        params: { studentId },
      }),
    getAvailableSlots: async (params: {
      studentId: string;
      date: string;
      durationMinutes: number;
      lessonType?: string;
      instructorId?: string;
    }) =>
      client.request<AvailableSlot[]>('/api/autoscuole/available-slots', {
        params,
      }),
    getDateAvailability: async (params: {
      studentId: string;
      from: string;
      to: string;
    }) =>
      client.request<DateAvailabilityMap>('/api/autoscuole/date-availability', {
        params,
      }),
    suggestInstructorBooking: async (input: SuggestInstructorBookingInput) =>
      client.request<InstructorBookingSuggestion>('/api/autoscuole/instructor-bookings/suggest', {
        method: 'POST',
        body: input,
      }),
    /**
     * Minuti grezzi al volante per allievo (tutta la storia): solo per le ore
     * del foglio Road «Con chi guidi?». NON è l'obbligo: quello è
     * `getStudentsDrivingProgress` (REG-838).
     */
    getStudentsCompletedHours: async () =>
      client.request<Record<string, number>>('/api/autoscuole/students/completed-hours'),
    /**
     * REG-838: obbligo guide per allievo (solo chi ha guide completate; chi
     * manca è a 0). Con `studentId` solo quell'allievo.
     */
    getStudentsDrivingProgress: async (studentId?: string) =>
      client.request<Record<string, StudentDrivingProgress>>('/api/autoscuole/students/driving-progress', {
        params: studentId ? { studentId } : undefined,
      }),
    confirmInstructorBooking: async (input: ConfirmInstructorBookingInput) =>
      client.request<AutoscuolaAppointment>('/api/autoscuole/instructor-bookings/confirm', {
        method: 'POST',
        body: input,
      }),
    confirmInstructorBookingBatch: async (input: ConfirmInstructorBookingBatchInput) =>
      client.request<ConfirmInstructorBookingBatchResult>('/api/autoscuole/instructor-bookings/confirm-batch', {
        method: 'POST',
        body: input,
      }),
    /**
     * Prova a vuoto della prenotazione multipla (REG-608): non crea niente,
     * dice quali date sono libere, perche' le altre no e quali auto al seguito
     * sono libere in ciascuno slot. Non controlla il limite settimanale —
     * quella conferma resta sulla creazione vera.
     */
    checkInstructorBookingBatch: async (input: CheckInstructorBookingBatchInput) =>
      client.request<CheckInstructorBookingBatchResult>('/api/autoscuole/instructor-bookings/check-batch', {
        method: 'POST',
        body: input,
      }),
    getInstructorBlocks: async (params: { instructorId?: string; from?: string; to?: string; reason?: string }) =>
      client.request<InstructorBlock[]>('/api/autoscuole/instructor-blocks', {
        params,
      }),
    createInstructorBlock: async (input: CreateInstructorBlockInput) =>
      client.request<InstructorBlock>('/api/autoscuole/instructor-blocks', {
        method: 'POST',
        body: input,
      }),
    updateInstructorBlock: async (blockId: string, input: UpdateInstructorBlockInput) =>
      client.request<InstructorBlock>(`/api/autoscuole/instructor-blocks/${blockId}`, {
        method: 'PATCH',
        body: input,
      }),
    deleteInstructorBlock: async (blockId: string) =>
      client.request<{ deleted: boolean }>(`/api/autoscuole/instructor-blocks/${blockId}`, {
        method: 'DELETE',
      }),
    // REG-1004 — presenti di una lezione teorica (staff).
    getTheoryAttendance: async (blockId: string) =>
      client.request<TheoryLessonAttendance>(`/api/autoscuole/theory-lessons/${blockId}/attendance`),
    // Sostituzione completa: gli elencati diventano presenti (i proposti si confermano), gli altri si tolgono.
    saveTheoryAttendance: async (blockId: string, studentIds: string[]) =>
      client.request<TheoryLessonAttendance>(`/api/autoscuole/theory-lessons/${blockId}/attendance`, {
        method: 'PUT',
        body: { studentIds },
      }),
    getStudentTheoryLessons: async (studentId: string) =>
      client.request<StudentTheoryLesson[]>(`/api/autoscuole/students/${studentId}/theory-attendance`),
    getMyTheoryLessons: async () =>
      client.request<{ count: number; lessons: StudentTheoryLesson[] }>('/api/autoscuole/me/theory-attendance'),
    getHolidays: async (params: { from: string; to: string }) =>
      client.request<AutoscuolaHoliday[]>('/api/autoscuole/holidays', {
        params,
      }),
    // Giorno singolo (`date`) o intervallo (`from`/`to`, come «Segna festivo» del web).
    createHoliday: async (
      input: { date: string; label?: string; cancelAppointments: boolean } | { from: string; to: string; label?: string; cancelAppointments: boolean },
    ) =>
      client.request<{ holiday: AutoscuolaHoliday; cancelledCount: number }>('/api/autoscuole/holidays', {
        method: 'POST',
        body: input,
      }),
    deleteHoliday: async (input: { date: string }) =>
      client.request<{ success: boolean }>('/api/autoscuole/holidays', {
        method: 'DELETE',
        body: input,
      }),
    respondWaitlistOffer: async (offerId: string, input: RespondWaitlistOfferInput) =>
      client.request<RespondWaitlistOfferResult>(
        `/api/autoscuole/waitlist/offers/${offerId}/respond`,
        {
          method: 'POST',
          body: input,
        }
      ),
    getWaitlistOffers: async (studentId: string, limit?: number) =>
      client.request<AutoscuolaWaitlistOfferWithSlot[]>('/api/autoscuole/waitlist/offers', {
        params: { studentId, limit },
      }),
    createSwapOffer: async (appointmentId: string) =>
      client.request<{ id: string }>('/api/autoscuole/swap/create', {
        method: 'POST',
        body: { appointmentId },
      }),
    getSwapOffers: async (studentId: string, limit?: number) =>
      client.request<AutoscuolaSwapOfferWithDetails[]>('/api/autoscuole/swap/offers', {
        params: { studentId, limit },
      }),
    getMySwapOffers: async (studentId: string) =>
      client.request<AutoscuolaSwapOfferWithDetails[]>('/api/autoscuole/swap/my-offers', {
        params: { studentId },
      }),
    cancelSwapOffer: async (offerId: string, studentId: string) =>
      client.request<{ cancelled: boolean }>(
        `/api/autoscuole/swap/offers/${offerId}/cancel`,
        {
          method: 'POST',
          body: { studentId },
        },
      ),
    getMyAcceptedSwaps: async (studentId: string) =>
      client.request<Array<{
        id: string;
        acceptedByName: string;
        appointmentDate: string;
        appointmentTime: string;
        instructorName: string;
        vehicleName: string;
        appointmentType: string;
        acceptedAt: string;
      }>>('/api/autoscuole/swap/my-accepted', {
        params: { studentId },
      }),
    respondSwapOffer: async (offerId: string, input: RespondSwapOfferInput) =>
      client.request<RespondSwapOfferResult>(
        `/api/autoscuole/swap/offers/${offerId}/respond`,
        {
          method: 'POST',
          body: input,
        },
      ),
    instructorSwapAppointments: async (input: InstructorSwapInput) =>
      client.request<{ message: string }>('/api/autoscuole/swap/instructor-swap', {
        method: 'POST',
        body: input,
      }),
    registerPushToken: async (input: RegisterPushTokenInput) =>
      client.request<{ id: string }>('/api/mobile/push/register', {
        method: 'POST',
        body: input,
      }),
    unregisterPushToken: async (input: UnregisterPushTokenInput = {}) =>
      client.request<{ count: number }>('/api/mobile/push/unregister', {
        method: 'POST',
        body: input,
      }),
    getInstructorHours: async (params: { weekStart: string; monthStart?: string }) => {
      const qs = new URLSearchParams({ weekStart: params.weekStart });
      if (params.monthStart) qs.set('monthStart', params.monthStart);
      return client.request<InstructorHoursResponse>(
        `/api/autoscuole/instructor-hours?${qs.toString()}`
      );
    },
    getInstructorHoursRange: async (params: { from: string; to: string; instructorId?: string }) => {
      const qs = new URLSearchParams({ from: params.from, to: params.to });
      // Facoltativo: il titolare-istruttore senza id riceve TUTTI gli istruttori.
      if (params.instructorId) qs.set('instructorId', params.instructorId);
      return client.request<InstructorHoursRangeResponse>(
        `/api/autoscuole/instructor-hours?${qs.toString()}`
      );
    },

    // ── Quiz ──────────────────────────────────────────────────────
    getQuizChapters: async () =>
      client.request<QuizChapterProgress[]>('/api/autoscuole/quiz/chapters'),
    startQuizSession: async (input: StartQuizSessionInput) =>
      client.request<StartQuizSessionResult>('/api/autoscuole/quiz/sessions', {
        method: 'POST',
        body: input,
      }),
    submitQuizAnswer: async (
      sessionId: string,
      body: { questionId: string; answer: boolean }
    ) =>
      client.request<SubmitQuizAnswerResult>(
        `/api/autoscuole/quiz/sessions/${sessionId}/answer`,
        { method: 'POST', body }
      ),
    completeQuizSession: async (sessionId: string) =>
      client.request<{ sessionId: string; passed: boolean | null; correctCount: number; wrongCount: number; totalQuestions: number }>(
        `/api/autoscuole/quiz/sessions/${sessionId}/complete`,
        { method: 'POST' }
      ),
    abandonQuizSession: async (sessionId: string) =>
      client.request<{ sessionId: string }>(
        `/api/autoscuole/quiz/sessions/${sessionId}/abandon`,
        { method: 'POST' }
      ),
    getQuizSessionResult: async (sessionId: string) =>
      client.request<QuizSessionResult>(
        `/api/autoscuole/quiz/sessions/${sessionId}`
      ),
    getQuizStudentStats: async () =>
      client.request<QuizStudentStats>('/api/autoscuole/quiz/stats'),

    // ── Teoria (piano 025, contratto 010 §C) ─────────────────────
    /** Tutti gli argomenti con tutti i temi (miniatura e progressi per tema). */
    getTheoryOverview: async () =>
      client.request<TheoryOverview>('/api/autoscuole/quiz/teoria'),
    /** Un argomento con TUTTE le lezioni dei suoi temi, in una chiamata (precarico all'apertura dell'argomento). */
    getTheoryChapterBundle: async (chapterNumber: number) =>
      client.request<TheoryChapterBundle>(`/api/autoscuole/quiz/teoria/${chapterNumber}/completo`),
    /** La lezione di un tema. */
    getTheoryTopic: async (chapterNumber: number, slug: string) =>
      client.request<TheoryTopicResponse>(
        `/api/autoscuole/quiz/teoria/${chapterNumber}/temi/${encodeURIComponent(slug)}`,
      ),

    // ── Reglo Aula dal vivo (piano 025, contratto 010 §C) ────────
    // Il codice si manda pulito (maiuscolo, senza spazi): il server lo normalizza comunque.
    /** Entra col proprio account (idempotente: rientrare riprende lo stesso posto). */
    aulaJoin: async (code: string) =>
      client.request<AulaJoinResult>(`/api/autoscuole/aula/live/${encodeURIComponent(code)}/join`, { method: 'POST' }),
    /** Lo stato; `null` se `rev` è quello attuale (204). Vale anche come battito di presenza. */
    aulaState: async (code: string, rev: string | null) =>
      (await client.request<AulaLiveSnapshot | null>(`/api/autoscuole/aula/live/${encodeURIComponent(code)}/state`, {
        params: rev ? { rev } : undefined,
        timeoutMs: 8_000,
      })) ?? null,
    /** LIVE: risponde alla domanda aperta (ridarla sovrascrive). EXAM: `questionId` obbligatorio. */
    aulaAnswer: async (code: string, body: { answer: boolean; questionId?: string }) =>
      client.request<unknown>(`/api/autoscuole/aula/live/${encodeURIComponent(code)}/answer`, { method: 'POST', body }),
    /** App in background → `away: true`, di nuovo attiva → `false`. */
    aulaPresence: async (code: string, away: boolean) =>
      client.request<unknown>(`/api/autoscuole/aula/live/${encodeURIComponent(code)}/presence`, { method: 'POST', body: { away } }),

    // ── Quiz Schede ──────────────────────────────────────────────
    getChaptersWithSchedeProgress: async () =>
      client.request<QuizChapterSchedeProgress[]>('/api/autoscuole/quiz/chapters-schede'),
    getChapterSchede: async (chapterId: string) =>
      client.request<QuizChapterSchedeResponse>(
        `/api/autoscuole/quiz/chapters/${chapterId}/schede`,
      ),
    startSchedaSession: async (schedaId: string) =>
      client.request<StartSchedaSessionResult>(
        `/api/autoscuole/quiz/schede/${schedaId}/start`,
        { method: 'POST' },
      ),

    // ── Reglo Road (REG-638) ─────────────────────────────────────
    // Contratto: reglo/docs/features/reglo-road.md. Errori: RegloApiError con
    // `payload.code` (ROAD_DISABLED, FORBIDDEN, NOT_FOUND, NOT_ELIGIBLE,
    // TOO_EARLY, SESSION_CLOSED).
    getRoadState: async () =>
      client.request<RoadState>('/api/autoscuole/road/state'),
    /** Road libero: durate, veicoli e allievi recenti per «Avvia guida». */
    getRoadFreeOptions: async () =>
      client.request<RoadFreeOptions>('/api/autoscuole/road/free'),
    /** Road libero: crea la guida in agenda (adesso, già presente) e apre la sessione. */
    startFreeRoadSession: async (input: RoadFreeStartInput) =>
      client.request<RoadStartResult & { appointmentId: string }>('/api/autoscuole/road/free', {
        method: 'POST',
        body: input,
      }),
    startRoadSession: async (appointmentId: string, plan?: RoadPlan | null) =>
      client.request<RoadStartResult>('/api/autoscuole/road/sessions', {
        method: 'POST',
        body: plan ? { appointmentId, plan } : { appointmentId },
      }),
    /** REG-649: il giro proposto per allievo e durata, più i suoi punti critici. */
    getRoadPlan: async (params: { studentId: string; durationMin: number; lat?: number | null; lng?: number | null }) => {
      const q = new URLSearchParams({ studentId: params.studentId, durationMin: String(params.durationMin) });
      if (params.lat != null && params.lng != null) {
        q.set('lat', params.lat.toFixed(5));
        q.set('lng', params.lng.toFixed(5));
      }
      return client.request<RoadPlanResponse>(`/api/autoscuole/road/plan?${q.toString()}`);
    },
    /**
     * REG-652: la linea suggerita del giro (strade vere, chiusa in sede) con
     * l'ordine delle tappe. Una volta alla partenza; `optimize: false` per il
     * riaggancio (REG-654).
     */
    getRoadPlanRoute: async (input: {
      start: { lat: number; lng: number };
      stops: RoadPlanStop[];
      optimize?: boolean;
    }) =>
      client.request<RoadPlanRouteResponse>('/api/autoscuole/road/plan/route', { method: 'POST', body: input }),
    /** REG-668: il giro modificato di una guida futura (null = vale il proposto). */
    getSavedRoadPlan: async (appointmentId: string) =>
      client.request<{ saved: SavedRoadPlan | null }>(
        `/api/autoscuole/road/plan/saved?appointmentId=${encodeURIComponent(appointmentId)}`,
      ),
    saveRoadPlan: async (input: { appointmentId: string; stops: RoadPlanStop[]; minutes: number }) =>
      client.request<{ saved: SavedRoadPlan }>('/api/autoscuole/road/plan/saved', { method: 'PUT', body: input }),
    deleteSavedRoadPlan: async (appointmentId: string) =>
      client.request<{ saved: null }>(
        `/api/autoscuole/road/plan/saved?appointmentId=${encodeURIComponent(appointmentId)}`,
        { method: 'DELETE' },
      ),
    getRoadSession: async (sessionId: string) =>
      client.request<RoadDetail>(`/api/autoscuole/road/sessions/${sessionId}`),
    /** Lotto di punti idempotente su `seq`: rimandarlo dà `duplicate: true`. */
    sendRoadPoints: async (
      sessionId: string,
      input: { seq: number; points: RoadPoint[]; street?: string | null; eta?: number | null },
    ) =>
      client.request<RoadPointsResult>(`/api/autoscuole/road/sessions/${sessionId}/points`, {
        method: 'POST',
        body: input,
        timeoutMs: 20_000,
      }),
    /** Idempotente su `clientId` (coda offline). */
    addRoadMarker: async (sessionId: string, input: AddRoadMarkerInput) =>
      client.request<RoadMarker>(`/api/autoscuole/road/sessions/${sessionId}/markers`, {
        method: 'POST',
        body: input,
      }),
    /** REG-677: «Meglio» / «Ancora no» sul punto critico (idempotente su clientId). */
    addRoadHotspotCheck: async (sessionId: string, input: AddRoadHotspotCheckInput) =>
      client.request<{ id: string; clientId: string }>(`/api/autoscuole/road/sessions/${sessionId}/hotspot-checks`, {
        method: 'POST',
        body: input,
      }),
    removeRoadHotspotCheck: async (sessionId: string, checkIdOrClientId: string) =>
      client.request<{ removed: boolean }>(
        `/api/autoscuole/road/sessions/${sessionId}/hotspot-checks/${encodeURIComponent(checkIdOrClientId)}`,
        { method: 'DELETE' },
      ),
    /** REG-696: corregge giudizio, posizione o nota di una segnalazione. */
    updateRoadMarker: async (sessionId: string, markerIdOrClientId: string, input: UpdateRoadMarkerInput) =>
      client.request<RoadMarker>(
        `/api/autoscuole/road/sessions/${sessionId}/markers/${encodeURIComponent(markerIdOrClientId)}`,
        { method: 'PATCH', body: input },
      ),
    /** REG-832: `confirmOther` = conferma dell'avviso «Guida di <nome>». */
    removeRoadMarker: async (sessionId: string, markerIdOrClientId: string, confirmOther = false) =>
      client.request<{ removed: boolean }>(
        `/api/autoscuole/road/sessions/${sessionId}/markers/${encodeURIComponent(markerIdOrClientId)}${confirmOther ? '?confirmOtherInstructor=1' : ''}`,
        { method: 'DELETE' },
      ),
    /** REG-714: `endedAt` = l'ora del tocco su «Termina» (anche se parte dopo, dalla coda offline). */
    endRoadSession: async (sessionId: string, endedAt?: string, auto?: boolean) =>
      client.request<RoadDetail>(`/api/autoscuole/road/sessions/${sessionId}/end`, {
        method: 'POST',
        // REG-836: `auto` = chiusa da sola alla scadenza (in agenda resta la fine prenotata).
        body: endedAt ? { endedAt, ...(auto ? { auto: true } : {}) } : undefined,
        timeoutMs: 25_000,
      }),
    /** REG-836 «Continua 15 min»: `from` = la scadenza a schermo (un doppio tocco non la sposta due volte). */
    extendRoadSession: async (sessionId: string, from: string) =>
      client.request<{ roadAutoEndAt: string; extended: boolean }>(`/api/autoscuole/road/sessions/${sessionId}/extend`, {
        method: 'POST',
        body: { from },
        timeoutMs: 15_000,
      }),
    /** Percorso di una guida (allievo: solo con il setting dell'autoscuola). */
    getRoadForAppointment: async (appointmentId: string) =>
      client.request<RoadDetail | null>(`/api/autoscuole/road/appointments/${appointmentId}`),
    /** Percorsi Road delle guide di un allievo (titolare: tutte; istruttore: le sue). */
    getRoadForStudent: async (studentId: string) =>
      client.request<RoadStudentRoad>(
        `/api/autoscuole/road/students/${studentId}`,
      ),
    /** Ricca 8+9: ultime 5 tracce dell'allievo, anche con altri istruttori (tasto «Storico»). */
    getRoadStudentHistory: async (studentId: string) =>
      client.request<RoadStudentHistory>(`/api/autoscuole/road/students/${studentId}/history`),
    /** Punti critici dell'autoscuola (REG-646): mappa aggregata, anche per l'istruttore. */
    getRoadHotspots: async (params: { from: string }) =>
      client.request<RoadHotspots>(`/api/autoscuole/road/hotspots?from=${encodeURIComponent(params.from)}`),
    /** Dettaglio di un punto: per l'istruttore solo le sue guide e i suoi allievi. */
    getRoadHotspot: async (key: string, params: { from: string }) =>
      client.request<RoadHotspotDetail>(
        `/api/autoscuole/road/hotspots/${encodeURIComponent(key)}?from=${encodeURIComponent(params.from)}`,
      ),
    getRoadExamRoutes: async () =>
      client.request<RoadExamRoute[]>('/api/autoscuole/road/exam-routes'),
    /** R4: percorsi d'esame per esaminatore («Prova un percorso d'esame»). */
    getRoadExamRoutesByExaminer: async () =>
      client.request<RoadExaminerGroup[]>('/api/autoscuole/road/exam-routes?by=examiner'),
    /** R4: avvia (o riprende) Road Exam su un esame: le sue righe (una per allievo). */
    startRoadExam: async (appointmentIds: string[]) =>
      client.request<RoadStartResult>('/api/autoscuole/road/exam', { method: 'POST', body: { appointmentIds } }),
    /** R4c: mette nel giro della guida in corso un percorso d'esame (null = lo toglie). */
    setRoadSessionExamRoute: async (sessionId: string, examRouteId: string | null) =>
      client.request<{ plan: RoadStoredPlan | null }>(`/api/autoscuole/road/sessions/${encodeURIComponent(sessionId)}/plan`, {
        method: 'PUT',
        body: { examRouteId },
      }),
    /** REG-801: avvia (o riprende) Road su una guida di gruppo. */
    startRoadGroup: async (input: RoadGroupStartInput) =>
      client.request<RoadDetail & { resumed: boolean }>('/api/autoscuole/road/group', { method: 'POST', body: input }),
    /** REG-801: presenze in guida: «È qui» (present), assente, «Ha finito» (left). */
    setRoadGroupParticipant: async (
      sessionId: string,
      input: { appointmentId: string; state: RoadGroupAttendance; at?: string },
    ) =>
      client.request<RoadDetail>(`/api/autoscuole/road/sessions/${encodeURIComponent(sessionId)}/participants`, {
        method: 'PUT',
        body: input,
      }),
    /** REG-801: «Chi guida adesso?» (null = nessuno alla guida). */
    setRoadGroupDriver: async (sessionId: string, input: { studentId: string | null; at?: string }) =>
      client.request<RoadDetail>(`/api/autoscuole/road/sessions/${encodeURIComponent(sessionId)}/driver`, {
        method: 'PUT',
        body: input,
      }),
    /** «Annulla» nei primi secondi di una guida avviata da Road. */
    undoFreeRoadSession: async (sessionId: string) =>
      client.request<{ appointmentId: string }>('/api/autoscuole/road/free/undo', {
        method: 'POST',
        body: { sessionId },
      }),

    // ── Fascicolo: lettura dei documenti (REG-850, modulo Gestionale) ──
    /** Interpreta testo e codici a barre letti sul telefono. Non salva niente. 403 a modulo spento. */
    readDocument: async (input: DocumentReadingInput) =>
      client.request<DocumentReading>('/api/documents/read', { method: 'POST', body: input }),

    // ── Fascicolo: anagrafica (REG-845 server, REG-853 app) ──
    getMyPersonalData: async () => client.request<PersonalDataView>('/api/students/me/personal-data'),
    /** 422 con `error` leggibile se il codice fiscale o il luogo non tornano. */
    updateMyPersonalData: async (patch: PersonalDataPatch) =>
      client.request<PersonalDataView>('/api/students/me/personal-data', { method: 'PATCH', body: patch }),
    /** Comuni di nascita validi alla data (anche soppressi). */
    searchBirthMunicipalities: async (q: string, birthDate?: string | null) =>
      client.request<{ comuni: GeoComune[] }>('/api/geo/comuni', {
        params: { q, uso: 'nascita', limit: 20, ...(birthDate ? { data: birthDate } : {}) },
      }),
    // ── Fascicolo: documenti (REG-849 server, REG-854 app) ──
    getMyDocuments: async () => client.request<{ items: StudentDocumentItem[] }>('/api/students/me/documents'),
    /** URL firmato (10 minuti) per caricare un'immagine direttamente su R2. */
    createMyDocumentUpload: async (contentType: string, size: number) =>
      client.request<DocumentUploadTicket>('/api/students/me/documents/uploads', {
        method: 'POST',
        body: { contentType, size },
      }),
    /** Scrive il documento di una voce (`identity`, …): immagini caricate, dati, conferma. */
    putMyDocument: async (requirement: string, patch: StudentDocumentPatch) =>
      client.request<{ item: StudentDocumentItem | null }>(
        `/api/students/me/documents/${encodeURIComponent(requirement)}`,
        { method: 'PUT', body: patch, timeoutMs: 30_000 },
      ),
    /** REG-851: certificato medico delle pratiche aperte. */
    getMyMedicalCertificate: async () =>
      client.request<{ certificates: MedicalCertificateView[] }>('/api/students/me/medical-certificate'),
    putMyMedicalCertificate: async (patch: MedicalCertificatePatch) =>
      client.request<{ certificate: MedicalCertificateView }>('/api/students/me/medical-certificate', {
        method: 'PUT',
        body: patch,
      }),
    /** REG-962: anamnestico, solo quando e da chi è stato verificato. */
    getMyMedicalHistory: async () => client.request<{ cases: MedicalHistoryCase[] }>('/api/students/me/medical-history'),
    /** REG-860: genitore dei minorenni. */
    getMyGuardian: async () =>
      client.request<{ required: boolean; guardian: GuardianView | null }>('/api/students/me/guardian'),
    /** Salva il nome del genitore e prepara il link da condividere. */
    putMyGuardian: async (input: { name: string }) =>
      client.request<GuardianShareResult>('/api/students/me/guardian', { method: 'PUT', body: input }),
    /** «Condividi di nuovo»: lo stesso link, scadenza spostata a 30 giorni. */
    shareMyGuardianLink: async () =>
      client.request<GuardianShareResult>('/api/students/me/guardian/link', { method: 'POST' }),
    /** REG-858: contratto e informativa da leggere e firmare. */
    getMyContract: async () => client.request<StudentContractState>('/api/students/me/contract'),
    /** REG-858: firma con la casella di conferma (niente codice SMS). */
    signMyContract: async (input: { device?: string }) =>
      client.request<{ ok: true; signedAt: string }>('/api/students/me/contract', {
        method: 'POST',
        body: { accept: true, ...input },
      }),
    /** Comuni di oggi (residenza). */
    searchResidenceMunicipalities: async (q: string) =>
      client.request<{ comuni: GeoComune[] }>('/api/geo/comuni', { params: { q, uso: 'residenza', limit: 5 } }),
    /** Stati (cittadinanza): nome italiano o codice ISO a tre lettere. */
    searchCountries: async (q: string) =>
      client.request<{ stati: GeoStatoEstero[] }>('/api/geo/stati-esteri', { params: { q, uso: 'residenza', limit: 5 } }),
    searchBirthCountries: async (q: string, birthDate?: string | null) =>
      client.request<{ stati: GeoStatoEstero[] }>('/api/geo/stati-esteri', {
        params: { q, uso: 'nascita', limit: 10, ...(birthDate ? { data: birthDate } : {}) },
      }),

    // ── Exam Schede ────────────────────────────────────────────────
    getExamSchedeProgress: async () =>
      client.request<ExamSchedeProgressResponse>('/api/autoscuole/quiz/exam-schede'),
    startExamSchedaSession: async (schedaId: string) =>
      client.request<StartExamSchedaSessionResult>(
        `/api/autoscuole/quiz/exam-schede/${schedaId}/start`,
        { method: 'POST' },
      ),
  };
};

export const regloApi = createRegloApi();
