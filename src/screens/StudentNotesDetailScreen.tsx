import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter, useSegments } from 'expo-router';
import { lessonDetailsStore, type LessonDetailsData, type StudentPaymentsSettings } from '../stores/lessonDetailsStore';
import { optionsPickerStore, LONG_PICKER_THRESHOLD } from '../stores/optionsPickerStore';
import { studentLocationsStore } from '../stores/studentLocationsStore';
import { studentSettingsStore } from '../stores/studentSettingsStore';
import { lessonHistoryStore } from '../stores/lessonHistoryStore';
import { isCompanyManualMode, isLessonUnpaid, canManageLessonPayments } from '../utils/lessonPayments';
import { useSession } from '../context/SessionContext';
import { resolveInitialLessonTypes } from '../utils/lessonTypes';
import { studentEvaluationHistory, studentEvaluationLevels } from '../utils/evaluationSheet';
import { studentPagellinoStore } from '../stores/studentPagellinoStore';
import { regloApi } from '../services/regloApi';
import { Bone, Button, Cascade, CascadeItem, Face, FormSheet, LineIcon, ListRow, ListSection, PressableScale, ProfileHeroCard, RowCard, Segmented, SkCtaRow, SkDetailRows, SkHero, SkPill, SkRowCard, SkeletonPulse, SummaryPill, type HeroStat, type SummaryPillItem } from '../components/v2';
import { HERO_FACE } from '../components/v2/ProfileHeroCard';
import { V2, V2_CTA_HEIGHT, V2_CTA_RADIUS, V2_GAP, V2_THUMB, V2_TYPE, ab } from '../theme/v2';
import { EXAM_TIME_TBD, examTimeIsTbd, examTimeKnown } from '../utils/examTime';
import { examKindOf, examLabelForType, isAnyExam } from '../utils/examKind';
import { useBackendKnowsTheoryExam } from '../hooks/queries/useAutoscuolaSettings';
import { VITA_ART } from '../theme/vitaArt';
import { useQueryClient } from '@tanstack/react-query';
import { useStudentTimeline } from '../hooks/queries/useTimeline';
import { pathNow } from '../components/timeline/TimelineEntry';
import { TimelinePreview } from '../components/v2/Timeline';
import { timelineSheetStore } from '../stores/timelineSheetStore';
import { openTimelineExam } from '../utils/timelineOpen';
import type { TimelineItem } from '../types/regloApi';
import {
  AutoscuolaAppointmentWithRelations,
  AutoscuolaCase,
  LicensePath,
  ObtainedLicense,
  StudentDrivingProgress,
} from '../types/regloApi';
import {
  ALL_LESSON_PATHS,
  currentPath,
  isQualification,
  lessonsPathFilterId,
  pathForDate,
} from '../utils/licensePaths';
import { colors } from '../theme';
import { licenseCategoryShort, transmissionLabel } from '../utils/license';
import {
  asExamOutcome,
  askExamOutcome,
  canRecordExamOutcome,
  EXAM_OUTCOME_LABELS,
  EXAM_OUTCOME_TONE,
  type ExamOutcome,
} from '../utils/examOutcome';
import { formatDay, formatLessonDuration, formatShortDay, formatTime } from '../utils/date';
import { trackRegion } from '../components/road/RoadTabParts';
import { RouteTile } from '../components/studentLesson/RouteThumb';
import { formatKm } from '../road/format';
import { impactAsync, ImpactFeedbackStyle } from '../utils/haptics';
import { LessonHistoryRow } from '../components/student/LessonHistoryRow';
import { useRoadEnabled } from '../hooks/useRoadEnabled';
import { openRoadPercorso } from '../road/openRoadPercorso';
import { studentSheetHref, studentSheetStack } from '../utils/studentSheetRoute';
import { useStudentTheoryLessons } from '../hooks/queries/useTheoryAttendance';
import { TheoryLessonRow } from '../components/student/TheoryLessonRow';
import type { StudentTheoryLesson } from '../types/regloApi';
import { studentAvailabilitySheetStore } from '../stores/studentAvailabilitySheetStore';
import { DEFAULT_BANDS, payloadRanges, summaryText } from '../utils/studentAvailability';

import { forgetRoadStudent, prefetchRoadStudent } from '../road/avvioFlow';
import { ROAD_ASSETS } from '../road/markerArt';
import { isOwner } from '../utils/roles';
import type { RoadStudentItem, StudentAvailabilityPayload } from '../types/regloApi';
import { REQUIRED_DRIVING_MINUTES, creditedMinutes, formatDrivingHours, lessonMinutes } from '../utils/mandatoryLessons';

// Sentinella per "Sede dell'autoscuola" nel picker (= nessun default -> sede).
const SEDE_OPTION = '__sede__';


function outcomeFromStatus(status?: string | null): 'checked_in' | 'no_show' | null {
  const s = (status ?? '').toLowerCase();
  if (s === 'checked_in' || s === 'completed') return 'checked_in';
  if (s === 'no_show') return 'no_show';
  return null;
}

/** Assenza: a parte dallo storico e dai totali (24/12/2026). */
const isNoShowAppt = (a: { status?: string | null }) => (a.status ?? '').trim().toLowerCase() === 'no_show';
/** Annullata dall'allievo (stessa regola di «Le tue guide»): con le assenze fa le «Non svolte». */
const isCancelledByStudentAppt = (a: { status?: string | null; cancellationKind?: string | null }) =>
  (a.status ?? '').trim().toLowerCase() === 'cancelled' && a.cancellationKind === 'manual_cancel';

const WEEKDAYS =['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** «Giovedì 14 novembre» (+ l'anno solo se non è quest'anno). */
const formatExamDay = (iso: string) => {
  const d = new Date(iso);
  const year = d.getFullYear() !== new Date().getFullYear() ? ` ${d.getFullYear()}` : '';
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}${year}`;
};

/** «oggi», «domani», «tra 4 giorni». */
const examCountdown = (iso: string) => {
  const days = Math.round((startOfDay(new Date(iso)) - startOfDay(new Date())) / 86_400_000);
  if (days <= 0) return 'oggi';
  if (days === 1) return 'domani';
  return `tra ${days} giorni`;
};

const formatHm = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

type UpcomingExam = {
  kind: 'guida' | 'teoria';
  startsAt: string;
  /** false = esame senza orario (REG-604) o data della sola pratica. */
  timeKnown: boolean;
  place: string | null;
  examiners: string[];
};

/** REG-458 — cambiando percorso lo storico guide è un altro elenco: sfuma una
 *  volta, come contenuto che si sostituisce.
 *
 *  ⚠️ **Una sola dissolvenza sul contenitore, non una per riga.** La versione
 *  con entrata/uscita e cascata per riga è stata bocciata (10/10): righe che
 *  salgono una dopo l'altra mentre il resto scivola di molla fanno ondeggiare
 *  la scheda e sembrare l'app un giocattolo. Qui non si muove niente: cambia
 *  solo l'opacità, una volta, in 180ms. */
const LIST_DISSOLVE = FadeIn.duration(180).reduceMotion(ReduceMotion.Never);

/** I numeri cambiano valore restando dove sono: dissolvenza corta, perché una
 *  cifra grossa che si sostituisce di colpo è lo scatto più visibile. */
const STAT_DISSOLVE = FadeIn.duration(160).reduceMotion(ReduceMotion.Never);

/** Guide mostrate nella scheda per «Prossime guide» e «Storico»: il resto sta
 *  nel foglio «Tutte le guide» (Tiziano 29/10: niente liste infinite). */
const HISTORY_PREVIEW = 5;
/** REG-1004: lezioni di teoria nella scheda (come la web: le ultime tre). */
const THEORY_PREVIEW = 3;
const NO_THEORY: StudentTheoryLesson[] = [];

export const StudentNotesDetailScreen = () => {
  const router = useRouter();
  const segments = useSegments() as string[];
  // `openLesson` (REG-830): aperta dal tocco su «Guida di … modificata», la
  // scheda apre da sé il foglio di quella guida appena ha letto le guide.
  const { studentId, name, openLesson } = useLocalSearchParams<{ studentId: string; name: string; openLesson?: string }>();
  // REG-638: percorsi Road delle guide dello storico (chip «Percorso»).
  const { enabled: roadEnabled } = useRoadEnabled();
  const fullNameRef = useRef<string | null>(null);
  const [roadByLesson, setRoadByLesson] = useState<Map<string, RoadStudentItem>>(new Map());
  // REG-663: la stessa risposta serve alla riga «Road» e al foglio «Road di …»
  // (cache condivisa: al tocco il foglio è già pieno). Riletta a ogni apertura.
  const [roadSummary, setRoadSummary] = useState<{
    guides: number;
    meters: number;
    sec: number;
    markers: number;
    thumb: Array<[number, number]>;
    /** «Dove sbaglia»: i primi tre punti, senza doppioni. */
    weak: string[];
  } | null>(null);
  useEffect(() => {
    if (!roadEnabled || !studentId) return;
    let alive = true;
    forgetRoadStudent(String(studentId));
    void prefetchRoadStudent(String(studentId)).then((res) => {
      if (!alive || !res) return;
      setRoadByLesson(new Map(res.items.map((it) => [it.appointmentId, it])));
      setRoadSummary({
        guides: res.items.length,
        meters: res.items.reduce((n, it) => n + it.distanceMeters, 0),
        sec: res.items.reduce((n, it) => n + it.durationSec, 0),
        markers: res.items.reduce((n, it) => n + it.markerCount, 0),
        // Il primo percorso che si può davvero disegnare (non solo 2 punti fermi).
        thumb: res.items.find((it) => trackRegion(it.thumb))?.thumb ?? [],
        weak: [...new Set((res.hotspots ?? []).filter((h) => h.status !== 'overcome').map((h) => h.label))].slice(0, 3),
      });
    });
    return () => {
      alive = false;
    };
  }, [roadEnabled, studentId]);
  const { autoscuolaRole } = useSession();
  const [rawAppointments, setAppointments] = useState<AutoscuolaAppointmentWithRelations[]>([]);
  /**
   * Storico GREZZO, annullate comprese: serve a «Da pagare» (le penali tardive
   * delle annullate sono guide da pagare) e ad aprire una guida per id.
   * `appointments` resta la lista senza annullate usata da tutto il resto: le
   * annullate non entrano in nessun conteggio della scheda, e le assenze hanno
   * con le annullate dall'allievo la sezione «Non svolte», mai sommata allo
   * storico (24/12/2026).
   */
  const [allAppointments, setAllAppointments] = useState<AutoscuolaAppointmentWithRelations[]>([]);
  /** Modalità di incasso dell'autoscuola: decide se esiste il "segna pagata". */
  const [paymentSettings, setPaymentSettings] = useState<StudentPaymentsSettings | null>(null);
  /** Guida con il pagellino espanso nello storico (una alla volta). */
  const [cases, setCases] = useState<AutoscuolaCase[]>([]);
  const [license, setLicense] = useState<{ category: string | null; transmission: string | null } | null>(null);
  // REG-458 — le patenti già conseguite, dalla più recente. Vuoto per chi è al
  // primo percorso, cioè per quasi tutti.
  const [obtained, setObtained] = useState<ObtainedLicense[]>([]);
  // Tutti i percorsi (vuoto se ne ha uno solo) e quale si sta guardando:
  // `null` = non ha scelto, vale il default, cioè il percorso in corso.
  const [licensePaths, setLicensePaths] = useState<LicensePath[]>([]);
  const [pathChoice, setPathChoice] = useState<string | null>(null);
  const [groupEnabled, setGroupEnabled] = useState(false);
  const [groupOptIn, setGroupOptIn] = useState(false);
  const [groupSaving, setGroupSaving] = useState(false);
  // "Pronto per l'esame" — segnale interno, solo per allievi in fase PRATICA.
  const [studentPhase, setStudentPhase] = useState<string | null>(null);
  const [examReady, setExamReady] = useState(false);
  const [examReadySaving, setExamReadySaving] = useState(false);
  // Luogo di default (REG-392)
  const [locations, setLocations] = useState<Array<{ id: string; name: string; isDefault: boolean; isPrecise: boolean; address: string | null }>>([]);
  // REG-705: luoghi dove fa guida (vuoto = tutti) + interruttore dell'autoscuola.
  const [locationIds, setLocationIds] = useState<string[]>([]);
  const [availabilityByLocation, setAvailabilityByLocation] = useState(false);
  const [defaultLocationId, setDefaultLocationId] = useState<string | null>(null);
  const [defaultLocationName, setDefaultLocationName] = useState<string | null>(null);
  const [locSaving, setLocSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [studentAvailability, setStudentAvailability] = useState<StudentAvailabilityPayload | null>(null);
  /** REG-838: obbligo del percorso in corso dal server (null = 0 guide completate). */
  const [serverProgress, setServerProgress] = useState<StudentDrivingProgress | null>(null);
  const [serverProgressLoaded, setServerProgressLoaded] = useState(false);
  /**
   * Niente toast in un foglio (Tiziano 28/10: compariva in mezzo, sopra il
   * contenuto): il risultato si vede già sulla riga o sull'interruttore, gli
   * errori li dice un avviso nativo.
   */
  const showError = useCallback((text: string) => Alert.alert('Non è andata', text), []);

  const loadData = useCallback(async () => {
    if (!studentId) return;
    try {
      const [appts, allCases, students, settings, locs, availability, progress] = await Promise.all([
        regloApi.getAppointments({ studentId, limit: 500 }),
        regloApi.getCases().catch(() => [] as AutoscuolaCase[]),
        regloApi.getStudents(typeof name === 'string' ? name : undefined).catch(() => []),
        regloApi.getAutoscuolaSettings().catch(() => null),
        regloApi.getLocations().catch(() => []),
        // REG-802: disponibilità a fasce (sola lettura), pronte prima del tocco.
        regloApi.getStudentAvailability(studentId).catch(() => null),
        // REG-838: l'obbligo del percorso in corso lo calcola il server.
        regloApi.getStudentsDrivingProgress(studentId).catch(() => null),
      ]);
      setStudentAvailability(availability);
      setServerProgress(progress ? progress[studentId] ?? null : null);
      setServerProgressLoaded(progress != null);
      const byRecent = [...appts].sort(
        (a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime(),
      );
      const filtered = byRecent.filter(
        (a) => (a.status ?? '').trim().toLowerCase() !== 'cancelled',
      );
      setAllAppointments(byRecent);
      setAppointments(filtered);
      setCases(allCases.filter((c) => c.studentId === studentId));
      setGroupEnabled(settings?.groupLessonsEnabled === true);
      setPaymentSettings(
        settings
          ? {
              autoPaymentsEnabled: settings.autoPaymentsEnabled,
              lessonCreditFlowEnabled: settings.lessonCreditFlowEnabled,
              lessonCreditsRequired: settings.lessonCreditsRequired,
            }
          : null,
      );
      setLocations(
        (locs ?? []).map((l) => ({
          id: l.id,
          name: l.name,
          isDefault: Boolean(l.isDefault),
          isPrecise: Boolean(l.isPrecise),
          address: l.address ?? null,
        })),
      );
      setAvailabilityByLocation(settings?.availabilityByLocation === true);
      const me = students.find((stu) => stu.id === studentId);
      if (me) {
        setLicense({ category: me.licenseCategory ?? null, transmission: me.transmission ?? null });
        setObtained(me.obtainedLicenses ?? []);
        setLicensePaths(me.licensePaths ?? []);
        setGroupOptIn(me.groupLessonsOptIn ?? false);
        setStudentPhase(me.studentPhase ?? null);
        setExamReady(me.examReady ?? false);
        setDefaultLocationId(me.defaultLocationId ?? null);
        setDefaultLocationName(me.defaultLocationName ?? null);
        setLocationIds(me.locationIds ?? []);
      }
    } catch {
      showError('Errore nel caricamento');
    } finally {
      setLoading(false);
    }
  }, [studentId, name, showError]);

  useEffect(() => { loadData(); }, [loadData]);
  /*
   * Piano 013: all'arrivo dei dati si monta prima ciò che si vede (card, impostazioni, informazioni, Road), le
   * sezioni più giù (prossime guide, pagellino, da pagare, storico), fuori schermo, a entrata finita (~500 ms:
   * dissolvenza 200 + cascata di quattro blocchi): tutto insieme era un fotogramma da 88 ms proprio sulla
   * dissolvenza (misurato 16/12).
   */
  const [below, setBelow] = useState(false);
  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => setBelow(true), 500);
    return () => clearTimeout(t);
  }, [loading]);

  // Esito esame (REG-513) dallo storico: stesso menu del foglio esame, stesso
  // effetto lato server. Qui l'istruttore arriva a mente fredda — l'esame di
  // ieri si chiude da dove si guarda l'allievo, non solo dall'agenda.
  const [outcomeSavingId, setOutcomeSavingId] = useState<string | null>(null);
  // REG-1005: «Assente» solo col backend che lo conosce (letto al tocco).
  const knowsTheoryRef = useRef(false);
  knowsTheoryRef.current = useBackendKnowsTheoryExam();

  const recordOutcome = useCallback(
    (appt: AutoscuolaAppointmentWithRelations) => {
      const current = asExamOutcome(appt.examOutcome);
      void impactAsync(ImpactFeedbackStyle.Light);
      askExamOutcome({
        title: name ? String(name) : 'Esito esame',
        current,
        allowAbsent: knowsTheoryRef.current,
        // Android: foglio di scelta nello stack della scheda (home, notes o Road).
        android: { router, stackBase: studentSheetHref(studentSheetStack(segments), '').replace(/\/$/, '') },
        onPick: async (outcome: ExamOutcome | null) => {
          if (outcome === current) return;
          setOutcomeSavingId(appt.id);
          try {
            await regloApi.setExamOutcome(appt.id, outcome);
            // REG-825: il foglio «Guida» aperto mostra subito l'esito scritto.
            lessonDetailsStore.patchExam(appt.id, {
              label: outcome ? EXAM_OUTCOME_LABELS[outcome] : null,
              ink: outcome ? EXAM_OUTCOME_TONE[outcome].ink : null,
              onRecord: () => recordOutcomeRef.current?.({ ...appt, examOutcome: outcome }),
            });
            // Nessun update ottimistico: si ricarica dal BE, che intanto può
            // aver portato l'allievo a PATENTATO (la fase in testa alla
            // schermata deve muoversi insieme all'esito).
            await loadData();
          } catch (err) {
            showError(err instanceof Error ? err.message : 'Impossibile registrare l\u2019esito.');
          } finally {
            setOutcomeSavingId(null);
          }
        },
      });
    },
    [loadData, name, showError, router, segments],
  );

  const recordOutcomeRef = useRef<((appt: AutoscuolaAppointmentWithRelations) => void) | null>(null);
  recordOutcomeRef.current = recordOutcome;
  /** Ciò che serve al foglio «Guida» e cambia a ogni ricarica: letto al tocco. */
  const guideCtx = useRef({ roadByLesson, paymentSettings, autoscuolaRole });
  guideCtx.current = { roadByLesson, paymentSettings, autoscuolaRole };

  // REG-825: apre il foglio «Guida» unico (percorso Road, pagellino, presenza,
  // pagamento, nota, tipo) per una guida della scheda o del registro Pagamenti.
  // Apre il foglio "Dettagli guida" (Tipo/Valutazione/Note) per una guida dello
  // storico, seedando lessonDetailsStore (store DEDICATO del foglio: seedare
  // manageLessonStore da qui clobberava lo snapshot della ManageLessonScreen
  // eventualmente montata sotto → crash). Al salvataggio aggiorna via BE (solo i
  // campi cambiati, come il flusso home) e ricarica. Il foglio è registrato in
  // entrambi gli stack (home + notes): navighiamo alla route dello stack corrente.
  const openDetails = useCallback(
    (
      appt: AutoscuolaAppointmentWithRelations,
      hooks?: { onPaymentWritten: NonNullable<NonNullable<LessonDetailsData['guide']>['onPaymentWritten']> },
    ) => {
      const status = (appt.status ?? '').trim().toLowerCase();
      const startMs = new Date(appt.startsAt).getTime();
      const typeLc = (appt.type ?? '').toLowerCase();
      const isGroup = typeLc === 'group_lesson' || !!appt.groupLessonId;
      const isExam = isAnyExam(typeLc);
      const examWord = examLabelForType(typeLc) ?? 'Esame';
      // Esito solo sulle guide individuali (non gruppi né esami): la presenza dei
      // gruppi è di gruppo (non per-partecipante) e gli esami hanno il loro esito.
      const canSetOutcome =
        status !== 'cancelled' &&
        status !== 'proposal' &&
        !isGroup &&
        !isExam &&
        startMs - 10 * 60 * 1000 <= Date.now();
      const currentOutcome = outcomeFromStatus(status);
      const ctx = guideCtx.current;
      const sheetStack = studentSheetStack(segments);
      const roadItem = ctx.roadByLesson.get(appt.id);
      const examOutcome = isExam ? asExamOutcome(appt.examOutcome) : null;
      lessonDetailsStore.set({
        lesson: appt,
        showEsito: canSetOutcome,
        isDetailsEditable: status !== 'cancelled',
        guide: {
          // v2, proposta A (12/12/2026): titolo = il giorno corto («Mer 4 nov»),
          // sotto orario e durata («18:59 – 19:29 · 30 min»). Istruttore e
          // veicolo stanno nel riquadro grigio del foglio.
          title: formatShortDay(appt.startsAt),
          subtitle: isExam
            ? examTimeIsTbd(appt) ? `${examWord} · orario da definire` : `${examWord} · ${formatTime(appt.startsAt)}`
            : [
                appt.endsAt ? `${formatTime(appt.startsAt)} – ${formatTime(appt.endsAt)}` : formatTime(appt.startsAt),
                isGroup ? 'Guida di gruppo' : formatLessonDuration(appt.startsAt, appt.endsAt),
              ]
                .filter(Boolean)
                .join(' · '),
          actions: true,
          road: roadItem ? { item: roadItem, onOpen: () => openRoadPercorso(router, sheetStack, appt.id) } : null,
          payment: { settings: ctx.paymentSettings, canManage: canManageLessonPayments(ctx.autoscuolaRole) },
          exam: isExam
            ? {
                label: examOutcome ? EXAM_OUTCOME_LABELS[examOutcome] : null,
                ink: examOutcome ? EXAM_OUTCOME_TONE[examOutcome].ink : null,
                onRecord: canRecordExamOutcome(appt) ? () => recordOutcomeRef.current?.(appt) : null,
              }
            : null,
          onChanged: () => loadData(),
          onPaymentWritten: hooks?.onPaymentWritten,
        },
        onEvaluationAutosaved: () => void loadData(),
        onSaveDetails: async ({ lessonTypes, notes, esito, evaluations }) => {
          try {
            // 1. Esito PRIMA (il BE accetta il rating solo su guide effettuate).
            if (esito !== undefined && esito !== currentOutcome && esito) {
              await regloApi.updateAppointmentStatus(appt.id, { status: esito });
            }
            // 2. Dettagli (solo i campi cambiati).
            const payload: {
              lessonType?: string;
              lessonTypes?: string[];
              notes?: string;
              evaluations?: Array<{
                itemId: string;
                score: number | null;
                notApplicable?: boolean;
              }>;
            } = {};
            const initialTypes = resolveInitialLessonTypes(appt);
            const typesChanged =
              JSON.stringify([...lessonTypes].sort()) !== JSON.stringify([...initialTypes].sort());
            if (lessonTypes.length && typesChanged) {
              payload.lessonTypes = lessonTypes;
              payload.lessonType = lessonTypes[0];
            }
            const trimmed = notes.trim();
            if (trimmed !== (appt.notes ?? '').trim()) payload.notes = trimmed;
            // Array vuoto = pagellino svuotato: va inoltrato, non scartato.
            if (evaluations !== undefined) payload.evaluations = evaluations;
            if (Object.keys(payload).length) {
              await regloApi.updateAppointmentDetails(appt.id, payload);
            }
            await loadData();
            return true;
          } catch (e) {
            showError(e instanceof Error ? e.message : 'Errore nel salvataggio');
            return false;
          }
        },
      });
      const stack = studentSheetStack(segments);
      router.push(studentSheetHref(stack, 'manage-lesson-details') as never);
    },
    [loadData, router, segments, showError],
  );

  // REG-830: arrivo dalla notifica → il foglio di quella guida, una volta sola.
  const openedFromNotice = useRef(false);
  useEffect(() => {
    if (!openLesson || openedFromNotice.current || loading) return;
    const appt = allAppointments.find((a) => a.id === openLesson);
    if (!appt) return;
    openedFromNotice.current = true;
    // Un foglio alla volta: si aspetta che la scheda abbia finito di salire.
    // Senza pulizia: il flag è già alzato, un ricaricamento non deve annullarlo.
    setTimeout(() => openDetails(appt), 500);
  }, [openLesson, loading, allAppointments, openDetails]);

  // Luogo di default (REG-392): aggiorna solo sulla risposta BE (niente
  // optimistic update, come da convenzione reglo-mobile).
  const applyDefaultLocation = useCallback(
    async (locId: string | null) => {
      if (locSaving) return;
      setLocSaving(true);
      try {
        const res = await regloApi.setStudentDefaultLocation(String(studentId), locId);
        setDefaultLocationId(res.defaultLocation?.id ?? null);
        setDefaultLocationName(res.defaultLocation?.name ?? null);
        if (res.locationIds) setLocationIds(res.locationIds);
      } catch (e) {
        showError(e instanceof Error ? e.message : 'Errore.');
      } finally {
        setLocSaving(false);
      }
    },
    [studentId, locSaving, showError],
  );

  // Apre il form sheet NATIVO riusabile (OptionsPickerSheet) invece di un modal
  // custom: stesso pattern di Durata/Veicolo/Tipo. Applica al tap e si chiude.
  // La route è registrata in entrambi gli stack (home + notes).
  const openLocationPicker = useCallback(() => {
    const custom = locations.filter((l) => !l.isDefault);
    optionsPickerStore.set({
      title: 'Luogo predefinito',
      look: 'v2',
      multi: false,
      selected: [defaultLocationId ?? SEDE_OPTION],
      options: [
        { value: SEDE_OPTION, label: 'Sede dell’autoscuola' },
        ...custom.map((l) => ({ value: l.id, label: l.name })),
      ],
      onConfirm: (vals) => {
        const v = vals[0];
        applyDefaultLocation(!v || v === SEDE_OPTION ? null : v);
      },
    });
    const stack = studentSheetStack(segments);
    const long = custom.length + 1 > LONG_PICKER_THRESHOLD;
    router.push(studentSheetHref(stack, `select-options${long ? '-long' : ''}`) as never);
  }, [locations, defaultLocationId, applyDefaultLocation, router, segments]);

  // REG-705: con «Disponibilità per luogo» accesa (≥ 2 luoghi) la riga apre il
  // foglio «Luoghi» a scelta multipla. Salva sul backend e aggiorna la scheda
  // con la risposta (niente optimistic update).
  const locationsMode = availabilityByLocation && locations.length >= 2;
  const openLocationsSheet = useCallback(() => {
    studentLocationsStore.set({
      studentName: fullNameRef.current ?? (typeof name === 'string' ? name : null),
      locations: locations.map((l) => ({ id: l.id, name: l.name, address: l.address, isPrecise: l.isPrecise })),
      selectedIds: locationIds,
      primaryId: defaultLocationId,
      onSave: async ({ locationIds: nextIds, primaryId }) => {
        try {
          const res = await regloApi.setStudentLocations(String(studentId), nextIds);
          let ids = res.locationIds;
          let primaryNow = res.defaultLocationId;
          if (primaryId && primaryId !== primaryNow && ids.includes(primaryId)) {
            const r2 = await regloApi.setStudentDefaultLocation(String(studentId), primaryId);
            primaryNow = r2.defaultLocation?.id ?? null;
            if (r2.locationIds) ids = r2.locationIds;
          }
          setLocationIds(ids);
          setDefaultLocationId(primaryNow);
          setDefaultLocationName(locations.find((l) => l.id === primaryNow)?.name ?? null);
        } catch (e) {
          showError(e instanceof Error ? e.message : 'Errore.');
          throw e;
        }
      },
    });
    const stack = studentSheetStack(segments);
    router.push(studentSheetHref(stack, 'student-locations') as never);
  }, [name, locations, locationIds, defaultLocationId, studentId, router, segments, showError]);

  // REG-802: «Disponibilità di …», sola lettura, coi dati già caricati.
  const openAvailability = useCallback(() => {
    // Il nome caricato dalla scheda (un deep link non lo passa nei parametri).
    const first = (fullNameRef.current ?? (typeof name === 'string' ? name : '')).trim().split(/\s+/)[0] || 'allievo';
    studentAvailabilitySheetStore.set({ firstName: first, payload: studentAvailability });
    router.push(studentSheetHref(studentSheetStack(segments), 'student-availability') as never);
  }, [name, studentAvailability, router, segments]);

  const locationsLabel = useMemo(() => {
    if (!locationIds.length) return 'Tutti i luoghi';
    return locations.filter((l) => locationIds.includes(l.id)).map((l) => l.name).join(', ');
  }, [locations, locationIds]);

  /** Semina e apre il foglio "Impostazioni allievo". Gli handler restano qui:
   *  il foglio disegna, la scheda conserva stato e chiamate. */
  const buildStudentSettings = useCallback(() => ({
      // `fullName` è calcolato più in basso: lo legge dal ref (o dai params).
      studentName: fullNameRef.current ?? (typeof name === 'string' ? name : null),
      studentId: typeof studentId === 'string' ? studentId : null,
      group: groupEnabled
        ? {
            value: groupOptIn,
            saving: groupSaving,
            onChange: async (next: boolean) => {
              setGroupOptIn(next);
              setGroupSaving(true);
              try {
                await regloApi.updateStudentGroupLessonOptIn(String(studentId), next);
              } catch (e) {
                setGroupOptIn(!next);
                showError(e instanceof Error ? e.message : 'Errore.');
              } finally {
                setGroupSaving(false);
              }
            },
          }
        : null,
      examReady: studentPhase === 'PRATICA'
        ? {
            value: examReady,
            saving: examReadySaving,
            onChange: async (next: boolean) => {
              setExamReady(next);
              setExamReadySaving(true);
              try {
                await regloApi.setStudentExamReady(String(studentId), next);
              } catch (e) {
                setExamReady(!next);
                showError(e instanceof Error ? e.message : 'Errore.');
              } finally {
                setExamReadySaving(false);
              }
            },
          }
        : null,
      location: locationsMode
        ? { title: 'Luoghi', label: locationsLabel, onPress: openLocationsSheet }
        : locations.length
          ? { label: defaultLocationName ?? 'Sede dell\u2019autoscuola', onPress: openLocationPicker }
          : null,
  }), [
    name, groupEnabled, groupOptIn, groupSaving, studentPhase, examReady, examReadySaving,
    locations.length, defaultLocationName, openLocationPicker, studentId, showError,
    locationsMode, locationsLabel, openLocationsSheet,
  ]);
  const openStudentSettings = useCallback(() => {
    studentSettingsStore.set(buildStudentSettings());
    router.push(studentSheetHref(studentSheetStack(segments), 'student-settings') as never);
  }, [buildStudentSettings, router, segments]);
  // Il foglio aperto segue i valori (interruttori controllati, v2): a ogni
  // cambio di stato o di «salvataggio in corso» si ripubblica il seed.
  useEffect(() => {
    if (studentSettingsStore.get()) studentSettingsStore.set(buildStudentSettings());
  }, [buildStudentSettings]);

  // ── Pagamenti guide (REG-450) ───────────────────────────────────────────
  // Il conteggio usa lo stesso predicato del backend (src/utils/lessonPayments),
  // così il numero qui e quello del dettaglio allievo web non divergono mai.
  const paymentsManualMode = useMemo(
    () => isCompanyManualMode(paymentSettings),
    [paymentSettings],
  );
  // REG-828: le guide da pagare stanno in una sezione loro, in cima allo
  // storico (il foglio Pagamenti non c'è più: si segna pagata dentro la guida).
  // Da `allAppointments`, così entrano anche le penali delle annullate tardi.
  const unpaidLessons = useMemo(
    () =>
      allAppointments
        .filter((a) => isLessonUnpaid(a, paymentsManualMode))
        .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime()),
    [allAppointments, paymentsManualMode],
  );

  const phone = useMemo(() => {
    // Grezzo di proposito: il numero e' dell'allievo, non del percorso.
    for (const appt of rawAppointments) if (appt.student?.phone) return appt.student.phone;
    return null;
  }, [rawAppointments]);

  // ── REG-458: tutto quello che segue e' del PERCORSO, non dell'allievo ──
  //
  // Le guide non hanno una colonna che dica a quale percorso appartengono: si
  // ricava dalla data. Filtrando qui, **alla fonte**, diventano coerenti in un
  // colpo solo lo storico guide, il contatore dell'obbligo (che per decisione
  // di prodotto e' per percorso), il voto medio e le ore guidate: prima un
  // allievo che ripartiva si portava dietro le guide della patente precedente
  // dentro quella nuova.
  //
  // `allAppointments` resta **non filtrato** di proposito: alimenta i pagamenti,
  // e i crediti sono dell'allievo, non del percorso (portafoglio unico).
  const shownPathId = lessonsPathFilterId(licensePaths, pathChoice);
  const shownPath = useMemo(
    () => licensePaths.find((p) => p.id === shownPathId) ?? null,
    [licensePaths, shownPathId],
  );
  const thisPath = useMemo(() => currentPath(licensePaths), [licensePaths]);
  const appointments = useMemo(
    () =>
      shownPathId
        ? rawAppointments.filter(
            (a) => pathForDate(licensePaths, a.startsAt)?.id === shownPathId,
          )
        : rawAppointments,
    [rawAppointments, licensePaths, shownPathId],
  );
  // Conteggi dei percorsi: solo guide svolte e in programma (le assenze hanno la loro sezione).
  const rawGuideCount = useMemo(() => rawAppointments.filter((a) => !isNoShowAppt(a)).length, [rawAppointments]);
  const hiddenByPath = rawGuideCount - appointments.filter((a) => !isNoShowAppt(a)).length;

  // Obbligo: le ORE guidate del percorso (ogni guida completata, qualunque
  // durata), a mezz'ore con la tolleranza Road. Sul percorso in corso il
  // numero arriva dal server (REG-838), lo stesso della scheda web. Su un
  // percorso chiuso o su «tutte le guide» (il server non li calcola) si conta
  // qui, con la stessa regola: solo le guide completate.
  const openPathId = licensePaths.find((p) => (p.status ?? 'active') === 'active')?.id ?? null;
  const serverPathShown = licensePaths.length < 2 || (shownPathId != null && shownPathId === openPathId);
  const mandatoryMinutes = useMemo(() => {
    if (serverPathShown && serverProgressLoaded) return serverProgress?.completedMinutes ?? 0;
    return creditedMinutes(
      appointments.reduce(
        (sum, a) => ((a.status ?? '').trim().toLowerCase() === 'completed' ? sum + lessonMinutes(a) : sum),
        0,
      ),
    );
  }, [serverPathShown, serverProgressLoaded, serverProgress, appointments]);

  /** Media per voce su tutto lo storico: alimenta sia il blocco "Pagellino"
   *  sia la statistica "voto medio" della card profilo. */
  // R2 (Road novembre): il pagellino è il LIVELLO del ragazzo, l'ultimo voto
  // di ogni voce; sostituisce la media su tutte le guide.
  const pagellino = useMemo(() => studentEvaluationLevels(appointments), [appointments]);
  const pagellinoHistory = useMemo(() => studentEvaluationHistory(appointments), [appointments]);
  // Seed del foglio «Pagellino», ripubblicato a ogni ricarica (dati già pronti).
  useEffect(() => {
    if (pagellino) studentPagellinoStore.set({ levels: pagellino, history: pagellinoHistory });
  }, [pagellino, pagellinoHistory]);
  const openPagellino = useCallback(
    () => router.push(studentSheetHref(studentSheetStack(segments), 'student-pagellino') as never),
    [router, segments],
  );

  const avgRating = useMemo(() => {
    // Il numero «pagellino» è il livello medio (R2: media degli ultimi voti per
    // voce): la stellina singola non si compila più.
    // Le vecchie stelline restano come ripiego per gli allievi storici.
    if (pagellino?.average != null) return pagellino.average.toFixed(1).replace('.', ',');
    const rated = appointments.filter((a) => a.rating != null);
    if (!rated.length) return null;
    const avg = rated.reduce((s, a) => s + (a.rating as number), 0) / rated.length;
    return avg.toFixed(1).replace('.', ',');
  }, [appointments, pagellino]);

  const totalHours = useMemo(() => {
    const mins = appointments
      .filter((a) => { const st = (a.status ?? '').trim().toLowerCase(); return st === 'completed' || st === 'checked_in'; })
      .reduce((s, a) => {
        const start = new Date(a.startsAt).getTime();
        const end = a.endsAt ? new Date(a.endsAt).getTime() : start + 60 * 60 * 1000;
        return s + Math.max(0, Math.round((end - start) / 60000));
      }, 0);
    return Math.round(mins / 60);
  }, [appointments]);

  // R6 (Road novembre): l'esame più vicino, in cima alla scheda. Prima
  // vinceva sempre la data della pratica anche con un esame prenotato prima;
  // ora si prende il più vicino e, a parità di giorno, l'appuntamento
  // d'esame (ha ora, luogo ed esaminatori).
  const upcomingExam = useMemo<UpcomingExam | null>(() => {
    const today = startOfDay(new Date());
    const list: UpcomingExam[] = [];
    for (const appt of appointments) {
      // REG-1005: anche l'esame di teoria vero, dall'agenda.
      const examKind = examKindOf(appt.type);
      if (!examKind) continue;
      if ((appt.status ?? '').toLowerCase() === 'cancelled') continue;
      // L'esame senza orario ha startsAt a mezzanotte: conta il giorno.
      if (startOfDay(new Date(appt.startsAt)) < today) continue;
      if (appt.endsAt && new Date(appt.endsAt).getTime() < Date.now()) continue;
      list.push({
        kind: examKind === 'theory' ? 'teoria' : 'guida',
        startsAt: appt.startsAt,
        timeKnown: examTimeKnown(appt),
        place: appt.location?.name ?? null,
        examiners: appt.examiners ?? [],
      });
    }
    const bookedDays = new Set(list.map((e) => `${e.kind}|${startOfDay(new Date(e.startsAt))}`));
    for (const c of cases) {
      for (const [kind, date] of [['guida', c.drivingExamAt], ['teoria', c.theoryExamAt]] as const) {
        if (!date) continue;
        const day = startOfDay(new Date(date));
        // La data della pratica è lo specchio dell'agenda: niente doppioni.
        if (day < today || bookedDays.has(`${kind}|${day}`)) continue;
        list.push({ kind, startsAt: date, timeKnown: false, place: null, examiners: [] });
      }
    }
    list.sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
    return list[0] ?? null;
  }, [cases, appointments]);

  const student = useMemo(() => appointments.find((a) => a.student)?.student ?? null, [appointments]);
  const displayName = (name ?? 'Allievo').toString();
  const fullName = student ? `${student.firstName} ${student.lastName}`.trim() : displayName;
  fullNameRef.current = fullName;
  const firstName = student?.firstName ?? displayName.split(' ')[0];
  const email = student?.email ?? null;
  const initials = (firstName[0] ?? displayName[0] ?? '?').toUpperCase();
  const cleanPhone = phone?.replace(/\s+/g, '').replace(/^\+/, '');
  // Su una qualificazione (CQC, ADR) il cambio non vuol dire niente:
  // «CQC · Manuale» e' una riga che non significa nulla.
  const licenseLabel = license?.category
    ? isQualification(license.category)
      ? license.category
      : `${license.category} · ${transmissionLabel(license.transmission)}`
    : null;
  // REG-458 — «B · ott 2026». Senza data (succede: in produzione 67 patentati su
  // 72 non hanno mai avuto né numero né data) resta la sola categoria.
  const obtainedLabel = (o: ObtainedLicense) => {
    const cat = o.licenseCategory;
    if (!cat) return null;
    const when = o.obtainedAt ? new Date(o.obtainedAt) : null;
    if (!when || Number.isNaN(when.getTime())) return cat;
    return `${cat} · ${when.toLocaleDateString('it-IT', { month: 'short', year: 'numeric' })}`;
  };
  /** «ha già A2», «ha già A2 e B», «ha già A2, B +2». */
  const giaConseguite = (() => {
    const cats = obtained.map((o) => o.licenseCategory).filter(Boolean) as string[];
    if (cats.length === 0) return null;
    if (cats.length <= 2) return `ha già ${cats.join(' e ')}`;
    return `ha già ${cats.slice(0, 2).join(', ')} +${cats.length - 2}`;
  })();

  const subtitleLine = [licenseLabel, giaConseguite].filter(Boolean).join(' · ');
  /** Prossime guide (dalla più vicina) e storico già svolto (dalla più
   *  recente), dallo stesso elenco del percorso mostrato. Calcolati una volta
   *  per caricamento: il tocco non ricalcola niente. */
  // «Non svolte» a parte (24/12/2026, stesso criterio del web): assenze e
  // annullate dall'allievo insieme, in una sezione sola; lo storico e i totali
  // contano solo le guide svolte e quelle in programma.
  const { upcoming, past, missed } = useMemo(() => {
    const now = Date.now();
    const up: AutoscuolaAppointmentWithRelations[] = [];
    const done: AutoscuolaAppointmentWithRelations[] = [];
    for (const a of appointments) {
      if (isNoShowAppt(a)) continue;
      (new Date(a.startsAt).getTime() > now ? up : done).push(a);
    }
    up.reverse();
    // Le annullate vivono solo in `allAppointments` (già dalla più recente): stesso percorso mostrato.
    const notDone = allAppointments.filter(
      (a) =>
        (isNoShowAppt(a) || isCancelledByStudentAppt(a)) &&
        (!shownPathId || pathForDate(licensePaths, a.startsAt)?.id === shownPathId),
    );
    return { upcoming: up, past: done, missed: notDone };
  }, [appointments, allAppointments, licensePaths, shownPathId]);

  // R5: aperta da Road i fogli restano nello stack `/road`.
  const stackName = studentSheetStack(segments);

  // Piano allievi/005 — «Tappe»: query in cache persistita; il foglio «Tappe di …» esiste negli stack home e notes
  // (da Road e dall'Agenda «drive» l'anteprima resta, senza tocchi né bottone).
  const timeline = useStudentTimeline(studentId ? String(studentId) : null);
  const timelinePath = pathNow(timeline.data);
  const timelineLoading = timeline.data === undefined && timeline.isPending && !!studentId;
  const timelineStack = stackName === 'home' || stackName === 'notes' ? stackName : null;
  const timelineRouter = useRouter();
  const timelineQc = useQueryClient();
  const openLessonById = useCallback(
    (id: string) => {
      const appt = allAppointments.find((a) => a.id === id);
      if (!appt) return false;
      openDetails(appt);
      return true;
    },
    [allAppointments, openDetails],
  );
  const hasLessonById = useCallback((id: string) => allAppointments.some((a) => a.id === id), [allAppointments]);
  const openTimeline = useCallback(() => {
    if (!timelineStack) return;
    timelineSheetStore.set({
      viewer: 'staff',
      studentId: String(studentId),
      title: `Tappe di ${firstName}`,
      openLesson: openLessonById,
      hasLesson: hasLessonById,
    });
    timelineRouter.push(`/(tabs)/${timelineStack}/percorso` as never);
  }, [timelineStack, studentId, firstName, openLessonById, hasLessonById, timelineRouter]);
  const openTimelineItem = useCallback(
    (item: TimelineItem) => {
      if (!timelineStack) return;
      if (item.kind === 'first_lesson') openLessonById(item.ref?.id ?? '');
      else openTimelineExam(timelineRouter, timelineQc, item, timelineStack);
    },
    [timelineStack, openLessonById, timelineRouter, timelineQc],
  );
  const canOpenTimelineItem = useCallback(
    (item: TimelineItem) => item.kind !== 'first_lesson' || hasLessonById(item.ref?.id ?? ''),
    [hasLessonById],
  );

  // Seed del foglio «Tutte le guide»: ripubblicato a ogni ricarica, così il
  // foglio aperto si aggiorna dopo un salvataggio (dati già pronti, §15).
  useEffect(() => {
    lessonHistoryStore.set({
      studentName: fullName,
      upcoming,
      past,
      missed,
      unpaid: unpaidLessons,
      roadByLesson,
      manualMode: paymentsManualMode,
      onOpen: openDetails,
    });
  }, [fullName, upcoming, past, missed, unpaidLessons, roadByLesson, paymentsManualMode, openDetails]);
  // Nello storico e fra le non svolte della scheda le guide da pagare non si ripetono.
  const { historyPast, historyMissed } = useMemo(() => {
    if (unpaidLessons.length === 0) return { historyPast: past, historyMissed: missed };
    const due = new Set(unpaidLessons.map((a) => a.id));
    return { historyPast: past.filter((a) => !due.has(a.id)), historyMissed: missed.filter((a) => !due.has(a.id)) };
  }, [past, missed, unpaidLessons]);

  const openHistory = useCallback(
    (kind: 'upcoming' | 'past' | 'unpaid' | 'missed') => router.push(`${studentSheetHref(stackName, 'lesson-history')}?kind=${kind}` as never),
    [router, stackName],
  );
  // REG-1004: lezioni di teoria seguite, lette insieme alla scheda (cache persistita).
  const theoryQ = useStudentTheoryLessons(studentId ? String(studentId) : null);
  const theoryLessons = theoryQ.data ?? NO_THEORY;
  const openTheoryLessons = useCallback(
    () => router.push(`${studentSheetHref(stackName, 'theory-lessons')}?studentId=${String(studentId)}` as never),
    [router, stackName, studentId],
  );
  // Piano titolare/001 fase 3: al titolare il foglio serve sempre (sezione «Gestione»: crediti, fase, blocco…).
  const showSettings = groupEnabled || studentPhase === 'PRATICA' || locations.length > 0 || isOwner(autoscuolaRole);

  // Design system v2 (12/12/2026, fase 6): pattern «Profilo» di Airbnb per una
  // persona (set3/airbnb-1). In testa la card protagonista coi tre numeri che
  // contano (obbligo, pagellino, ore al volante: erano tre card separate);
  // l'esame come riga-card; le informazioni come righe con l'icona a linea;
  // Road come riga-card con la miniatura del percorso; poi le liste di guide
  // con «Mostra tutte» grigio a tutta larghezza. Resta un FORM SHEET nativo
  // (FORM_SHEET + FormSheet v2): stesse funzioni, stessi tocchi.
  const roadLine = roadSummary
    ? roadSummary.guides === 0
      ? 'Ancora nessuna guida in Road'
      : [
          `${formatKm(roadSummary.meters)} km`,
          roadSummary.guides === 1 ? '1 guida' : `${roadSummary.guides} guide`,
          roadSummary.sec < 3600
            ? `${Math.round(roadSummary.sec / 60)} min`
            : `${(Math.round((roadSummary.sec / 3600) * 2) / 2).toLocaleString('it-IT')} h`,
          roadSummary.markers === 1 ? '1 segnalazione' : `${roadSummary.markers} segnalazioni`,
        ].join(' · ') + (roadSummary.weak.length ? `\nDove sbaglia: ${roadSummary.weak.join(' · ')}` : '')
    : undefined;
  const isQual = !!license?.category && isQualification(license.category);
  const settingsPill: SummaryPillItem[] = [
    license?.category ? { key: 'pat', text: licenseCategoryShort(license.category) || license.category } : null,
    license?.category && !isQual && license.transmission ? { key: 'cambio', icon: 'gearbox' as const } : null,
    groupEnabled && groupOptIn ? { key: 'gruppo', icon: 'people' as const } : null,
    studentPhase === 'PRATICA' && examReady ? { key: 'esame', icon: 'flag' as const } : null,
    defaultLocationName ? { key: 'luogo', icon: 'pin' as const } : null,
  ].filter(Boolean) as SummaryPillItem[];
  if (!settingsPill.length) settingsPill.push({ key: 'imp', icon: 'sliders' });
  const settingsSummary = [
    licenseLabel,
    groupEnabled ? (groupOptIn ? 'guide di gruppo sì' : 'guide di gruppo no') : null,
    studentPhase === 'PRATICA' ? (examReady ? 'pronto per l’esame' : 'non ancora pronto per l’esame') : null,
    defaultLocationName ? `luogo ${defaultLocationName}` : null,
  ].filter(Boolean).join(', ') || 'gruppo, esame e luogo';
  const heroStats: HeroStat[] = [
    {
      value: loading ? null : `${formatDrivingHours(mandatoryMinutes)}/${formatDrivingHours(REQUIRED_DRIVING_MINUTES)} h`,
      label: mandatoryMinutes >= REQUIRED_DRIVING_MINUTES ? 'obbligo fatto' : 'obbligo guide',
    },
    { value: loading ? null : avgRating ? `${avgRating}/5` : '—', label: 'pagellino' },
    { value: loading ? null : `${totalHours} h`, label: 'al volante' },
  ];
  const examLine = upcomingExam
    ? [
        `${formatExamDay(upcomingExam.startsAt)}, ${upcomingExam.timeKnown ? `ore ${formatHm(upcomingExam.startsAt)}` : EXAM_TIME_TBD}`,
        [upcomingExam.place, upcomingExam.examiners.length ? upcomingExam.examiners.join(', ') : null].filter(Boolean).join(' · ') || null,
      ]
        .filter(Boolean)
        .join('\n')
    : '';
  const lessonList = (list: AutoscuolaAppointmentWithRelations[], opts?: { hidePayTodo?: boolean }) =>
    list.slice(0, HISTORY_PREVIEW).map((appt, idx) => (
      <LessonHistoryRow
        key={appt.id}
        appt={appt}
        divider={idx > 0}
        roadItem={roadByLesson.get(appt.id)}
        manualMode={paymentsManualMode}
        hidePayTodo={opts?.hidePayTodo}
        onOpen={openDetails}
      />
    ));

  return (
    // Piano 013: la cascata avvolge il foglio intero, così anche il piede («Chiama» + WhatsApp) ha i suoi ossi.
    <Cascade fast={!loading} pending={loading}>
    <FormSheet
      testID="student-detail-sheet"
      headerStyle={s.sheetHead}
      cta={
        loading || phone ? (
          <CascadeItem index={0} bones={<SkCtaRow />}>
          {phone && !loading ? (
          <View style={s.ctaRow}>
            <PressableScale
              onPress={() => Linking.openURL(`tel:${phone}`)}
              accessibilityRole="button"
              accessibilityLabel={`Chiama ${firstName}`}
              style={s.callBtn}
            >
              {/* Cornetta piena nel tondo grigio, come `IconButton` (un concetto = un'icona). */}
              <LineIcon name="phoneFill" size={20} />
            </PressableScale>
            <Button
              label="Scrivi su WhatsApp"
              onPress={() => Linking.openURL(`https://wa.me/${cleanPhone}`)}
              leading={<Ionicons name="logo-whatsapp" size={19} color="#FFFFFF" />}
              style={s.waBtn}
            />
          </View>
          ) : null}
          </CascadeItem>
        ) : undefined
      }
    >
        {/* Card protagonista: volto, nome, patente e i tre numeri. Il nome c'è già (dalla lista): la card sta
            sotto i suoi ossi e sfuma insieme al resto. */}
        {(
          <CascadeItem index={0} style={s.heroWrap} bones={<SkHero stats={3} />}>
            <ProfileHeroCard
              face={<Face userId={studentId ?? null} name={fullName} size={HERO_FACE} />}
              name={fullName}
              // Mentre carica la riga sotto il nome tiene il suo posto: arrivando non spinge giù il resto.
              subtitle={loading ? ' ' : subtitleLine || null}
              stats={heroStats}
              testID="student-hero"
            />
          </CascadeItem>
        )}

        {/* Impostazioni come la capsula degli ospiti di Airbnb (Tiziano 12/12):
            patente, cambio, gruppo, esame e luogo in piccolo, più la matita;
            il tocco apre il foglio «Impostazioni». */}
        {loading || showSettings ? (
          <CascadeItem index={1} style={s.pillWrap} bones={<SkPill />}>
            {!loading ? (
            <SummaryPill
              items={settingsPill}
              onPress={openStudentSettings}
              accessibilityLabel={`Impostazioni di ${firstName}: ${settingsSummary}`}
              testID="student-settings-row"
            />
            ) : null}
          </CascadeItem>
        ) : null}

        {/* R6: esame prenotato in cima — solo senza timeline: con le Tappe l'esame sta lì (tavola g5, mai due volte). */}
        {!loading && upcomingExam && !timelinePath ? (
          <CascadeItem index={1}>
            <RowCard
              icon={upcomingExam.kind === 'teoria' ? VITA_ART.esame : VITA_ART.esameGuida}
              title={`Esame ${upcomingExam.kind === 'teoria' ? 'di teoria' : 'di guida'} · ${examCountdown(upcomingExam.startsAt)}`}
              subtitle={examLine}
              style={s.gapTop}
              testID="student-exam-card"
            />
          </CascadeItem>
        ) : null}

        {/* Informazioni: subito sotto il nome (Tiziano 29/10) */}
        <CascadeItem index={2} style={s.infoWrap} bones={<SkDetailRows n={3} />}>
          {!loading && (email || phone || obtained.length > 0 || defaultLocationName || studentAvailability) ? (
            <ListSection flush first detail>
              {phone ? <ListRow key="tel" icon="phone" label="Telefono" value={phone} onPress={() => Linking.openURL(`tel:${phone}`)} noChevron /> : null}
              {email ? <ListRow key="mail" icon="mail" label="Email" value={email} onPress={() => Linking.openURL(`mailto:${email}`)} noChevron /> : null}
              {obtained.length > 0 ? (
                <ListRow
                  key="pat"
                  icon="license"
                  label={obtained.length === 1 ? 'Patente già conseguita' : 'Patenti già conseguite'}
                  subtitle={obtained.map(obtainedLabel).filter(Boolean).join(' · ')}
                />
              ) : null}
              {studentAvailability ? (
                <ListRow
                  key="disp"
                  icon="clock"
                  label="Disponibilità"
                  subtitle={
                    summaryText(payloadRanges(studentAvailability), studentAvailability.bands.length ? studentAvailability.bands : DEFAULT_BANDS) ??
                    'Non ancora indicate'
                  }
                  onPress={openAvailability}
                  testID="student-detail-availability"
                />
              ) : null}
              {defaultLocationName ? <ListRow key="luogo" icon="pin" label="Luogo abituale" value={defaultLocationName} /> : null}
            </ListSection>
          ) : null}
        </CascadeItem>

        {/* Piano allievi/005 (scelta B, tavola g5): «Tappe» = ultima fatta, prossima (lime), traguardo; il bottone
            secondario apre «Tappe di …» sopra la scheda. Dalla cache persistita; la prima volta gli ossi delle righe. */}
        {timelinePath || timelineLoading ? (
          <CascadeItem index={2} style={s.tappeWrap} bones={<SkTappe />}>
            {timelinePath && timeline.data ? (
              <ListSection flush title="Tappe">
                <View style={s.tappePad}>
                  <TimelinePreview
                    path={timelinePath}
                    now={timeline.data.now}
                    focus="goal"
                    onOpenSheet={timelineStack ? openTimeline : undefined}
                    onOpen={timelineStack ? openTimelineItem : undefined}
                    canOpen={canOpenTimelineItem}
                  />
                </View>
                {timelineStack ? (
                  <Button label="Mostra tutte le tappe" variant="secondary" size="medium" onPress={openTimeline} style={s.seeAll} testID="student-tappe-all" />
                ) : null}
              </ListSection>
            ) : null}
          </CascadeItem>
        ) : null}

        {/* REG-825: Road come riga-card con la miniatura del percorso; apre «Road di …» */}
        {roadEnabled ? (
          <CascadeItem index={3} bones={<SkRowCard top={V2_GAP} />}>
            {!loading ? (
            <RowCard
              // Miniatura come nelle righe guida: il tracciato in SVG (mai una
              // mappa, che senza tessere resta un quadrato azzurro). Mentre
              // carica un osso grigio che pulsa; il tracciato entra in
              // dissolvenza. Senza nessun percorso, l'icona 3D di Road.
              thumb={
                !roadSummary ? (
                  <SkeletonPulse>
                    <Bone w={V2_THUMB.row} h={V2_THUMB.row} r={0} />
                  </SkeletonPulse>
                ) : trackRegion(roadSummary.thumb) ? (
                  <RouteTile track={roadSummary.thumb} size={V2_THUMB.row} />
                ) : undefined
              }
              icon={ROAD_ASSETS.road}
              title="Road"
              subtitle={roadLine}
              onPress={() =>
                router.push({ pathname: studentSheetHref(stackName, 'road-allievo') as never, params: { studentId: String(studentId), name: fullName } })
              }
              style={s.gapTop}
              testID="student-road-row"
            />
            ) : null}
          </CascadeItem>
        ) : null}

        {/* REG-458 — percorso mostrato: esiste solo con più di un percorso. */}
        {licensePaths.length > 1 ? (
          <View style={s.pathWrap}>
            <Segmented
              options={[
                { value: 'path', label: `Percorso ${licenseCategoryShort(thisPath?.licenseCategory) || 'attuale'}`.trim() },
                { value: 'all', label: hiddenByPath > 0 && shownPath ? `Tutti i percorsi (${rawGuideCount})` : 'Tutti i percorsi' },
              ]}
              value={shownPath ? 'path' : 'all'}
              onChange={(v) => setPathChoice(v === 'all' ? ALL_LESSON_PATHS : (thisPath?.id ?? ALL_LESSON_PATHS))}
              testID="student-path"
            />
          </View>
        ) : null}

        {/* Prossime guide: le cose da fare, prima dello storico */}
        {below && upcoming.length > 0 ? (
          <CascadeItem index={4}>
            <ListSection flush title="Prossime guide">
              <View>{lessonList(upcoming)}</View>
            </ListSection>
            {upcoming.length > HISTORY_PREVIEW ? (
              <Button label={`Mostra tutte (${upcoming.length})`} variant="secondary" size="medium" onPress={() => openHistory('upcoming')} style={s.seeAll} testID="upcoming-see-all" />
            ) : null}
          </CascadeItem>
        ) : null}

        {/* Pagellino: UNA riga come il Profilo (Tiziano 12/12); il tocco apre il
            foglio «Pagellino», niente espansione qui. */}
        {below && pagellino ? (
          <CascadeItem index={5} style={s.pagWrap}>
            <Pressable
              onPress={openPagellino}
              accessibilityRole="button"
              accessibilityLabel={`Pagellino${pagellino.average != null ? `, ${pagellino.average.toFixed(1).replace('.', ',')} su ${pagellino.scaleMax}` : ''}${pagellino.weakest ? `, da allenare ${pagellino.weakest.label}` : ''}`}
              testID="student-pagellino-row"
              style={({ pressed }) => [s.pagHead, pressed && { opacity: 0.55 }]}
            >
              <LineIcon name="chart" />
              <View style={{ flex: 1 }}>
                <Text style={s.pagTitle}>Pagellino</Text>
                {pagellino.weakest ? (
                  <Text style={s.pagSub} numberOfLines={2}>Da allenare: {pagellino.weakest.label}</Text>
                ) : null}
              </View>
              {pagellino.average != null ? (
                <Text style={s.pagBig}>
                  {pagellino.average.toFixed(1).replace('.', ',')}/{pagellino.scaleMax}
                </Text>
              ) : null}
              <Ionicons name="chevron-forward" size={20} color={V2.ink2} style={s.pagChevron} />
            </Pressable>
          </CascadeItem>
        ) : null}

        {/* REG-828: da pagare, le 5 più recenti; si segna pagata dentro la guida. */}
        {below && unpaidLessons.length > 0 ? (
          <CascadeItem index={6}>
            <View testID="student-unpaid-section">
              <ListSection flush title={`Da pagare · ${unpaidLessons.length === 1 ? '1 guida' : `${unpaidLessons.length} guide`}`}>
                <View>{lessonList(unpaidLessons, { hidePayTodo: true })}</View>
              </ListSection>
              {unpaidLessons.length > HISTORY_PREVIEW ? (
                <Button label={`Mostra tutte (${unpaidLessons.length})`} variant="secondary" size="medium" onPress={() => openHistory('unpaid')} style={s.seeAll} testID="unpaid-see-all" />
              ) : null}
            </View>
          </CascadeItem>
        ) : null}

        {/* Storico: solo le ultime 5 già svolte, il resto in «Mostra tutte» */}
        <CascadeItem index={7} bones={<SkDetailRows n={3} icon={false} title top={ab(40)} />}>
          {below ? (
          <ListSection flush title="Storico guide">
            {past.length === 0 ? (
              <Text style={s.emptyText}>
                {hiddenByPath === 1
                  ? "Nessuna guida in questo percorso. L'altra è sotto «Tutti i percorsi»."
                  : hiddenByPath > 1
                    ? `Nessuna guida in questo percorso. Le altre ${hiddenByPath} sono sotto «Tutti i percorsi».`
                    : upcoming.length > 0
                      ? `Ancora nessuna guida svolta con ${firstName}.`
                      : `Ancora nessuna guida con ${firstName}.`}
              </Text>
            ) : (
              <View>{lessonList(historyPast)}</View>
            )}
          </ListSection>
          ) : null}
          {below && past.length > Math.min(historyPast.length, HISTORY_PREVIEW) ? (
            <Button label={`Mostra tutte (${past.length})`} variant="secondary" size="medium" onPress={() => openHistory('past')} style={s.seeAll} testID="history-see-all" />
          ) : null}
        </CascadeItem>

        {/* Non svolte (assenze + annullate dall'allievo): a parte dallo storico e dai totali (24/12/2026), le 5 più
            recenti; quelle da pagare stanno sopra. */}
        {below && historyMissed.length > 0 ? (
          <CascadeItem index={8}>
            <View testID="student-missed-section">
              <ListSection flush title={`Non svolte · ${missed.length}`}>
                <View>{lessonList(historyMissed)}</View>
              </ListSection>
              {missed.length > Math.min(historyMissed.length, HISTORY_PREVIEW) ? (
                <Button label={`Mostra tutte (${missed.length})`} variant="secondary" size="medium" onPress={() => openHistory('missed')} style={s.seeAll} testID="missed-see-all" />
              ) : null}
            </View>
          </CascadeItem>
        ) : null}

        {/* REG-1004: lezioni di teoria seguite (sola lettura), le 3 più recenti come la web; il resto nel foglio. */}
        {below && theoryLessons.length > 0 ? (
          <CascadeItem index={9}>
            <View testID="student-theory-section">
              <ListSection flush title={`Lezioni di teoria · ${theoryLessons.length}`}>
                <View>
                  {theoryLessons.slice(0, THEORY_PREVIEW).map((l) => <TheoryLessonRow key={l.blockId} lesson={l} />)}
                </View>
              </ListSection>
              {theoryLessons.length > THEORY_PREVIEW ? (
                <Button
                  label={`Mostra tutte (${theoryLessons.length})`}
                  variant="secondary"
                  size="medium"
                  onPress={openTheoryLessons}
                  style={s.seeAll}
                  testID="theory-see-all"
                />
              ) : null}
            </View>
          </CascadeItem>
        ) : null}
    </FormSheet>
    </Cascade>
  );
};

// v2: i margini laterali li dà il foglio (24); le sezioni e le righe sono
// quelle del Profilo (`ListSection`/`ListRow`), i blocchi a 12 fra loro.
/** Ossi della sezione «Tappe»: titolo e tre riga-card dietro la colonna del filo, come il vero. */
function SkTappe() {
  return (
    <View style={s.tappePad}>
      <SkeletonPulse>
        <Bone w="30%" h={ab(18)} r={6} />
      </SkeletonPulse>
      <View style={s.tappeBones}>
        <SkRowCard />
        <SkRowCard top={V2_GAP} />
        <SkRowCard top={V2_GAP} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  tappeWrap: { marginTop: ab(24) },
  // Il foglio dà già il margine laterale di 24.
  tappePad: {},
  tappeBones: { paddingLeft: ab(42), paddingTop: ab(18) },
  sheetHead: { paddingBottom: 6 },
  heroWrap: { marginTop: ab(8) },
  // Sotto la card, a sinistra come il distintivo degli ospiti di Airbnb.
  pillWrap: { marginTop: ab(16) },
  gapTop: { marginTop: V2_GAP },
  pathWrap: { marginTop: ab(24) },
  seeAll: { marginTop: ab(8) },
  // Dalla card al primo titolo 44 (set 4): 23,5 + 16 della riga + 4,5 al bordo delle maiuscole.
  infoWrap: { marginTop: ab(23.5) },
  emptyText: { ...V2_TYPE.callout, paddingTop: ab(8) },
  pagHead: { flexDirection: 'row', alignItems: 'flex-start', gap: ab(16), paddingVertical: ab(16) },
  pagTitle: { ...V2_TYPE.rowTitle },
  pagSub: { ...V2_TYPE.rowDetail, marginTop: ab(3.5) },
  pagBig: { ...V2_TYPE.body, fontVariant: ['tabular-nums'] },
  // Voto e chevron sulla riga del titolo (come i valori delle righe del Profilo).
  pagChevron: { marginTop: 0 },
  // Dalla card Road alla riga come dalla card del profilo alle righe (set 4).
  pagWrap: { marginTop: ab(23.5) },
  ctaRow: { flexDirection: 'row', alignItems: 'center', gap: ab(12) },
  callBtn: {
    width: V2_CTA_HEIGHT,
    height: V2_CTA_HEIGHT,
    borderRadius: V2_CTA_RADIUS,
    backgroundColor: V2.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waBtn: { flex: 1 },
});
