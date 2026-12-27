import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Image,
  InteractionManager,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { Easing, FadeIn, makeMutable, runOnJS, useSharedValue, useAnimatedStyle, withTiming, type SharedValue } from 'react-native-reanimated';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { manageLessonStore, type ManageLessonData, type ManageLessonDetailsPayload, type ManageLessonVehicle } from '../stores/manageLessonStore';
import { swapStore } from '../stores/swapStore';
import { lessonDetailsStore, type LessonDetailsData } from '../stores/lessonDetailsStore';
import { instructorPickerStore } from '../stores/instructorPickerStore';
import { locationPickerStore } from '../stores/locationPickerStore';
import { locationFormStore } from '../stores/locationFormStore';
import { optionsPickerPath, optionsPickerStore } from '../stores/optionsPickerStore';
import { timePickerStore } from '../stores/timePickerStore';
import { canManageLessonPayments } from '../utils/lessonPayments';
import { formatShortDay } from '../utils/date';
import { roadStore } from '../road/roadStore';
import { SHEET_HANDOFF_MS, beginRoadEntry } from '../road/entryFlow';
import { lessonMinutes } from '../road/planStore';
import { isMotoLicenseCategory, vehicleServesStudent } from '../utils/license';
import { instructorCanUseVehicle } from '../utils/vehicles';
import { asMotoLessonType, MOTO_LESSON_TYPE_HINTS, MOTO_LESSON_TYPE_LABELS } from '../utils/motoLessonType';
import { rescheduleStore } from '../stores/rescheduleStore';
import { homeAddSheetStore } from '../stores/homeAddSheetStore';
import { nativeTabPlus } from '../components/TabPlusMenu';
import { bookingSheetStore } from '../stores/bookingSheetStore';
import { blockSheetStore } from '../stores/blockSheetStore';
import { sickLeaveSheetStore } from '../stores/sickLeaveSheetStore';
import { examSheetStore } from '../stores/examSheetStore';
import { groupLessonSheetStore } from '../stores/groupLessonSheetStore';
import { outOfAvailStore } from '../stores/outOfAvailStore';
import { cancelFaultStore, type CancelFault } from '../stores/cancelFaultStore';
import { lessonInvolvesInstructor, unionCoInstructors } from '../utils/coInstructors';
import { groupOutOfAvailability } from '../utils/outOfAvailability';
import { ScrubBubble } from '../components/BookableBand';
import { requestRoadCheck } from '../road/entryFlow';
import WeeklyAgendaView, { type AgendaCreateKind, type AgendaCreateSlot } from '../components/WeeklyAgendaView';
import { InstructorMenuTrigger, SchoolDayStrip, SchoolDayView, mondayOf, orderInstructors, toDateKey as schoolDateKey, type InstructorMenuSpec } from '../components/schoolDay';
import { useSchoolAvailability } from '../hooks/queries/useSchoolAvailability';
import type { BookingSuggestion } from '../stores/bookingSheetStore';
import { V2_FONT } from '../theme/fonts';
import { BackArrow, Cascade, EmptyMoment, Face, GrowIn, RowCard } from '../components/v2';

// La clessidra dell'attesa (stessa icona della sala d'attesa dell'iscrizione: un concetto, un'icona).
const ATTESA_ART = require('../../assets/icons3d-ai/clessidra.png');
import { V2, V2_GUTTER, V2_SHADOW, V2_TYPE } from '../theme/v2';
import { AgendaTitleMenu } from '../components/agenda/AgendaTitleMenu';
import { ScopeCapsules } from '../components/v2/Capsules';
import { VITA_ART } from '../theme/vitaArt';
import { useOwnerAgendaExtras } from '../hooks/queries/useOwnerAgendaExtras';
import { cancelledLessonsStore, dayNoteStore } from '../stores/cancelledLessonsStore';
import { primaryCtaShadow } from '../components/GradientCTA';
import { blockKindOf, examSlotKey } from '../utils/weeklyAgenda';
import { examLabelForType, isAnyExam, isDrivingExam, isTheoryExam } from '../utils/examKind';
import { examManageStore } from '../stores/examManageStore';
import { fetchGroupLesson, groupLessonManageStore } from '../stores/groupLessonManageStore';
import { ToastNotice, ToastTone } from '../components/ToastNotice';
import { regloApi } from '../services/regloApi';
import {
  AutoscuolaAppointmentWithRelations,
  AutoscuolaInstructor,
  AutoscuolaLocation,
  AutoscuolaSettings,
  AutoscuolaStudentPhase,
  AutoscuolaVehicle,
  InstructorBlock,
  OutOfAvailabilityAppointment,
} from '../types/regloApi';
import { useNavigation } from '@react-navigation/native';
import { colors, radii, spacing, typography } from '../theme';
import { formatDay, formatTime } from '../utils/date';
import { useSession } from '../context/SessionContext';
import { useAutoscuolaSettings } from '../hooks/queries/useAutoscuolaSettings';
import { useInstructorSettings } from '../hooks/queries/useInstructorSettings';
import { useAgendaBootstrap } from '../hooks/queries/useAgendaBootstrap';
import { useHolidays } from '../hooks/queries/useHolidays';
import { usePrefetchTheoryAttendance } from '../hooks/queries/useTheoryAttendance';
import { queryKeys, STALE_TIMES } from '../hooks/queries/queryKeys';

import { AvailabilityButton, InboxBellButton } from '../components/InboxBellButton';
import { prefetchRoadForAppointment } from '../road/roadAppointmentQuery';
import { useRoadEnabled } from '../hooks/useRoadEnabled';
import { useInstructorTabs } from '../hooks/useInstructorTabs';
import { useTabBarOverlap, useTabBarTopFromBottom } from '../components/tabBarSpace';
import { SOFT } from '../utils/motion';
import { getAgendaBootstrapComplete } from '../services/agendaBootstrapPaged';
import { ReduceMotion } from 'react-native-reanimated';
import { GhostVeil, ghostBarShown } from '../components/agenda/ghost';

// REG-638: icona del bottone «Entra in Road» (stessa della live card).

type InstructorActionStatus = 'checked_in' | 'no_show';
/**
 * Quale agenda (REG-794): «La mia» (settimana dell'istruttore), «Tutti» (giorno
 * della scuola a colonne-istruttore) o la settimana di un istruttore scelto
 * toccando il suo nome nelle colonne.
 */
type AgendaScope = { kind: 'personal' } | { kind: 'all' } | { kind: 'instructor'; instructorId: string };
const SCOPE_OPTIONS: Array<{ value: 'personal' | 'all'; label: string }> = [
  { value: 'personal', label: 'La mia' },
  { value: 'all', label: 'Tutti' },
];
type DrawerAction = InstructorActionStatus | 'save_details';
type LessonTypeOption = {
  value: string;
  label: string;
};

const LESSON_TYPE_OPTIONS: LessonTypeOption[] = [
  { value: 'manovre', label: 'Manovre' },
  { value: 'urbano', label: 'Urbano' },
  { value: 'extraurbano', label: 'Extraurbano' },
  { value: 'notturna', label: 'Notturna' },
  { value: 'autostrada', label: 'Autostrada' },
  { value: 'parcheggio', label: 'Parcheggio' },
  { value: 'altro', label: 'Altro' },
];


const normalizeStatus = (value: string | null | undefined) =>
  (value ?? '').trim().toLowerCase();



const ALLOWED_ACTION_STATUSES = new Set(['scheduled', 'confirmed', 'pending_review']);
const CLOSED_ACTION_STATUSES = new Set(['cancelled', 'completed', 'no_show']);
const VISIBLE_LESSON_STATUSES = new Set(['scheduled', 'confirmed', 'checked_in', 'pending_review', 'proposal', 'completed', 'no_show']);
const DETAILS_EDITABLE_STATUSES = new Set([
  'scheduled',
  'confirmed',
  'checked_in',
  'completed',
  'no_show',
  'pending_review',
]);

const STATUS_PRIORITY: Record<string, number> = {
  checked_in: 5,
  pending_review: 4,
  completed: 4,
  no_show: 3,
  scheduled: 2,
  confirmed: 2,
  cancelled: 0,
};



const getUpdatedAtTs = (lesson: AutoscuolaAppointmentWithRelations) =>
  new Date(lesson.updatedAt).getTime();

const getLessonIdentityKey = (lesson: AutoscuolaAppointmentWithRelations) => {
  if (lesson.slotId) return `slot:${lesson.slotId}`;
  return [
    'fallback',
    lesson.studentId,
    lesson.instructorId ?? '',
    lesson.vehicleId ?? '',
    lesson.startsAt,
    lesson.endsAt ?? '',
  ].join(':');
};

/**
 * Elenco istruttori che arriva a ogni caricamento: se è uguale a quello che c'è (stessi campi che l'Agenda usa) si
 * tiene il VECCHIO array. Un array nuovo ridisegnava colonne, volti e gli 8 menu nativi delle testate a ogni
 * caricamento e a ogni «La mia / Tutti» (piano 021 fase 2, fermi del thread JS misurati in Release).
 */
const keepInstructors = (next: AutoscuolaInstructor[]) => (prev: AutoscuolaInstructor[]) =>
  prev.length === next.length &&
  prev.every((p, i) => {
    const n = next[i];
    return p.id === n.id && p.name === n.name && p.userId === n.userId && p.phone === n.phone &&
      p.status === n.status && p.autonomousMode === n.autonomousMode;
  })
    ? prev
    : next;

/**
 * Il ritaglio di un ambito dal bootstrap dell'Agenda: guide non annullate di quell'istruttore (o di tutti se
 * `scopeInstructorId` manca) e i suoi blocchi. Stessa regola per il caricamento, la cache e il precaricamento.
 */
const sliceOfBootstrap = (
  bootstrap: { appointments: AutoscuolaAppointmentWithRelations[]; instructorBlocks?: InstructorBlock[] | null },
  scopeInstructorId: string | undefined,
): ScopeSlice => ({
  appointments: dedupeAppointments(
    bootstrap.appointments.filter(
      (item) =>
        (item.status ?? '').toLowerCase() !== 'cancelled' &&
        (scopeInstructorId ? lessonInvolvesInstructor(item, scopeInstructorId) : true),
    ),
  ),
  blocks: (bootstrap.instructorBlocks ?? []).filter((b) => (scopeInstructorId ? b.instructorId === scopeInstructorId : true)),
});

function dedupeAppointments(items: AutoscuolaAppointmentWithRelations[]) {
  const map = new Map<string, AutoscuolaAppointmentWithRelations>();
  for (const item of items) {
    const key = getLessonIdentityKey(item);
    const prev = map.get(key);
    if (!prev) {
      map.set(key, item);
      continue;
    }

    const itemPriority = STATUS_PRIORITY[normalizeStatus(item.status)] ?? 0;
    const prevPriority = STATUS_PRIORITY[normalizeStatus(prev.status)] ?? 0;
    if (itemPriority > prevPriority) {
      map.set(key, item);
      continue;
    }
    if (itemPriority < prevPriority) {
      continue;
    }
    if (getUpdatedAtTs(item) >= getUpdatedAtTs(prev)) {
      map.set(key, item);
    }
  }
  return Array.from(map.values());
};

const durationLabel = (lesson: AutoscuolaAppointmentWithRelations) => {
  const start = new Date(lesson.startsAt).getTime();
  const end = lesson.endsAt ? new Date(lesson.endsAt).getTime() : start + 30 * 60 * 1000;
  const minutes = Math.round((end - start) / 60000);
  return `${minutes} min`;
};

const getLessonEnd = (lesson: AutoscuolaAppointmentWithRelations) =>
  lesson.endsAt ? new Date(lesson.endsAt) : new Date(new Date(lesson.startsAt).getTime() + 30 * 60 * 1000);

const isLessonInProgressWindow = (
  lesson: AutoscuolaAppointmentWithRelations,
  now: Date,
) => {
  const startsAt = new Date(lesson.startsAt);
  const endsAt = getLessonEnd(lesson);
  return now >= startsAt && now < endsAt;
};

const computeStatusWindow = (lesson: AutoscuolaAppointmentWithRelations) => {
  const startsAt = new Date(lesson.startsAt);
  const opensAt = new Date(startsAt.getTime() - 10 * 60 * 1000);
  const closesAt = new Date(startsAt);
  closesAt.setHours(23, 59, 59, 999);
  return { opensAt, closesAt };
};

const toClockLabel = (value: Date) =>
  value.toLocaleTimeString('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
  });

const toDateOnlyString = (value: Date) => {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getActionAvailability = (
  lesson: AutoscuolaAppointmentWithRelations,
  now: Date,
  autoCheckinEnabled = false,
) => {
  const status = normalizeStatus(lesson.status);
  if (status === 'checked_in' && !autoCheckinEnabled) {
    return { enabled: false, reason: null as string | null };
  }
  if (status === 'checked_in' && autoCheckinEnabled) {
    const { closesAt } = computeStatusWindow(lesson);
    if (now > closesAt) {
      return { enabled: false, reason: null as string | null };
    }
    return { enabled: true, reason: '' };
  }
  if (CLOSED_ACTION_STATUSES.has(status)) {
    return { enabled: false, reason: null as string | null };
  }
  if (status === 'proposal') {
    return { enabled: false, reason: null as string | null };
  }
  if (!ALLOWED_ACTION_STATUSES.has(status)) {
    return { enabled: false, reason: null as string | null };
  }
  // pending_review lessons can be acted on at any time (no time window)
  if (status === 'pending_review') {
    return { enabled: true, reason: '' };
  }
  const { opensAt, closesAt } = computeStatusWindow(lesson);
  if (now < opensAt) {
    return { enabled: false, reason: `Disponibile dalle ${toClockLabel(opensAt)}` };
  }
  if (now > closesAt) {
    return { enabled: false, reason: 'Azione disponibile fino a fine giornata.' };
  }
  return { enabled: true, reason: '' };
};

const getLessonStateMeta = (lesson: AutoscuolaAppointmentWithRelations, now: Date) => {
  const status = normalizeStatus(lesson.status);
  if (!VISIBLE_LESSON_STATUSES.has(status)) return null;
  // Terminal statuses take priority over time-window checks
  if (status === 'completed') {
    // REG-825: come sulla web, una guida fatta dice la presenza.
    return { label: 'Presente', tone: 'confirmed' as const };
  }
  if (status === 'no_show') {
    return { label: 'Assente', tone: 'pending_review' as const };
  }
  if (status === 'cancelled') {
    return { label: 'Annullata', tone: 'pending_review' as const };
  }
  if (status === 'pending_review') {
    return { label: 'Presenza da segnare', tone: 'pending_review' as const };
  }
  if (isLessonInProgressWindow(lesson, now)) {
    if (status === 'checked_in') {
      return { label: 'In corso', tone: 'live' as const };
    }
    return { label: 'In corso', tone: 'scheduled' as const };
  }
  if (status === 'checked_in') {
    return { label: 'Confermata', tone: 'confirmed' as const };
  }
  return { label: 'Programmata', tone: 'scheduled' as const };
};

const normalizeLessonType = (value: string | null | undefined) =>
  (value ?? '').trim().toLowerCase();

const normalizeNotes = (value: string | null | undefined) => (value ?? '').trim();

const resolveInitialLessonType = (value: string | null | undefined) => {
  const normalized = normalizeLessonType(value);
  const match = LESSON_TYPE_OPTIONS.find((option) => option.value === normalized);
  return match?.value ?? '';
};

const isDetailsEditable = (lesson: AutoscuolaAppointmentWithRelations, _now: Date) => {
  const status = normalizeStatus(lesson.status);
  if (!DETAILS_EDITABLE_STATUSES.has(status)) return false;
  if (status === 'cancelled') return false;
  // Tipo guida / valutazione / note restano modificabili anche sulle guide già
  // concluse (completed / no_show / checked_in), senza limite temporale: una
  // valutazione o una nota si possono aggiungere/correggere a posteriori.
  return true;
};


const getLessonStateLabel = (lesson: AutoscuolaAppointmentWithRelations, now: Date) => {
  const meta = getLessonStateMeta(lesson, now);
  return meta?.label ?? lesson.status;
};



const addDays = (date: Date, amount: number) => {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + amount);
  return copy;
};



/* ── Inline Calendar Picker (no Modal, renders inside BottomSheet) ── */


/* ── Inline Time Picker (no Modal, renders inside BottomSheet) ── */


/** Cambio istruttore su guida conclusa: finestra del titolare (= backend). */
const CONCLUDED_INSTRUCTOR_CHANGE_DAYS = 30;

const NO_OOB: OutOfAvailabilityAppointment[] = [];
/** Ambito dei dati dell'Agenda: le proprie guide o quelle di tutta la scuola (piano 018 fase 2). */
type ScopeKey = 'personal' | 'all';
type ScopeSlice = { appointments: AutoscuolaAppointmentWithRelations[]; blocks: InstructorBlock[] };
const NO_APPTS: AutoscuolaAppointmentWithRelations[] = [];
const NO_BLOCKS: InstructorBlock[] = [];
const NO_AVAIL: Record<string, Array<{ startMinutes: number; endMinutes: number }>> = {};
/** Le viste dell'Agenda, ognuna nel suo slot: «Tutti» (giorno a colonne), la propria settimana, il proprio giorno,
 *  la settimana di un istruttore scelto. */
type AgendaPane = 'school' | 'week' | 'myday' | 'focus';

export const IstruttoreHomeScreen = ({ ownerMode = false }: { ownerMode?: boolean } = {}) => {
  const router = useRouter();
  // REG-638 «T1 piatta»: Disponibilità e Notifiche non sono più tab per l'istruttore,
  // si aprono da orologio e campanella in testa all'Agenda.
  // Piano 018: anche il titolare puro ha la campanella (non l'orologio: non ha una disponibilità sua).
  const headerActions = useInstructorTabs().instructorApp || ownerMode;
  const { instructorId, autoscuolaRole, activeCompanyId } = useSession();
  const { width: screenWidth } = useWindowDimensions();
  const safeInsets = useSafeAreaInsets();
  // Owner (titolare puro, senza instructorId) vede la stessa home dell'istruttore
  // ma in SOLA LETTURA e con scope fisso "tutti gli istruttori": niente FAB,
  // niente prenotazione/band, niente azioni mutanti sulle guide.
  const canSwitchScope = !ownerMode && autoscuolaRole === 'INSTRUCTOR_OWNER';
  // Piano titolare/001 fase 7: l'ufficio (titolare e titolare-istruttore) vede anche le guide annullate da
  // sostituire e le note del giorno, come l'agenda web. Una query a parte, in cache persistita.
  const office = autoscuolaRole === 'OWNER' || autoscuolaRole === 'INSTRUCTOR_OWNER';
  const officeExtras = useOwnerAgendaExtras(office);
  const [calendarScope, setCalendarScope] = useState<'personal' | 'all'>(ownerMode ? 'all' : 'personal');
  const effectiveInstructorId = ownerMode || calendarScope === 'all' ? undefined : instructorId;
  // Filtro per istruttore (09/11/2026): con «Tutti» caricato, scegliere un
  // istruttore filtra in memoria — nessuna chiamata al tocco.
  const [focusInstructorId, setFocusInstructorId] = useState<string | null>(null);
  const [scopeInstructors, setScopeInstructors] = useState<AutoscuolaInstructor[]>([]);
  // Guide e blocchi PER AMBITO (piano 018 fase 2): «La mia» e «Tutti» hanno ciascuno i suoi dati, così al cambio
  // ogni griglia mostra sempre i propri (mai quelli dell'altro ambito in attesa della rete) e l'altro ambito si
  // precarica dopo ogni caricamento. `undefined` = quell'ambito non è ancora mai arrivato (skeleton).
  const [scopeData, setScopeData] = useState<Partial<Record<ScopeKey, ScopeSlice>>>({});
  const scopeKey: ScopeKey = effectiveInstructorId ? 'personal' : 'all';
  const appointments = scopeData[scopeKey]?.appointments ?? NO_APPTS;
  const instructorBlocks = scopeData[scopeKey]?.blocks ?? NO_BLOCKS;
  // Ambiti di cui è arrivata la finestra intera: da lì la sola «settimana a schermo» (caricamento a scalare) non
  // li tocca più.
  const loadedScopesRef = useRef(new Set<ScopeKey>());
  const putScope = useCallback((key: ScopeKey, slice: ScopeSlice) => {
    loadedScopesRef.current.add(key);
    setScopeData((prev) => ({ ...prev, [key]: slice }));
  }, []);
  // Il giorno a schermo per `loadData`, senza farla cambiare (e ricaricare) a ogni giorno toccato.
  const selectedDateRef = useRef(new Date());
  const [featuredAppointments, setFeaturedAppointments] = useState<
    AutoscuolaAppointmentWithRelations[]
  >([]);
  const [students, setStudents] = useState<Array<{ id: string; firstName: string; lastName: string; phone?: string | null; assignedInstructorId?: string | null; licenseCategory?: string | null; transmission?: string | null; studentPhase?: AutoscuolaStudentPhase; defaultLocationId?: string | null; defaultLocationName?: string | null; locationIds?: string[] }>>([]);
  const [vehicles, setVehicles] = useState<Array<{ id: string; name: string; color?: string | null; assignedInstructorId?: string | null; poolInstructorIds?: string[] | null; licenseCategory?: string | null; transmission?: string | null }>>([]);
  const [settings, setSettings] = useState<AutoscuolaSettings | null>(null);
  // Fetch window, DECOUPLED from the displayed day. loadData fetches this whole
  // window in one bootstrap call; the timeline then filters it client-side to
  // `selectedDate`. Selecting another day inside the window costs zero network
  // and shows no skeleton (data is already loaded). The window only recenters
  // when selectedDate approaches an edge → effectively prefetches neighbours.
  const [loadRange, setLoadRange] = useState<{ from: string; to: string }>(() => {
    const from = new Date();
    from.setDate(from.getDate() - 7);
    from.setHours(0, 0, 0, 0);
    const to = new Date();
    // Baseline forward reach before settings load (recentered to the real
    // booking horizon below, once availabilityWeeks is known). +21 was shorter
    // than the booking horizon, so a lesson booked ~3+ weeks out (e.g. July) fell
    // outside the window and vanished after booking. 35d is a safe floor.
    to.setDate(to.getDate() + 35);
    to.setHours(23, 59, 59, 999);
    return { from: from.toISOString(), to: to.toISOString() };
  });
  const [clockTick, setClockTick] = useState(() => Date.now());
  const [initialLoading, setInitialLoading] = useState(true);
  const [rangeLoading, setRangeLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null);
  // Ghost-block CTA visible in the weekly grid → hide the FAB underneath it.
  const [ghostCtaActive, setGhostCtaActive] = useState(false);
  const [sheetLesson, setSheetLesson] = useState<AutoscuolaAppointmentWithRelations | null>(null);
  const [pendingAction, setPendingAction] = useState<DrawerAction | null>(null);
  // "Blocca slot" + "Malattia" now live as standalone modal routes
  // (app/(tabs)/home/block-slot.tsx, sick-leave.tsx) driven by their own stores.
  const [defaultLocation, setDefaultLocation] = useState<AutoscuolaLocation | null>(null);
  // Load company default sede once (used to pre-populate Luogo field)
  useEffect(() => {
    let cancelled = false;
    regloApi
      .getLocations()
      .then((list) => {
        if (cancelled) return;
        const def = list?.find((l) => l.isDefault) ?? null;
        setDefaultLocation(def);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  const rangeKeyRef = useRef<string | null>(null);
  const loadRequestRef = useRef(0);
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  selectedDateRef.current = selectedDate;
  // «Oggi» del menu del titolo: la settimana torna su oggi.
  const [todayTick, setTodayTick] = useState(0);
  const selectedWeekKey = useMemo(() => {
    const m = new Date(selectedDate);
    const dow = m.getDay();
    m.setDate(m.getDate() + (dow === 0 ? -6 : 1 - dow));
    m.setHours(0, 0, 0, 0);
    return m.getTime();
  }, [selectedDate]);
  const [instructorList, setInstructorList] = useState<AutoscuolaInstructor[]>([]);
  const [instructorListLoading, setInstructorListLoading] = useState(false);
  // Per-day availability cache (day view): seed instantly on day change so a
  // revisited day is stable (no stale-previous-day flash, no reload glitch).
  // Keyed by YYYY-MM-DD. Loaded for a 3-week window (prev/current/next) so the
  // weekly pager can swipe to adjacent weeks with availability already present.
  const [weekAvailability, setWeekAvailability] = useState<Record<string, Array<{ startMinutes: number; endMinutes: number }>>>({});
  const [holidays, setHolidays] = useState<Set<string>>(new Set());
  const [instructorAutonomousMode, setInstructorAutonomousMode] = useState(false);
  const [clusterDurations, setClusterDurations] = useState<number[] | null>(null);
  const dayScrollRef = useRef<ScrollView | null>(null);
  const queryClient = useQueryClient();
  const { enabled: roadEnabled } = useRoadEnabled();

  // ── Query hooks for cold-start cache hydration ──
  const bootstrapParams = useMemo(() => {
    if (!instructorId && !ownerMode) return null;
    return {
      ...(effectiveInstructorId ? { instructorId: effectiveInstructorId } : {}),
      from: loadRange.from,
      to: loadRange.to,
      limit: 400,
    };
  }, [instructorId, ownerMode, loadRange, effectiveInstructorId]);

  const bootstrapCached = useAgendaBootstrap(bootstrapParams);
  const settingsCached = useAutoscuolaSettings();
  const instructorSettingsCached = useInstructorSettings();
  const holidayParams = useMemo(() => {
    const today = new Date();
    const from = addDays(today, -14);
    const to = addDays(today, 52 * 7);
    return { from: from.toISOString(), to: to.toISOString() };
  }, []);
  const holidaysCached = useHolidays(holidayParams);

  // Hydrate state from cache on cold start (before loadData runs).
  // Piano 023 M: in un effetto di LAYOUT, cioè prima che il fotogramma si veda. Con `useEffect` il primo
  // fotogramma a freddo era lo skeleton anche coi dati in cache (poi cambio al fotogramma dopo, cascata lenta da
  // «senza dati»): ora la cache si disegna subito, e lo skeleton resta solo quando la cache non c'è.
  const hydratedFromCache = useRef(false);
  useLayoutEffect(() => {
    if (hydratedFromCache.current) return;
    const bootstrap = bootstrapCached.data;
    const settingsData = settingsCached.data;
    if (!bootstrap || !settingsData) return;
    hydratedFromCache.current = true;

    setSettings(settingsData);
    setStudents(bootstrap.students);
    setScopeInstructors(keepInstructors(bootstrap.instructors ?? []));
    setVehicles(bootstrap.vehicles ?? []);
    putScope(scopeKey, sliceOfBootstrap(bootstrap, effectiveInstructorId ?? undefined));
    // L'altro ambito, se la cache persistita ce l'ha già: il primo cambio «La mia» ↔ «Tutti» è pieno da subito.
    if (canSwitchScope && instructorId) {
      const otherId = effectiveInstructorId ? undefined : instructorId;
      const other = queryClient.getQueryData<typeof bootstrap>(
        queryKeys.agendaBootstrap(activeCompanyId, {
          ...(otherId ? { instructorId: otherId } : {}),
          from: loadRange.from,
          to: loadRange.to,
          limit: 400,
        }),
      );
      if (other) putScope(otherId ? 'personal' : 'all', sliceOfBootstrap(other, otherId));
    }
    setInitialLoading(false);
    setRangeLoading(false);

    // Hydrate holidays from cache
    if (holidaysCached.data) {
      const set = new Set<string>();
      for (const h of holidaysCached.data) {
        const d = new Date(h.date);
        set.add(toDateOnlyString(d));
      }
      setHolidays(set);
    }

    // Hydrate cluster settings
    const cs = instructorSettingsCached.data;
    if (cs) {
      const currentInstructor = bootstrap.instructors?.find((inst) => inst.id === instructorId);
      const isAutonomous = currentInstructor?.autonomousMode ?? false;
      setInstructorAutonomousMode(isAutonomous);
      if (isAutonomous && cs.settings?.bookingSlotDurations?.length) {
        setClusterDurations(cs.settings.bookingSlotDurations);
      }
    }
  }, [bootstrapCached.data, settingsCached.data, instructorSettingsCached.data, holidaysCached.data, effectiveInstructorId, instructorId, scopeKey, putScope, canSwitchScope, queryClient, activeCompanyId, loadRange]);


  const loadData = useCallback(async (opts?: { force?: boolean }): Promise<AutoscuolaAppointmentWithRelations[]> => {
    if (!instructorId && !ownerMode) return [];
    // force=true (default) bypasses the TanStack cache (staleTime 0) so callers
    // after a mutation / pull-to-refresh always hit the network. The initial
    // mount load and the focus listener pass force=false: if the TanStack cache
    // (already hydrated on cold start) is still fresh, fetchQuery returns it
    // without a network round-trip, killing the cold-start double-fetch.
    const force = opts?.force ?? true;
    const requestId = ++loadRequestRef.current;
    setError(null);
    try {
      // Fetch the whole rolling window (decoupled from the displayed day).
      const from = new Date(loadRange.from);
      const to = new Date(loadRange.to);
      const rangeKey = `${from.toISOString()}|${to.toISOString()}`;
      if (rangeKeyRef.current !== rangeKey) {
        setRangeLoading(true);
      }
      rangeKeyRef.current = rangeKey;
      const featuredFrom = new Date();
      featuredFrom.setDate(featuredFrom.getDate() - 1);
      featuredFrom.setHours(0, 0, 0, 0);
      const featuredTo = new Date();
      featuredTo.setDate(featuredTo.getDate() + 60);
      featuredTo.setHours(23, 59, 59, 999);

      // Bootstrap params MUST match useAgendaBootstrap's bootstrapParams exactly
      // so fetchQuery shares the same cache entry (dedup with the hydration hook).
      const bootstrapParams = {
        ...(effectiveInstructorId ? { instructorId: effectiveInstructorId } : {}),
        from: from.toISOString(),
        to: to.toISOString(),
        limit: 400,
      };
      /*
       * Caricamento a scalare (piano 021 fase 2, Tiziano 18/12/2026: «Tutti» restava ~3 s ferma al primo passaggio).
       * 1) Ogni ambito che non ha ancora niente riceve SUBITO la settimana a schermo (una chiamata piccola), così la
       *    griglia si riempie prima; 2) la finestra intera (le settimane vicine) arriva dopo e la sostituisce;
       * 3) per l'istruttore-titolare l'altro ambito parte ADESSO, in parallelo, non più in coda a «La mia» e alle
       *    altre quattro chiamate: al primo tocco su «Tutti» i dati ci sono già o stanno arrivando.
       */
      const otherId = canSwitchScope && instructorId ? (effectiveInstructorId ? undefined : instructorId) : null;
      const weekFrom = mondayOf(selectedDateRef.current);
      const weekTo = addDays(weekFrom, 7);
      const weekFirst = (scopeId: string | undefined) => {
        const key: ScopeKey = scopeId ? 'personal' : 'all';
        if (loadedScopesRef.current.has(key)) return;
        regloApi
          .getAgendaBootstrap({ ...(scopeId ? { instructorId: scopeId } : {}), from: weekFrom.toISOString(), to: weekTo.toISOString(), limit: 400 })
          .then((week) => {
            if (loadedScopesRef.current.has(key)) return; // la finestra intera è già arrivata: vince lei
            setScopeInstructors(keepInstructors(week.instructors ?? []));
            setScopeData((prev) => (prev[key] ? prev : { ...prev, [key]: sliceOfBootstrap(week, scopeId) }));
          })
          .catch(() => undefined);
      };
      weekFirst(effectiveInstructorId ?? undefined);
      if (otherId !== null) {
        weekFirst(otherId);
        const otherParams = { ...(otherId ? { instructorId: otherId } : {}), from: bootstrapParams.from, to: bootstrapParams.to, limit: 400 };
        queryClient
          .fetchQuery({
            queryKey: queryKeys.agendaBootstrap(activeCompanyId, otherParams),
            queryFn: () => getAgendaBootstrapComplete(otherParams),
            staleTime: force ? 0 : STALE_TIMES.agendaBootstrap,
          })
          .then((other) => {
            if (requestId !== loadRequestRef.current) return;
            putScope(otherId ? 'personal' : 'all', sliceOfBootstrap(other, otherId));
          })
          .catch(() => undefined);
      }
      const [
        agendaBootstrap,
        featuredAppointmentsResponse,
        settingsResponse,
        wideSickBlocks,
        clusterSettingsResponse,
      ] =
        await Promise.all([
          // Routed through TanStack: force ⇒ staleTime 0 (always network);
          // otherwise reuse the fresh cache shared with useAgendaBootstrap.
          queryClient.fetchQuery({
            queryKey: queryKeys.agendaBootstrap(activeCompanyId, bootstrapParams),
            queryFn: () => getAgendaBootstrapComplete(bootstrapParams),
            staleTime: force ? 0 : STALE_TIMES.agendaBootstrap,
          }),
          regloApi.getAppointments({
            ...(effectiveInstructorId ? { instructorId: effectiveInstructorId } : {}),
            from: featuredFrom.toISOString(),
            to: featuredTo.toISOString(),
            limit: 220,
            light: true,
          }),
          queryClient.fetchQuery({
            queryKey: queryKeys.autoscuolaSettings(activeCompanyId),
            queryFn: () => regloApi.getAutoscuolaSettings(),
            staleTime: force ? 0 : STALE_TIMES.settings,
          }),
          // Lightweight fetch of sick_leave blocks over wide range for calendar dots.
          // Owner (no instructorId) → omit it so the API returns all instructors'.
          regloApi.getInstructorBlocks({
            ...(effectiveInstructorId
              ? { instructorId: effectiveInstructorId }
              : instructorId
                ? { instructorId }
                : {}),
            from: featuredFrom.toISOString(),
            to: featuredTo.toISOString(),
            reason: 'sick_leave',
          }),
          queryClient
            .fetchQuery({
              queryKey: queryKeys.instructorSettings(activeCompanyId),
              queryFn: () => regloApi.getInstructorSettings(),
              staleTime: force ? 0 : STALE_TIMES.instructorSettings,
            })
            .catch(() => null),
        ]);
      if (requestId !== loadRequestRef.current) {
        return [];
      }
      setSettings(settingsResponse);
      setStudents(agendaBootstrap.students);
      setScopeInstructors(keepInstructors(agendaBootstrap.instructors ?? []));
      setVehicles(agendaBootstrap.vehicles);
      const currentInstructor = agendaBootstrap.instructors?.find(
        (inst) => inst.id === instructorId,
      );
      const isAutonomous = currentInstructor?.autonomousMode ?? false;
      setInstructorAutonomousMode(isAutonomous);
      // Use cluster durations only if instructor is in autonomous mode
      if (isAutonomous && clusterSettingsResponse?.settings?.bookingSlotDurations?.length) {
        setClusterDurations(clusterSettingsResponse.settings.bookingSlotDurations);
      } else {
        setClusterDurations(null);
      }
      const slice = sliceOfBootstrap(agendaBootstrap, effectiveInstructorId ?? undefined);
      // Merge wide-range sick_leave blocks with current-range blocks
      const mergedBlocks = [...slice.blocks];
      for (const sb of wideSickBlocks) {
        if (!mergedBlocks.some((b) => b.id === sb.id)) {
          mergedBlocks.push(sb);
        }
      }
      const notCancelled = (item: { status?: string | null }) => (item.status ?? '').toLowerCase() !== 'cancelled';
      const matchesScope = (item: {
        instructorId?: string | null;
        coInstructors?: Array<{ id: string }> | null;
      }) => (effectiveInstructorId ? lessonInvolvesInstructor(item, effectiveInstructorId) : true);
      const nextFeaturedAppointments = dedupeAppointments(
        featuredAppointmentsResponse.filter((item) => matchesScope(item) && notCancelled(item)),
      );
      const mergedAppointments = slice.appointments;
      putScope(effectiveInstructorId ? 'personal' : 'all', { appointments: mergedAppointments, blocks: mergedBlocks });
      setFeaturedAppointments(nextFeaturedAppointments);
      return mergedAppointments;
    } catch (err) {
      if (requestId !== loadRequestRef.current) {
        return [];
      }
      setError(err instanceof Error ? err.message : 'Errore nel caricamento');
      return [];
    } finally {
      // L'ultima richiesta finita spegne SEMPRE lo skeleton: se una richiesta
      // nuova (stessa finestra) parte mentre la prima che l'aveva acceso è in
      // volo, la prima viene scartata e con una settimana vuota lo skeleton
      // restava acceso per sempre.
      if (requestId === loadRequestRef.current) {
        setInitialLoading(false);
        setRangeLoading(false);
      }
    }
  }, [loadRange, instructorId, ownerMode, effectiveInstructorId, queryClient, activeCompanyId, canSwitchScope, putScope]);

  // Guide fuori disponibilità in cache persistita (piano 013): la card c'è dal primo fotogramma, coi suoi ossi
  // sopra, invece di arrivare dopo lo skeleton e spingere giù la griglia. Owner → nessun instructorId: l'API dà
  // quelle di tutti, stessa chiave di «Oggi» del titolare.
  // Piano 018 fase 3: in «Tutti» (e sempre per il titolare) quelle di tutta la scuola, in «La mia» solo le
  // proprie. Prima «Tutti» contava solo le proprie (1 invece di 7). Ogni ambito ha la sua chiave in cache.
  const oobEnabled = !!activeCompanyId && (!!instructorId || ownerMode);
  const oobInstructorId = ownerMode || calendarScope === 'all' ? null : instructorId ?? null;
  const oobQuery = useQuery({
    queryKey: oobInstructorId ? ['out-of-availability', activeCompanyId, oobInstructorId] : ['out-of-availability', activeCompanyId],
    queryFn: async () => {
      const data = await regloApi.getOutOfAvailabilityAppointments(oobInstructorId ?? undefined);
      return Array.isArray(data) ? data : [];
    },
    enabled: oobEnabled,
    staleTime: 60 * 1000,
    // Cambio d'ambito: la card resta col numero di prima finché arriva quello nuovo (niente card che sparisce e
    // ricompare spostando la griglia, Tiziano 18/12/2026).
    placeholderData: (prev) => prev,
  });
  // L'altro ambito precaricato in sottofondo: al cambio «La mia / Tutti» il numero giusto c'è già.
  useEffect(() => {
    if (!oobEnabled || ownerMode || !canSwitchScope || !instructorId) return;
    const otherId = oobInstructorId ? null : instructorId;
    const task = InteractionManager.runAfterInteractions(() => {
      void queryClient.prefetchQuery({
        queryKey: otherId ? ['out-of-availability', activeCompanyId, otherId] : ['out-of-availability', activeCompanyId],
        queryFn: async () => {
          const data = await regloApi.getOutOfAvailabilityAppointments(otherId ?? undefined);
          return Array.isArray(data) ? data : [];
        },
        staleTime: 60 * 1000,
      });
    });
    return () => task.cancel();
  }, [oobEnabled, ownerMode, canSwitchScope, instructorId, oobInstructorId, queryClient, activeCompanyId]);
  const outOfAvailAppointments: OutOfAvailabilityAppointment[] = oobQuery.data ?? NO_OOB;
  const oobPending = oobEnabled && oobQuery.isPending;
  const refetchOob = oobQuery.refetch;
  const loadOutOfAvailability = useCallback(() => {
    if (!oobEnabled) return;
    void refetchOob();
  }, [oobEnabled, refetchOob]);

  const loadHolidays = useCallback(async () => {
    try {
      const today = new Date();
      const from = addDays(today, -14);
      const to = addDays(today, 52 * 7);
      const response = await regloApi.getHolidays({
        from: from.toISOString(),
        to: to.toISOString(),
      });
      const set = new Set<string>();
      const list = Array.isArray(response) ? response : [];
      for (const h of list) {
        const d = new Date(h.date);
        set.add(toDateOnlyString(d));
      }
      setHolidays(set);
    } catch {
      // silent
    }
  }, []);

  const firstLoad = useRef(true);
  useEffect(() => {
    // Initial load: reuse the fresh TanStack cache when present (no double
    // fetch on cold start) and fire out-of-availability in parallel rather
    // than chaining it behind loadData.
    // Le guide fuori disponibilità le carica la loro query (cache persistita).
    if (firstLoad.current) {
      firstLoad.current = false;
      loadData({ force: false });
      return;
    }
    // Cambio d'ambito o di finestra (Tiziano 18/12/2026, scatti su «La mia / Tutti»): i dati dei due ambiti sono
    // già precaricati; il ricontrollo (più setState in fila su tutta l'Agenda) parte a dissolvenza finita, mai
    // mentre le viste si incrociano.
    let task: { cancel: () => void } | null = null;
    const t = setTimeout(() => {
      task = InteractionManager.runAfterInteractions(() => loadData({ force: false }));
    }, 260);
    return () => {
      clearTimeout(t);
      task?.cancel();
    };
  }, [loadData]);

  useEffect(() => {
    const interval = setInterval(() => {
      setClockTick(Date.now());
    }, 30_000);
    return () => clearInterval(interval);
  }, []);


  const now = useMemo(() => new Date(clockTick), [clockTick]);
  const bookingActors = settings?.appBookingActors ?? 'students';
  const instructorBookingMode = settings?.instructorBookingMode ?? 'manual_engine';
  // Colore blocchi agenda (pannello web "Aspetto"): criterio + override + eccezioni.
  const canInstructorBook =
    !ownerMode && (bookingActors === 'instructors' || bookingActors === 'both');
  const bookingDurations = useMemo(
    () =>
      (clusterDurations ?? settings?.bookingSlotDurations ?? [30, 60]).slice().sort((a, b) => a - b),
    [clusterDurations, settings?.bookingSlotDurations],
  );
  const clustersActive = Boolean(instructorAutonomousMode);
  const assignedStudents = useMemo(
    () => students.filter((s) => s.assignedInstructorId === instructorId),
    [students, instructorId],
  );
  const unassignedStudents = useMemo(
    () => students.filter((s) => s.assignedInstructorId !== instructorId),
    [students, instructorId],
  );
  // Chi può ricevere una guida (REG-499): solo la fase PRATICA. Un AWAITING non
  // ha il percorso attivato, un TEORIA non ha ancora il foglio rosa e un
  // PATENTATO ha finito — nel picker dell'istruttore erano tutti selezionabili,
  // e i due estremi (patentati e teoria) sono proprio quelli che Tiziano vedeva
  // in lista. La fase arriva già nel bootstrap agenda, bastava guardarla.
  // Nota: `studentPhase` assente = autoscuola legacy senza fasi → il default
  // dello schema è PRATICA, quindi l'allievo resta prenotabile (mai una lista
  // vuota per chi le fasi non le usa).
  const bookableStudents = useMemo(
    () => students.filter((s) => (s.studentPhase ?? 'PRATICA') === 'PRATICA'),
    [students],
  );
  const bookingStudentOptions = useMemo(() => {
    const toOption = (student: typeof students[number], offCluster: boolean) => ({
      value: student.id,
      label: `${student.firstName} ${student.lastName}`.trim(),
      subtitle: offCluster ? 'Non assegnato a te' : (null as string | null),
      licenseCategory: student.licenseCategory ?? null,
      transmission: student.transmission ?? null,
      // Luogo di default (REG-392): precompila il Luogo alla selezione dell'allievo.
      defaultLocationId: student.defaultLocationId ?? null,
      defaultLocationName: student.defaultLocationName ?? null,
      // REG-725: i suoi luoghi entrano nella regola del Luogo precompilato.
      locationIds: student.locationIds ?? [],
      assignedInstructorId: student.assignedInstructorId ?? null,
    });
    if (!clustersActive) {
      // No cluster lock \u2014 all students are equivalent
      return bookableStudents.map((s) => toOption(s, false));
    }
    // Clusters active: own students first, then others (marked)
    const bookable = new Set(bookableStudents.map((s) => s.id));
    return [
      ...assignedStudents.filter((s) => bookable.has(s.id)).map((s) => toOption(s, false)),
      ...unassignedStudents.filter((s) => bookable.has(s.id)).map((s) => toOption(s, true)),
    ];
  }, [bookableStudents, assignedStudents, unassignedStudents, clustersActive]);
  // ── Quale agenda (REG-794): La mia · Tutti (giorno della scuola) · un istruttore ──
  const scopeDirectory = useMemo(
    () => Object.fromEntries(scopeInstructors.map((i) => [i.id, { name: i.name, userId: i.userId ?? null, phone: i.phone ?? null }])),
    [scopeInstructors],
  );
  // Un istruttore che non c'è più (disattivato, altra autoscuola) torna a «Tutti».
  const focusId = focusInstructorId && scopeDirectory[focusInstructorId] ? focusInstructorId : null;
  const currentScope: AgendaScope = focusId
    ? { kind: 'instructor', instructorId: focusId }
    : effectiveInstructorId
      ? { kind: 'personal' }
      : { kind: 'all' };
  const showSchoolDay = currentScope.kind === 'all';
  // «Giorno · La mia» (v2, tavola 31): il titolo «mese ⌄» sceglie fra Giorno e
  // Settimana; l'Agenda si apre sulla Settimana. Solo per la propria agenda:
  // «Tutti» è già un giorno, la settimana di un collega resta settimana.
  const [personalView, setPersonalView] = useState<'week' | 'day'>('week');
  const showMyDay = currentScope.kind === 'personal' && personalView === 'day';
  const showDay = showSchoolDay || showMyDay;
  // Colonne del giorno della scuola: «Tu» per primo, poi l'ordine scelto sul web.
  // L'ordine arriva coi settings, un array nuovo a ogni caricamento: conta il contenuto. Con lo stesso contenuto
  // resta lo STESSO elenco, sennò testate (8 menu nativi) e colonne si ridisegnavano a ogni caricamento (piano 021).
  const instructorOrderKey = (settings?.agendaInstructorOrder ?? []).join(',');
  const schoolInstructors = useMemo(
    () => orderInstructors(scopeInstructors, instructorOrderKey ? instructorOrderKey.split(',') : [], canSwitchScope ? instructorId : null),
    [scopeInstructors, instructorOrderKey, canSwitchScope, instructorId],
  );
  // «La mia · Tutti» come schede alla Airbnb coi volti (piano 018 fase 6, fase3b A): il proprio volto; i primi tre della scuola.
  const scopeTabs = useMemo(() => {
    const me = instructorId ? scopeDirectory[instructorId] : null;
    return SCOPE_OPTIONS.map((o) => ({
      ...o,
      faces:
        o.value === 'personal'
          ? me ? [{ key: instructorId!, userId: me.userId, name: me.name }] : []
          : schoolInstructors.slice(0, 3).map((i) => ({ key: i.id, userId: i.userId ?? null, name: i.name })),
    }));
  }, [instructorId, scopeDirectory, schoolInstructors]);
  // Disponibilità di tutti per la settimana mostrata (giorno della scuola e settimana di un collega).
  const schoolWeekKey = schoolDateKey(mondayOf(selectedDate));
  const schoolMonday = useMemo(() => mondayOf(selectedDate), [schoolWeekKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // ── Le viste dell'Agenda a slot (piano 018 fase 2) ──
  // Ogni vista ha i SUOI dati: «Tutti» e la settimana di un collega quelli della scuola, la propria settimana e il
  // proprio giorno i propri. Così, durante la dissolvenza, quella che esce resta com'era.
  const personalSlice = scopeData.personal;
  const allSlice = scopeData.all;
  const personalAppts = personalSlice?.appointments ?? NO_APPTS;
  const personalBlocks = personalSlice?.blocks ?? NO_BLOCKS;
  const allAppts = allSlice?.appointments ?? NO_APPTS;
  const allBlocks = allSlice?.blocks ?? NO_BLOCKS;
  // REG-1004: presenti delle teoriche vicine al giorno a schermo (da ieri a 7 giorni), letti a schermo fermo,
  // così la riga «Presenti» del foglio della lezione ha già il numero al tocco.
  const prefetchTheoryAttendance = usePrefetchTheoryAttendance();
  const theoryIdsKey = useMemo(() => {
    const from = new Date(selectedDate); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - 1);
    const to = new Date(from); to.setDate(to.getDate() + 9);
    const ids = new Set<string>();
    for (const b of [...personalBlocks, ...allBlocks]) {
      if (blockKindOf(b.reason) !== 'theory') continue;
      const t = new Date(b.startsAt).getTime();
      if (t >= from.getTime() && t < to.getTime()) ids.add(b.id);
    }
    return [...ids].sort().join(',');
  }, [personalBlocks, allBlocks, selectedDate]);
  useEffect(() => {
    if (theoryIdsKey) prefetchTheoryAttendance(theoryIdsKey.split(','));
  }, [theoryIdsKey, prefetchTheoryAttendance]);
  // Skeleton finché un ambito non è mai arrivato (o la finestra nuova è in caricamento e non c'è niente da mostrare).
  const sliceLoading = (slice: ScopeSlice | undefined) =>
    !slice || ((initialLoading || rangeLoading) && slice.appointments.length === 0);
  const activePane: AgendaPane = showSchoolDay ? 'school' : focusId ? 'focus' : personalView === 'day' ? 'myday' : 'week';
  // La vista che esce si calcola nel render stesso (non in un effetto): la nuova nasce già a opacità 0 sopra la vecchia.
  const [paneTrack, setPaneTrack] = useState<{ current: AgendaPane; leaving: AgendaPane | null }>({ current: activePane, leaving: null });
  if (paneTrack.current !== activePane) setPaneTrack({ current: activePane, leaving: paneTrack.current });
  const leavingPane = paneTrack.current !== activePane ? paneTrack.current : paneTrack.leaving;
  const paneSwapDone = useCallback(() => setPaneTrack((t) => (t.leaving ? { ...t, leaving: null } : t)), []);
  // Le viste fra cui si passa restano montate (ferme quando nascoste), così il cambio è solo una dissolvenza, con lo
  // scroll e la settimana di prima: la propria Settimana e il proprio Giorno (istruttore), più «Tutti» per
  // l'istruttore-titolare. Le nascoste si montano dopo il primo disegno (ciò che non si vede si monta dopo, §4.4); la
  // settimana di un collega no (si apre e si chiude). Montare il Giorno al tocco teneva fermo il menu ~200 ms.
  const [panesWarm, setPanesWarm] = useState(false);
  useEffect(() => {
    if (ownerMode || initialLoading || panesWarm) return;
    const task = InteractionManager.runAfterInteractions(() => setPanesWarm(true));
    return () => task.cancel();
  }, [ownerMode, initialLoading, panesWarm]);
  const keepPanes = canSwitchScope && panesWarm;
  /*
   * «La mia / Tutti» senza fermi (Tiziano 18/12/2026, fluidità prima di tutto): la vista di arrivo è già montata coi
   * suoi dati (`keptPanes`), quindi l'incrocio parte DAL TOCCO sul thread della UI (`scopePickUI`): la vista di
   * arrivo va piena SOTTO quella attiva, e quella attiva sfuma via in 180 ms (mai un fotogramma vuoto). Il ridisegno
   * di React (cambio d'ambito) arriva a scheda ferma e trova le opacità già giuste.
   */
  const paneOpacity = useMemo(() => AGENDA_PANES.map(() => makeMutable(0)), []);
  const activePaneIdx = useSharedValue(0);
  const personalPaneIdx = useSharedValue(AGENDA_PANES.indexOf('week'));
  const panesReady = useSharedValue(0);
  useEffect(() => {
    activePaneIdx.value = AGENDA_PANES.indexOf(activePane);
    personalPaneIdx.value = AGENDA_PANES.indexOf(personalView === 'day' ? 'myday' : 'week');
    panesReady.value = keepPanes ? 1 : 0;
  }, [activePane, personalView, keepPanes, activePaneIdx, personalPaneIdx, panesReady]);
  const scopePickUI = useCallback(
    (i: number) => {
      'worklet';
      if (!panesReady.value) return;
      const cur = activePaneIdx.value;
      const tgt = i === 1 ? SCHOOL_PANE_IDX : personalPaneIdx.value;
      if (tgt === cur) return;
      paneOpacity[tgt].value = 1;
      paneOpacity[cur].value = withTiming(0, { duration: 180, easing: SOFT, reduceMotion: ReduceMotion.Never });
    },
    [panesReady, activePaneIdx, personalPaneIdx, paneOpacity],
  );
  const keptPanes: AgendaPane[] = !panesWarm || ownerMode ? [] : canSwitchScope ? ['school', 'week', 'myday'] : ['week', 'myday'];
  const schoolAvailability = useSchoolAvailability(showSchoolDay || focusId || keepPanes ? schoolMonday : null);
  // La settimana di un collega tiene il suo istruttore anche mentre esce in dissolvenza (focusId è già tornato nullo).
  const [paneFocusId, setPaneFocusId] = useState<string | null>(focusId);
  if (focusId && focusId !== paneFocusId) setPaneFocusId(focusId);
  const shownFocusId = focusId ?? paneFocusId;
  const focusPaneAppts = useMemo(
    () => (shownFocusId ? allAppts.filter((a) => lessonInvolvesInstructor(a, shownFocusId)) : NO_APPTS),
    [allAppts, shownFocusId],
  );
  const focusPaneBlocks = useMemo(
    () => (shownFocusId ? allBlocks.filter((b) => b.instructorId === shownFocusId) : NO_BLOCKS),
    [allBlocks, shownFocusId],
  );
  const focusPaneAvailability = useMemo(
    () => (shownFocusId ? schoolAvailability[shownFocusId] ?? NO_AVAIL : NO_AVAIL),
    [shownFocusId, schoolAvailability],
  );
  // La colonna sola del Giorno: l'istruttore stesso.
  const myDayInstructors = useMemo(() => {
    const id = effectiveInstructorId ?? instructorId;
    if (!id) return [];
    const me = scopeDirectory[id];
    return [{ id, name: me?.name ?? 'Tu', userId: me?.userId ?? null, isMe: true }];
  }, [effectiveInstructorId, instructorId, scopeDirectory]);
  const myDayAvailability = useMemo(
    () => (myDayInstructors[0] ? { [myDayInstructors[0].id]: weekAvailability } : {}),
    [myDayInstructors, weekAvailability],
  );
  // Cambio di giorno dentro la stessa vista: la griglia si abbassa appena e torna piena (240 ms, niente salti),
  // mentre i blocchi cambiano sotto.
  const scopeFadeSV = useSharedValue(1);
  const scopeFadeStyle = useAnimatedStyle(() => ({ opacity: scopeFadeSV.value }));
  const fadeGrid = useCallback(() => {
    scopeFadeSV.value = 0.35;
    scopeFadeSV.value = withTiming(1, { duration: 240, easing: SOFT, reduceMotion: ReduceMotion.Never });
  }, [scopeFadeSV]);
  /**
   * Cambio di vista («La mia» ↔ «Tutti», Giorno ↔ Settimana, settimana di un collega): dissolvenza INCROCIATA vera
   * (Tiziano 15/12/2026: mai un fotogramma vuoto). La vista vecchia resta piena sotto (`leavingPane`); la nuova sta
   * sopra ed entra da 0 a 1 (`AgendaViewSlot`); a fine corsa la vecchia si nasconde (o si smonta se non resta
   * montata). Solo opacità. I dati dell'ambito nuovo ci sono già (precaricati), quindi nessun salto dopo.
   */
  const applyScope = useCallback((scope: AgendaScope) => {
    setFocusInstructorId(scope.kind === 'instructor' ? scope.instructorId : null);
    setCalendarScope(scope.kind === 'personal' ? 'personal' : 'all');
  }, []);
  // Tocco sul nome di una colonna: la settimana di quell'istruttore (la propria = «La mia»).
  const openInstructorWeek = useCallback((id: string) => {
    applyScope(canSwitchScope && id === instructorId ? { kind: 'personal' } : { kind: 'instructor', instructorId: id });
  }, [applyScope, canSwitchScope, instructorId]);
  const selectSchoolDay = useCallback((d: Date) => {
    fadeGrid();
    setSelectedDate(d);
  }, [fadeGrid]);

  const handleDeleteBlock = useCallback(async (blockId: string) => {
    try {
      await regloApi.deleteInstructorBlock(blockId);
      setToast({ text: 'Blocco rimosso.', tone: 'success' });
      await loadData();
    } catch (err) {
      setToast({
        text: err instanceof Error ? err.message : 'Errore nella rimozione',
        tone: 'danger',
      });
    }
  }, [loadData]);

  // Open the native exam-management page sheet (seed-and-callback).
  const openExamManage = useCallback(
    (g: {
      startsAt: string;
      endsAt: string | null;
      instructorId: string | null;
      instructorName: string | null;
      coInstructors?: Array<{ id: string; name: string }> | null;
      notes: string | null;
      appointments: AutoscuolaAppointmentWithRelations[];
    }) => {
      examManageStore.set({
        ...g,
        coInstructors: g.coInstructors ?? null,
        onChanged: () => { loadData(); },
      });
      router.push('/(tabs)/home/exam-manage');
    },
    [loadData, router],
  );

  // Manage an existing group lesson: open the dedicated "Gestisci guida di
  // gruppo" page sheet (roster, instructor/vehicle, sposta, annulla). Loads the
  // instructor + vehicle lists for the in-modal pickers, then seeds the store.
  const openGroupLessonManage = useCallback(
    (groupLessonId: string) => {
      const vehiclesEnabled = settings?.vehiclesEnabled !== false;
      // Open the sheet IMMEDIATELY. Previously this awaited getInstructors +
      // getVehicles BEFORE pushing, so the group-lesson sheet lagged noticeably
      // vs the normal "Gestisci guida" (which opens from local data). Seed with
      // empty picker lists and push now; the lists fill in a beat later from a
      // background fetch (the screen reads them reactively from the store).
      // Piano 022 K: la richiesta parte adesso (una sola, condivisa col foglio) e la forma del foglio viene dai
      // posti che l'Agenda ha già: skeleton = foglio vero, niente cambi d'altezza all'arrivo dei dati.
      void fetchGroupLesson(groupLessonId, true).catch(() => null);
      const seats = appointments.filter(
        (a) => a.groupLessonId === groupLessonId && normalizeStatus(a.status) !== 'cancelled',
      );
      const first = seats[0];
      const hint = first
        ? {
            startsAt: first.startsAt,
            endsAt: first.endsAt ?? null,
            moto: first.groupLessonKind === 'moto',
            toMark:
              Date.now() >= new Date(first.startsAt).getTime()
                ? seats.filter((a) => !['completed', 'checked_in', 'no_show'].includes(normalizeStatus(a.status))).length
                : 0,
          }
        : null;
      groupLessonManageStore.set({
        groupLessonId,
        instructors: [],
        vehicles: [],
        vehiclesEnabled,
        onChanged: () => { loadData(); },
        hint,
      });
      router.push('/(tabs)/home/manage-group-lesson');
      void (async () => {
        const [instructorsRes, vehiclesRes] = await Promise.all([
          regloApi.getInstructors().catch(() => [] as AutoscuolaInstructor[]),
          vehiclesEnabled
            ? regloApi.getVehicles().catch(() => [] as AutoscuolaVehicle[])
            : Promise.resolve([] as AutoscuolaVehicle[]),
        ]);
        const cur = groupLessonManageStore.get();
        if (cur?.groupLessonId !== groupLessonId) return; // sheet closed/changed
        groupLessonManageStore.set({
          ...cur,
          instructors: (instructorsRes ?? []).filter((i) => i.status !== 'inactive'),
          vehicles: (vehiclesRes ?? []).filter((v) => v.status === 'active'),
        });
      })();
    },
    [appointments, loadData, router, settings?.vehiclesEnabled],
  );

  // Dalla griglia arriva solo l'id del gruppo.
  const openGroupLessonFromGrid = useCallback((groupLessonId: string) => openGroupLessonManage(groupLessonId), [openGroupLessonManage]);

  const openCreateGroupLesson = useCallback(() => {
    groupLessonSheetStore.set({
      initialDate: selectedDate.toISOString(),
      onApplied: async () => { await loadData(); },
      onDone: (message) => { setToast({ text: message, tone: 'success' }); },
    });
    router.push('/(tabs)/home/create-group-lesson');
  }, [selectedDate, loadData, router]);






  // Out-of-availability banner count: a group lesson's participants are ONE guida.
  // Veicolo esclusivo dell'istruttore: nome e colore nella card «Guida» del «+».
  const myVehicle = useMemo(() => {
    const v = instructorId ? vehicles.find((x) => x.assignedInstructorId === instructorId) : undefined;
    return v ? { name: v.name, color: v.color ?? null } : null;
  }, [vehicles, instructorId]);

  const outOfAvailCount = useMemo(
    () => groupOutOfAvailability(outOfAvailAppointments).length,
    [outOfAvailAppointments],
  );
  // `appointments` now holds the whole fetch window; the day grid renders only
  // the selected day. Filtering here (instead of refetching per day) is what
  // makes day-to-day navigation instant with no skeleton.

  // Raw (non-grouped) list — used for counts, stats, etc.

  // Timeline items: exams grouped by time; other appointments as-is



  // Helper: extract YYYY-MM-DD from ISO string without timezone issues

  // Collect all sick leave dates (using local date, timezone-safe)





  // Per-hour availability coverage: { topFraction, bottomFraction } where 0=start of hour, 1=end

  // NOW line position — fractional hour offset for today only

  const timelineStatusConfig = (status: string, type?: string | null, opts?: { mandatoryLesson?: boolean }) => {
    const s = normalizeStatus(status);
    // Exam: distinctive purple/indigo theme, overrides normal status visuals
    if (isAnyExam(type) && s !== 'cancelled' && s !== 'no_show') {
      return { border: '#7C3AED', badgeBg: '#F1F1F1', badgeText: '#6D28D9', label: examLabelForType(type, 'cell') ?? 'Esame', isExam: true as const };
    }
    // Group lesson: teal theme (mirrors the agenda card accent).
    if (type === 'group_lesson' && s !== 'cancelled' && s !== 'no_show') {
      return { border: '#10B981', badgeBg: '#D1FAE5', badgeText: '#047857', label: 'GRUPPO', isExam: false as const };
    }
    if (s === 'pending_review')
      return { border: '#F97316', badgeBg: '#FFF7ED', badgeText: '#EA580C', label: 'Da confermare', isExam: false as const };
    if (s === 'checked_in')
      return { border: '#111111', badgeBg: '#F0F0F0', badgeText: '#111111', label: 'In corso', isExam: false as const };
    if (s === 'completed')
      return { border: '#22C55E', badgeBg: '#F0FDF4', badgeText: '#16A34A', label: 'Completata', isExam: false as const };
    if (s === 'no_show' || s === 'cancelled')
      return { border: '#929292', badgeBg: '#F2F2F2', badgeText: '#6A6A6A', label: s === 'no_show' ? 'Assente' : 'Annullata', isExam: false as const };
    // Scheduled/confirmed: «Obbligatoria» se il server la mette dentro le ore
    // dell'obbligo del percorso in corso (REG-838, flag `mandatoryLesson`):
    // stessa regola a minuti del contatore, niente soglie locali.
    if (opts?.mandatoryLesson === true) {
      return { border: '#14B8A6', badgeBg: '#F0FDFA', badgeText: '#0F766E', label: 'Obbligatoria', isExam: false as const };
    }
    return { border: '#FACC15', badgeBg: '#FEF9C3', badgeText: '#CA8A04', label: 'Programmata', isExam: false as const };
  };

  const resolveInitialLessonTypes = (lesson: AutoscuolaAppointmentWithRelations): string[] => {
    if (lesson.types && lesson.types.length > 0) {
      return lesson.types.map((t) => normalizeLessonType(t)).filter(Boolean);
    }
    const single = resolveInitialLessonType(lesson.type);
    return single ? [single] : [];
  };

  const openExamFromAgendaRef = useRef<((appts: AutoscuolaAppointmentWithRelations[]) => void) | null>(null);
  const openLessonDrawer = (lesson: AutoscuolaAppointmentWithRelations) => {
    // Group-lesson seats are not managed via the normal "Gestisci guida" modal —
    // they open the dedicated "Gestisci guida di gruppo" page sheet instead.
    if (lesson.type === 'group_lesson' && lesson.groupLessonId) {
      openGroupLessonManage(lesson.groupLessonId);
      return;
    }
    // REG-1005: l'esame di teoria non è mai una guida (niente presenza,
    // pagamento, Road): si apre sempre il foglio dell'esame, con tutte le sue righe.
    if (isTheoryExam(lesson.type)) {
      const slot = examSlotKey(lesson);
      const rows = appointments.filter((a) => examSlotKey(a) === slot && normalizeStatus(a.status) !== 'cancelled');
      openExamFromAgendaRef.current?.(rows.length ? rows : [lesson]);
      return;
    }
    setSheetLesson(lesson);
    // Percorso Road chiesto subito: il foglio si apre con la card già al suo
    // posto invece di vederla comparire dopo (REG-639 fluidità).
    prefetchRoadForAppointment(queryClient, lesson, roadEnabled);
    // v2 (13/12/2026): il blocco apre il foglio «Guida» unico (lo stesso della
    // scheda allievo, REG-828/830: tutto in attesa, un solo «Salva») con le
    // parti dell'Agenda. `manageLessonStore` resta per il foglio «Veicoli»
    // delle moto, che ne legge i comandi.
    const snap = buildManageSnapshot(lesson);
    manageLessonStore.set(snap);
    lessonDetailsStore.set(buildGuideData(lesson, snap));
    router.push('/(tabs)/home/manage-lesson-details');
  };


  // Lazily load the instructors list when the user first opens the picker.

  // Preload the instructor list when the drawer opens, so the "Veicolo" picker
  // can label vehicles with the instructor they're assigned to.
  useEffect(() => {
    if (!sheetLesson || settings?.vehiclesEnabled === false) return;
    if (instructorList.length > 0 || instructorListLoading) return;
    setInstructorListLoading(true);
    regloApi.getInstructors()
      .then((l) => setInstructorList(l ?? []))
      .catch(() => { /* keep best-effort agenda-derived names */ })
      .finally(() => setInstructorListLoading(false));
  }, [sheetLesson, settings?.vehiclesEnabled, instructorList.length, instructorListLoading]);

  const isPending = pendingAction !== null;






  // Group by day for section headers


  // ── Calendar day-pills logic (mirroring AllievoHomeScreen) ──
  const ITALIAN_WEEKDAYS = ['DOM', 'LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB'] as const;
  const bookedDatesSet = useMemo(() => {
    const set = new Set<string>();
    for (const appt of featuredAppointments) {
      const status = (appt.status ?? '').trim().toLowerCase();
      if (status === 'cancelled') continue;
      const d = new Date(appt.startsAt);
      set.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
    }
    return set;
  }, [featuredAppointments]);

  // Booked days in YYYY-MM-DD for the new scrollable calendar (select-date sheet).


  // Legacy tap+drag grid is disabled (quick-book is now a native formSheet).
  // Kept renderable-but-off via a non-literal flag so TS still type-checks the
  // block; remove the block entirely in a later cleanup.

  // Overall bookable window for the selected day (earliest..latest availability,
  // or a sensible default when none is set).



  const NAV_WEEKS = 52; // navigation: 1 year ahead
  const calendarDays = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = addDays(today, -7);
    const totalDays = 7 + NAV_WEEKS * 7;
    const days: { date: Date; dayNum: number; weekday: string }[] = [];
    for (let i = 0; i < totalDays; i++) {
      const d = addDays(start, i);
      days.push({
        date: d,
        dayNum: d.getDate(),
        weekday: ITALIAN_WEEKDAYS[d.getDay()],
      });
    }
    return days;
  }, []);


  const dayScrollMountedRef = useRef(false);

  const scrollToDay = useCallback(
    (animated: boolean) => {
      const DAY_PILL_WIDTH = 58;
      const DAY_PILL_GAP = 8;
      const selectedNorm = new Date(selectedDate);
      selectedNorm.setHours(0, 0, 0, 0);
      const idx = calendarDays.findIndex(
        (d) => d.date.getTime() === selectedNorm.getTime(),
      );
      if (idx >= 0 && dayScrollRef.current) {
        const offset =
          idx * (DAY_PILL_WIDTH + DAY_PILL_GAP) -
          (screenWidth - spacing.lg * 2) / 2 +
          DAY_PILL_WIDTH / 2;
        dayScrollRef.current.scrollTo({ x: Math.max(0, offset), animated });
      }
    },
    [calendarDays, screenWidth, selectedDate],
  );


  useEffect(() => {
    if (dayScrollMountedRef.current) {
      scrollToDay(true);
    }
  }, [scrollToDay]);


  // Recenter the fetch window only when the selected day nears an edge. Staying
  // inside the loaded window is a no-op → no refetch, no skeleton (pure client
  // filter). The span (-7 / +booking-horizon) prefetches neighbours for the day
  // grid and week swipes AND covers everything bookable; SWR keeps the visible
  // day painted during a recenter.
  useEffect(() => {
    // Forward reach = the school's booking horizon (availabilityWeeks) + buffer,
    // so everything bookable is loaded and a just-booked lesson never vanishes;
    // navigating further still recenters the window and refetches on demand.
    const forwardDays = Math.max(35, (Number(settings?.availabilityWeeks) || 4) * 7 + 7);
    setLoadRange((prev) => {
      const sel = new Date(selectedDate);
      sel.setHours(0, 0, 0, 0);
      const selMs = sel.getTime();
      const prevFrom = new Date(prev.from).getTime();
      const prevTo = new Date(prev.to).getTime();
      const MARGIN = 86400000; // 1 day
      const desiredTo = selMs + forwardDays * MARGIN;
      // No-op only if the selected day sits comfortably inside the window AND the
      // window still reaches the booking horizon (it may not once settings load).
      if (selMs >= prevFrom + MARGIN && selMs <= prevTo - MARGIN && prevTo >= desiredTo - MARGIN) return prev;
      const from = new Date(selectedDate);
      from.setDate(from.getDate() - 7);
      from.setHours(0, 0, 0, 0);
      const to = new Date(selectedDate);
      to.setDate(to.getDate() + forwardDays);
      to.setHours(23, 59, 59, 999);
      const next = { from: from.toISOString(), to: to.toISOString() };
      if (next.from === prev.from && next.to === prev.to) return prev;
      return next;
    });
  }, [selectedDate, settings?.availabilityWeeks]);

  useEffect(() => {
    {
      // Griglia (unica vista): settimana intera Lun–Sab.
      const day = selectedDate.getDay();
      const mondayOffset = day === 0 ? -6 : 1 - day;
      const from = new Date(selectedDate);
      from.setDate(from.getDate() + mondayOffset);
      from.setHours(0, 0, 0, 0);
      const to = new Date(from);
      to.setDate(to.getDate() + 5); // Saturday
      to.setHours(23, 59, 59, 999);
    }

    // Load availability for a 3-week window (prev/current/next) in weekly mode,
    // keyed by date, so the horizontal week-pager always has the neighbouring
    // weeks ready and swiping never flashes empty availability.
    if (instructorId) {
      const day = selectedDate.getDay();
      const mondayOffset = day === 0 ? -6 : 1 - day;
      const start = new Date(selectedDate);
      start.setDate(start.getDate() + mondayOffset - 7); // one week before current
      start.setHours(0, 0, 0, 0);

      Promise.all(
        Array.from({ length: 21 }, (_, i) => {
          const d = new Date(start);
          d.setDate(d.getDate() + i);
          const key = toDateOnlyString(d);
          return regloApi.getAvailabilitySlots({
            ownerType: 'instructor',
            ownerId: instructorId,
            date: key,
          }).then((slots) => {
            const precise: Array<{ startMinutes: number; endMinutes: number }> = [];
            if (slots) {
              for (const slot of slots) {
                const s = new Date(slot.startsAt);
                const e = new Date(slot.endsAt);
                precise.push({ startMinutes: s.getHours() * 60 + s.getMinutes(), endMinutes: e.getHours() * 60 + e.getMinutes() });
              }
            }
            return { key, slots: precise };
          });
        }),
      ).then((results) => {
        const map: Record<string, Array<{ startMinutes: number; endMinutes: number }>> = {};
        for (const r of results) map[r.key] = r.slots;
        // MERGE (don't replace): swiping to an adjacent week must never blank out
        // days that already have availability — we only add/refresh keys. Replacing
        // made days flash "Riposo" during the ~0.5s reload. Keep prior data on error.
        setWeekAvailability((prev) => ({ ...prev, ...map }));
      }).catch(() => { /* keep previously loaded availability — never flash empty */ });
    }
    // REG-639: dipende dalla SETTIMANA, non dal giorno — nella vista Giorno si
    // cambia giorno a ogni tocco e le 21 chiamate partirebbero ogni volta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedWeekKey, instructorId]);

  // Re-fetch data when screen regains focus (e.g. after changing availability).
  // Gated: returning from a sheet/tab fires 'focus' constantly; without a gate
  // every re-entry re-ran 4 fetch families. Skip the network refresh when the
  // last one was < 30s ago. loadData uses force:false so it reuses the fresh TanStack cache.
  const navigation = useNavigation();
  const lastFocusRefreshRef = useRef(0);
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      const nowMs = Date.now();
      if (nowMs - lastFocusRefreshRef.current < 30_000) return;
      lastFocusRefreshRef.current = nowMs;
      loadData({ force: false });
        loadOutOfAvailability();
      loadHolidays();
    });
    return unsubscribe;
  }, [navigation, loadData, loadOutOfAvailability]);

  const refreshAndSyncDrawer = useCallback(
    async (lessonId: string) => {
      const refreshed = await loadData();
      const refreshedLesson = refreshed.find((item) => item.id === lessonId) ?? null;
      if (!refreshedLesson) {
        setSheetLesson(null);
        return;
      }
      setSheetLesson(refreshedLesson);
    },
    [loadData],
  );

  const executeStatusAction = useCallback(
    async (
      lesson: AutoscuolaAppointmentWithRelations,
      action: InstructorActionStatus,
      options?: { lessonTypes?: string[]; correction?: boolean },
    ): Promise<boolean> => {
      setToast(null);
      const availability = getActionAvailability(lesson, new Date(), settings?.autoCheckinEnabled);
      // In correzione (guida passata) la finestra "live" è chiusa: si salta il
      // gate temporale e si lascia correggere l'esito. Il backend applica
      // comunque la sua guardia (istruttore, "troppo presto").
      if (!availability.enabled && !options?.correction) {
        if (availability.reason) {
          setToast({ text: availability.reason, tone: 'info' });
        }
        return false;
      }

      const types = (options?.lessonTypes ?? []).map(normalizeLessonType).filter(Boolean);
      if (action === 'checked_in' && !types.length && !normalizeLessonType(lesson.type)) {
        setToast({
          text: 'Seleziona prima il tipo guida dal dettaglio.',
          tone: 'info',
        });
        return false;
      }

      // No optimistic update: wait for the BE, then refresh from it. The spinner
      // (pendingAction) stays up on the still-open sheet the whole time; the
      // sheet closes only when this resolves `true` (REG-798).
      const lessonId = lesson.id;
      setPendingAction(action);
      setError(null);

      try {
        await regloApi.updateAppointmentStatus(lessonId, {
          status: action,
          lessonType: types[0] || undefined,
          lessonTypes: types.length ? types : undefined,
        });
        // Refresh from the BE before closing so the list/card show the true state.
        const refreshedAt = Date.now();
        await loadData();
        // Le altre finestre in cache (es. «Oggi» del titolare) si ricaricano in
        // background: tornandoci non mostrano la guida ancora da segnare. Quella
        // appena ricaricata da loadData resta fuori (niente doppia chiamata).
        void queryClient.invalidateQueries({
          queryKey: ['agenda-bootstrap'],
          predicate: (q) => q.state.dataUpdatedAt < refreshedAt,
        });
        // REG-638: «Presente» = la guida parte → proponi subito Reglo Road
        // (anche se l'invito era stato chiuso prima della guida). Dopo la
        // chiusura del foglio: iOS non presenta nulla mentre ne chiude un altro.
        if (action === 'checked_in') setTimeout(() => requestRoadCheck({ force: true }), 350);
        setToast({
          text: options?.correction
            ? `Esito corretto: ${action === 'checked_in' ? 'Presente' : 'Assente'}`
            : 'Stato aggiornato',
          tone: 'success',
        });
        return true;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Errore aggiornando stato';
        setError(message);
        setToast({ text: message, tone: 'danger' });
        return false;
      } finally {
        setPendingAction(null);
      }
    },
    [loadData, queryClient, settings?.autoCheckinEnabled],
  );

  // Saves tipo guida / valutazione / note from the details sub-sheet. Instructor
  // and location are NOT handled here — they auto-save on selection.
  const saveLessonDetails = async (
    lesson: AutoscuolaAppointmentWithRelations,
    input: ManageLessonDetailsPayload,
  ): Promise<boolean> => {
    if (!isDetailsEditable(lesson, now)) {
      setToast({ text: 'Guida non modificabile.', tone: 'danger' });
      return false;
    }

    const payload: {
      lessonType?: string;
      lessonTypes?: string[];
      notes?: string | null;
      evaluations?: Array<{ itemId: string; score: number | null; notApplicable?: boolean }>;
    } = {};
    const initialTypes = resolveInitialLessonTypes(lesson);
    const typesChanged = JSON.stringify([...input.lessonTypes].sort()) !== JSON.stringify([...initialTypes].sort());
    if (input.lessonTypes.length && typesChanged) {
      payload.lessonTypes = input.lessonTypes;
      payload.lessonType = input.lessonTypes[0];
    }

    const currentNotes = normalizeNotes(input.notes);
    const initialNotes = normalizeNotes(lesson.notes);
    if (currentNotes !== initialNotes) {
      payload.notes = currentNotes || null;
    }

    // Pagellino: il foglio lo manda solo se è cambiato. Attenzione all'array
    // VUOTO: è il modo di dire "ho tolto tutte le voci", quindi si inoltra.
    if (input.evaluations !== undefined) {
      payload.evaluations = input.evaluations;
    }

    if (!Object.keys(payload).length) {
      setToast({ text: 'Nessuna modifica da salvare.', tone: 'info' });
      return false;
    }

    // No optimistic update: wait for the BE, refresh from it, then report success
    // so the caller can close. The caller keeps its spinner while this awaits.
    const lessonId = lesson.id;
    setToast(null);
    setError(null);

    try {
      await regloApi.updateAppointmentDetails(lessonId, payload);
      // refreshAndSyncDrawer (not just loadData) so the open sheet's store
      // snapshot picks up the saved tipo/voto/note — otherwise reopening the
      // details sub-sheet right after saving shows stale values.
      await refreshAndSyncDrawer(lessonId);
      setToast({ text: 'Dettagli guida salvati.', tone: 'success' });
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Errore aggiornando dettagli';
      setError(message);
      setToast({ text: message, tone: 'danger' });
      return false;
    }
  };

  // Instructor reassignment — checks availability, then auto-saves. No optimistic
  // update: the row reflects the change only after the BE confirms (and we refresh
  // the drawer from it). Uses Alert (not toast) for the failure path since toasts
  // render under the modal route and would be invisible while the sheet stays open.
  const changeLessonInstructor = async (
    lesson: AutoscuolaAppointmentWithRelations,
    instructor: { id: string; name: string },
  ) => {
    const lessonId = lesson.id;
    if (!instructor?.id || instructor.id === lesson.instructorId) return;
    // Annullate: mai. Concluse (completata/assente): solo il titolare, entro
    // 30 giorni dalla guida, per correggere un sostituto (stessa regola del
    // backend, che la ripete). I dettagli (tipo/voto/note) restano editabili.
    const instrStatus = normalizeStatus(lesson.status);
    if (instrStatus === 'cancelled') {
      Alert.alert('Guida non modificabile', "Non puoi cambiare l'istruttore di una guida annullata.");
      return;
    }
    if (instrStatus === 'completed' || instrStatus === 'no_show') {
      const isTitolare = autoscuolaRole === 'OWNER' || autoscuolaRole === 'INSTRUCTOR_OWNER';
      const withinWindow =
        Date.now() - new Date(lesson.startsAt).getTime() <= CONCLUDED_INSTRUCTOR_CHANGE_DAYS * 86_400_000;
      if (!isTitolare || isAnyExam(lesson.type)) {
        Alert.alert('Guida non modificabile', "Solo il titolare può cambiare l'istruttore di una guida conclusa.");
        return;
      }
      if (!withinWindow) {
        Alert.alert(
          'Guida non modificabile',
          `L'istruttore di una guida conclusa si può cambiare solo entro ${CONCLUDED_INSTRUCTOR_CHANGE_DAYS} giorni dalla guida.`,
        );
        return;
      }
    }

    try {
      await regloApi.updateAppointmentDetails(lessonId, { instructorId: instructor.id });
      await refreshAndSyncDrawer(lessonId);
      setToast({ text: 'Istruttore aggiornato.', tone: 'success' });
    } catch (err: unknown) {
      Alert.alert('Istruttore non aggiornato', err instanceof Error ? err.message : 'Errore aggiornando istruttore.');
    }
  };


  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    loadOutOfAvailability();
    setRefreshing(false);
  }, [loadData, loadOutOfAvailability]);

  // Permanent delete ("Elimina definitivamente") — same action as the web. Soft
  // delete on the BE (status→cancelled, refunds credit, notifies the student),
  // available regardless of the lesson time/status. Confirmed before running.
  /**
   * REG-587 — annullamento di una guida futura oltre il limite di preavviso.
   * Prima di toccare qualunque cosa chiede DI CHI è l'imprevisto: se è
   * dell'autoscuola l'allievo non paga penali e la guida non finisce nella coda
   * "Cancellazioni tardive" del titolare. Passa dall'endpoint `annul`, lo
   * stesso del web, non dal permanent-delete (che non rilascia gli slot).
   */
  const annulWithFault = useCallback(
    async (lesson: AutoscuolaAppointmentWithRelations, fault: CancelFault) => {
      const lessonId = lesson.id;
      setPendingAction('save_details');
      setToast(null);
      try {
        // `request` scarta l'envelope e LANCIA su success:false → basta await.
        await regloApi.annulAppointment(lessonId, fault);
        await loadData();
        setSheetLesson((prev) => (prev && prev.id === lessonId ? null : prev));
        setToast({
          text:
            fault === 'school'
              ? 'Guida annullata. Nessuna penale per l’allievo.'
              : 'Guida annullata. La valuta il titolare in Cancellazioni tardive.',
          tone: 'success',
        });
      } catch (err) {
        // Come per il delete: la cancellazione spesso passa lato server anche
        // quando la chiamata scade (notifiche lente) — controlla la verità del BE.
        const refreshed = await loadData();
        const stillActive = refreshed.some((a) => a.id === lessonId);
        if (stillActive) {
          setToast({
            text: err instanceof Error ? err.message : 'Errore durante l’annullamento.',
            tone: 'danger',
          });
        } else {
          setSheetLesson((prev) => (prev && prev.id === lessonId ? null : prev));
          setToast({ text: 'Guida annullata.', tone: 'success' });
        }
      } finally {
        setPendingAction(null);
      }
    },
    [loadData],
  );

  /** La domanda ha senso solo se c'è davvero una penale in ballo: guida futura, non esame/gruppo, oltre il cutoff. */
  const needsFaultQuestion = useCallback(
    (lesson: AutoscuolaAppointmentWithRelations) => {
      const type = (lesson.type ?? '').trim().toLowerCase();
      if (isAnyExam(type) || type === 'group_lesson' || lesson.groupLessonId) return false;
      const status = (lesson.status ?? '').trim().toLowerCase();
      if (status !== 'scheduled' && status !== 'confirmed') return false;
      if (new Date(lesson.startsAt).getTime() <= Date.now()) return false;
      if (!lesson.penaltyCutoffAt) return false;
      return Date.now() > new Date(lesson.penaltyCutoffAt).getTime();
    },
    [],
  );

  const askCancelFault = useCallback(
    (lesson: AutoscuolaAppointmentWithRelations) => {
      const startsAt = new Date(lesson.startsAt);
      const mins = Math.max(0, Math.round((startsAt.getTime() - Date.now()) / 60000));
      const h = Math.floor(mins / 60);
      const countdownLabel = h > 0 ? (mins % 60 ? `${h}h ${mins % 60}min` : `${h}h`) : `${mins} min`;
      cancelFaultStore.set({
        studentName:
          `${lesson.student?.firstName ?? ''} ${lesson.student?.lastName ?? ''}`.trim() || 'L’allievo',
        whenLabel: `${formatDay(lesson.startsAt)} · ${formatTime(lesson.startsAt)}`,
        countdownLabel,
        countdownMinutes: mins,
        coverage: lesson.creditApplied ? 'credit' : lesson.paymentRequired ? 'money' : 'none',
        onPick: (fault) => {
          void annulWithFault(lesson, fault);
        },
      });
      router.push('/(tabs)/home/cancel-fault');
    },
    [annulWithFault, router],
  );

  const handlePermanentDelete = useCallback(
    (lesson: AutoscuolaAppointmentWithRelations) => {
      Alert.alert(
        'Elimina definitivamente',
        'Sei sicuro di voler eliminare definitivamente questa guida? All’allievo verrà restituito il credito.',
        [
          { text: 'Annulla', style: 'cancel' },
          {
            text: 'Elimina',
            style: 'destructive',
            onPress: async () => {
              const lessonId = lesson.id;
              // No optimistic removal: wait for the BE, refresh from it, then close.
              setPendingAction('save_details');
              setToast(null);
              try {
                const res = await regloApi.permanentlyCancelAppointment(lessonId);
                if (!res?.success) {
                  throw new Error(res?.message || 'Impossibile eliminare la guida.');
                }
                await loadData();
                setSheetLesson((prev) => (prev && prev.id === lessonId ? null : prev));
                setToast({ text: 'Guida eliminata definitivamente.', tone: 'success' });
              } catch (err) {
                // The cancel often commits server-side even when the client call
                // times out (slow student notifications on the BE) — so don't cry
                // wolf. Refresh and check the BE truth: if the guide is no longer
                // active, the delete actually succeeded.
                const refreshed = await loadData();
                const stillActive = refreshed.some((a) => a.id === lessonId);
                if (stillActive) {
                  setToast({
                    text: err instanceof Error ? err.message : 'Errore durante l’eliminazione.',
                    tone: 'danger',
                  });
                } else {
                  setSheetLesson((prev) => (prev && prev.id === lessonId ? null : prev));
                  setToast({ text: 'Guida eliminata definitivamente.', tone: 'success' });
                }
              } finally {
                setPendingAction(null);
              }
            },
          },
        ],
      );
    },
    [loadData],
  );

  // Instructor names by id — best-effort from the loaded agenda (always present)
  // plus the lazily-loaded picker list. Used to label vehicles by their assigned
  // instructor in the "Veicolo" picker.
  const instructorNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of appointments) {
      if (a.instructor?.id && a.instructor.name) m.set(a.instructor.id, a.instructor.name);
    }
    for (const i of instructorList) {
      if (i?.id && i.name) m.set(i.id, i.name);
    }
    return m;
  }, [appointments, instructorList]);

  // Elegant subtitle for a vehicle: "Patente B · Mario Rossi" (license category +
  // assigned instructor, where applicable).
  const vehicleOptions = useMemo<ManageLessonVehicle[]>(() => {
    return vehicles.map((v) => {
      const parts: string[] = [];
      if (v.licenseCategory) parts.push(`Patente ${String(v.licenseCategory).toUpperCase()}`);
      const instName = v.assignedInstructorId ? instructorNameById.get(v.assignedInstructorId) : null;
      if (instName) parts.push(instName);
      return {
        id: v.id,
        name: v.name,
        subtitle: parts.join(' · ') || null,
        licenseCategory: v.licenseCategory ?? null,
        transmission: v.transmission ?? null,
        assignedInstructorId: v.assignedInstructorId ?? null,
        poolInstructorIds: v.poolInstructorIds ?? null,
      };
    });
  }, [vehicles, instructorNameById]);

  // ── "Gestisci guida" route (manage-lesson) bridge ──────────────────────────
  // Builds the snapshot the manage-lesson modal route renders from. The route
  // owns local drafts (notes/types/rating/instructor); we keep all API logic.
  const buildManageSnapshot = (
    lesson: AutoscuolaAppointmentWithRelations,
  ): ManageLessonData => {
    const status = normalizeStatus(lesson.status);
    const config = timelineStatusConfig(lesson.status, lesson.type, {
      mandatoryLesson: lesson.mandatoryLesson,
    });
    const toneMap: Record<string, 'live' | 'confirmed' | 'scheduled' | 'pending_review'> = {
      '#111111': 'live',
      '#22C55E': 'confirmed',
      '#F97316': 'pending_review',
      '#929292': 'pending_review',
      '#A78BFA': 'pending_review',
    };
    const stateMeta = { label: config.label, tone: toneMap[config.border] ?? 'scheduled' };

    const actionAvail = getActionAvailability(lesson, now, settings?.autoCheckinEnabled);
    const startsFuture = new Date(lesson.startsAt).getTime() > Date.now();

    // Correzione esito su guida passata: la finestra "live" è chiusa ma la guida
    // è ancora correggibile (non annullata/proposta e non "troppo presto"), così
    // l'istruttore può sistemare l'esito senza limite di tempo (es. annullare
    // un'assenza messa per sbaglio).
    const isTooEarly =
      new Date(lesson.startsAt).getTime() - 10 * 60 * 1000 > now.getTime();
    const correctable =
      status !== 'cancelled' && status !== 'proposal' && !isTooEarly;
    const liveEnabled = Boolean(actionAvail.enabled);
    // REG-794/795: il titolare puro agisce come sul web (audit dei permessi).
    const correctionMode = correctable && !liveEnabled;
    const menuOptions: ManageLessonData['menuOptions'] = [];
    if (['scheduled', 'confirmed', 'proposal'].includes(status) && startsFuture) {
      menuOptions.push({ key: 'sposta', label: 'Sposta' });
    }
    if ((status === 'scheduled' || status === 'confirmed') && startsFuture && !isAnyExam(lesson.type)) {
      menuOptions.push({ key: 'scambia', label: 'Scambia' });
    }
    // "Elimina" (permanent delete) is always available — future, past or live.
    menuOptions.push({ key: 'cancella', label: 'Elimina', danger: true });

    return {
      lesson,
      stateMeta,
      stateLabel: getLessonStateLabel(lesson, now),
      durationText: durationLabel(lesson),
      durationMin: (() => {
        const st = new Date(lesson.startsAt).getTime();
        const en = lesson.endsAt ? new Date(lesson.endsAt).getTime() : st + 30 * 60000;
        return Math.max(1, Math.round((en - st) / 60000));
      })(),
      vehiclesEnabled: settings?.vehiclesEnabled !== false,
      // Resolve from the relation, falling back to the vehicles list by id.
      // Append the auto al seguito (follow car) when present.
      vehicleText:
        [
          lesson.vehicle?.name ?? vehicles.find((v) => v.id === lesson.vehicleId)?.name,
          ...(lesson.extraMotoVehicles ?? []).map((v) => v.name),
          lesson.followVehicle?.name,
        ]
          .filter(Boolean)
          .join(' + ') || 'Da assegnare',
      vehicles: vehicleOptions,
      studentLicense: (() => {
        const st = students.find((s) => s.id === lesson.studentId);
        return st ? { licenseCategory: st.licenseCategory ?? null, transmission: st.transmission ?? null } : null;
      })(),
      followCarRules: settings?.followCarRules,
      defaultLocation,
      isDetailsEditable: isDetailsEditable(lesson, now),
      showStatusActions: correctable,
      correctionMode,
      // In correzione mostriamo entrambi i bottoni (per scegliere l'esito giusto);
      // nel flusso live si nasconde "Presente" quando la guida è già checked_in.
      allowPresente: correctionMode ? true : status !== 'checked_in',
      pendingAction,
      menuOptions,
      onSaveDetails: (input) => saveLessonDetails(lesson, input),
      onEvaluationAutosaved: () => void refreshAndSyncDrawer(lesson.id),
      onChangeInstructor: (instructor) => changeLessonInstructor(lesson, instructor),
      // Uses the captured `lesson` (not sheetLesson): the route closes itself
      // first, which nulls sheetLesson before this fires.
      onStatus: (action) =>
        executeStatusAction(lesson, action, {
          lessonTypes: resolveInitialLessonTypes(lesson),
          correction: correctionMode,
        }),
      onMenu: (key) => {
        if (key === 'sposta') {
          rescheduleStore.set({
            lesson,
            onSuccess: (newStartsAt) => {
              setToast({
                text: `Guida spostata al ${formatDay(newStartsAt)} · ${formatTime(newStartsAt)}.`,
                tone: 'success',
              });
              void refreshAndSyncDrawer(lesson.id);
            },
            onError: (message) => setToast({ text: message, tone: 'danger' }),
          });
          router.push('/(tabs)/home/reschedule-lesson');
        } else if (key === 'scambia') {
          swapStore.set({
            sourceName: `${lesson.student?.firstName ?? ''} ${lesson.student?.lastName ?? ''}`.trim() || 'Allievo',
            candidates: computeSwapCandidates(lesson),
            vehiclesEnabled: settings?.vehiclesEnabled !== false,
            onSwap: (target) => doSwap(lesson, target),
          });
          router.push('/(tabs)/home/swap-lesson');
        } else if (key === 'cancella') {
          // Annullamento tardivo di una guida futura → prima la domanda su chi
          // ha avuto l'imprevisto (REG-587). Tutti gli altri casi (guide
          // passate, esami, gruppi, annullamenti nei tempi) restano sul
          // permanent-delete di sempre.
          if (needsFaultQuestion(lesson)) askCancelFault(lesson);
          else handlePermanentDelete(lesson);
        }
      },
      onChangeLocation: async (location) => {
        const lessonId = lesson.id;
        if (location.id === lesson.locationId) return; // already the current location — nothing to save
        // No optimistic update: persist, then refresh the drawer from the BE.
        try {
          await regloApi.updateAppointmentDetails(lessonId, { locationId: location.id });
          await refreshAndSyncDrawer(lessonId);
        } catch (err) {
          setToast({ text: err instanceof Error ? err.message : 'Errore aggiornando il luogo.', tone: 'danger' });
        }
      },
      onChangeVehicle: async (vehicleId) => {
        const lessonId = lesson.id;
        if ((vehicleId ?? null) === (lesson.vehicleId ?? null)) return; // already current — nothing to save
        // No optimistic update: persist, then refresh the drawer from the BE.
        try {
          await regloApi.updateAppointmentDetails(lessonId, { vehicleId: vehicleId ?? null });
          await refreshAndSyncDrawer(lessonId);
        } catch (err) {
          setToast({ text: err instanceof Error ? err.message : 'Errore aggiornando il veicolo.', tone: 'danger' });
        }
      },
      onChangeExtraMotos: async (vehicleIds) => {
        const lessonId = lesson.id;
        try {
          await regloApi.updateAppointmentDetails(lessonId, { extraMotoVehicleIds: vehicleIds });
          await refreshAndSyncDrawer(lessonId);
        } catch (err) {
          setToast({ text: err instanceof Error ? err.message : 'Errore aggiornando le moto.', tone: 'danger' });
        }
      },
      onChangeFollowVehicle: async (vehicleId) => {
        const lessonId = lesson.id;
        if ((vehicleId ?? null) === (lesson.followVehicle?.id ?? null)) return; // already current
        try {
          await regloApi.updateAppointmentDetails(lessonId, { followVehicleId: vehicleId ?? null });
          await refreshAndSyncDrawer(lessonId);
        } catch (err) {
          setToast({ text: err instanceof Error ? err.message : "Errore aggiornando l'auto al seguito.", tone: 'danger' });
        }
      },
      onChangeDuration: async (min) => {
        const lessonId = lesson.id;
        const st = new Date(lesson.startsAt).getTime();
        const en = lesson.endsAt ? new Date(lesson.endsAt).getTime() : st + 30 * 60000;
        const cur = Math.max(1, Math.round((en - st) / 60000));
        if (min === cur) return; // già la durata attuale — niente da salvare
        try {
          await regloApi.updateAppointmentDetails(lessonId, { durationMin: min });
          await refreshAndSyncDrawer(lessonId);
        } catch (err) {
          setToast({ text: err instanceof Error ? err.message : 'Errore aggiornando la durata.', tone: 'danger' });
        }
      },
      onClosed: () => { setSheetLesson(null); },
    };
  };

  /**
   * v2 (13/12/2026): i dati del foglio «Guida» aperto dal blocco. Istruttore,
   * veicolo, luogo e durata si cambiano dai loro fogli (il tocco nel foglio
   * scelto scrive, come prima); presenza, pagamento, pagellino, tipo e nota
   * restano in attesa del «Salva». Ciò che il server rifiuterebbe non si
   * propone (es. l'istruttore di una guida annullata).
   */
  const buildGuideData = (lesson: AutoscuolaAppointmentWithRelations, snap: ManageLessonData): LessonDetailsData => {
    const status = normalizeStatus(lesson.status);
    const studentName = `${lesson.student?.firstName ?? ''} ${lesson.student?.lastName ?? ''}`.trim() || 'Allievo';
    const isExam = isAnyExam(lesson.type);
    const concluded = status === 'completed' || status === 'no_show' || status === 'checked_in';
    const isTitolare = autoscuolaRole === 'OWNER' || autoscuolaRole === 'INSTRUCTOR_OWNER';
    const withinWindow = Date.now() - new Date(lesson.startsAt).getTime() <= CONCLUDED_INSTRUCTOR_CHANGE_DAYS * 86_400_000;
    const canChangeInstructor =
      !snap.readOnly && status !== 'cancelled' && (!concluded || (isTitolare && withinWindow && !isExam));
    const editableLogistics = !snap.readOnly && status !== 'cancelled';
    // Durata modificabile anche a guida fatta (il server la accetta sul passato).
    // Sulla guida di un collega l'istruttore semplice non può (il server rifiuta).
    const ownLesson = !lesson.instructorId || lesson.instructorId === instructorId;
    const canChangeDuration = editableLogistics && (isTitolare || ownLesson);

    const openInstructorPicker = () => {
      instructorPickerStore.set({
        currentInstructorId: lesson.instructorId ?? null,
        selectedInstructorId: lesson.instructorId ?? null,
        onSelect: (it) => snap.onChangeInstructor(it),
      });
      router.push('/(tabs)/home/manage-lesson-instructor');
    };
    const openLocationPicker = () => {
      locationPickerStore.set({
        selectedLocationId: lesson.locationId ?? snap.defaultLocation?.id ?? null,
        onSelect: (loc) => snap.onChangeLocation(loc),
        onRequestCreate: () => {
          locationFormStore.set({
            initial: null,
            onSubmit: async (values) => {
              await regloApi.createLocation(values);
            },
          });
          router.push('/(tabs)/home/manage-lesson-location-form');
        },
      });
      router.push('/(tabs)/home/manage-lesson-location');
    };
    const lessonInstructorId = lesson.instructorId ?? null;
    const autoVehicles = snap.vehicles.filter(
      (v) => (!lessonInstructorId || instructorCanUseVehicle(v, lessonInstructorId)) && vehicleServesStudent(v, snap.studentLicense ?? {}),
    );
    const openVehiclePicker = () => {
      optionsPickerStore.set({
        title: 'Veicolo',
        look: 'v2',
        multi: false,
        selected: lesson.vehicleId ? [lesson.vehicleId] : [],
        options: autoVehicles.map((v) => ({ value: v.id, label: v.name, subtitle: v.subtitle ?? null })),
        onConfirm: (v) => snap.onChangeVehicle(v[0] ?? null),
      });
      router.push(optionsPickerPath());
    };
    const fmtMin = (m: number) =>
      m < 60 ? `${m} min` : m % 60 === 0 ? (m === 60 ? '1 ora' : `${m / 60} ore`) : `${Math.floor(m / 60)} h ${m % 60}`;
    const openDurationPicker = () => {
      // Le durate dell'autoscuola (o dell'istruttore), più quella attuale della
      // guida se è fuori lista: mai una lista fissa (New Drive, 45', 22/12/2026).
      const choices = Array.from(new Set([...bookingDurations, snap.durationMin])).sort((a, b) => a - b);
      optionsPickerStore.set({
        title: 'Durata',
        look: 'v2',
        multi: false,
        selected: [String(snap.durationMin)],
        options: choices.map((m) => ({ value: String(m), label: fmtMin(m), subtitle: null })),
        onConfirm: (v) => { if (v[0]) void snap.onChangeDuration(Number(v[0])); },
      });
      router.push(optionsPickerPath());
    };
    // Riga «Ora» (Nicola, New Drive, 23/12/2026): sposta l'inizio nello stesso
    // giorno, la durata resta. Stesso endpoint di «Sposta»: le regole (guide
    // passate, guide dei colleghi) le decide il server e un rifiuto va nel toast.
    const openStartPicker = () => {
      const st = new Date(lesson.startsAt);
      timePickerStore.set({
        selectedTime: st,
        onConfirm: (d) => {
          const next = new Date(st);
          next.setHours(d.getHours(), d.getMinutes(), 0, 0);
          if (next.getTime() === st.getTime()) return;
          const lessonId = lesson.id;
          void (async () => {
            try {
              await regloApi.rescheduleAppointment(lessonId, {
                startsAt: next.toISOString(),
                endsAt: new Date(next.getTime() + snap.durationMin * 60000).toISOString(),
              });
              await refreshAndSyncDrawer(lessonId);
            } catch (err) {
              setToast({ text: err instanceof Error ? err.message : "Errore spostando l'orario.", tone: 'danger' });
            }
          })();
        },
      });
      router.push('/(tabs)/home/time-picker');
    };
    const primaryIsMoto = snap.vehiclesEnabled && isMotoLicenseCategory(lesson.vehicle?.licenseCategory);
    const motoType = asMotoLessonType(lesson.motoLessonType);
    const locName = lesson.location?.name ?? snap.defaultLocation?.name ?? "Sede dell'autoscuola";
    const locAddress = lesson.location?.address ?? snap.defaultLocation?.address ?? null;

    // Road: la guida che Road può avviare adesso (lo decide il server).
    const rs = roadStore.get();
    const roadLesson =
      roadEnabled && rs.phase === 'idle' && !snap.readOnly && rs.eligible?.appointmentId === lesson.id ? rs.eligible : null;

    const correctable = snap.showStatusActions;
    return {
      lesson,
      showEsito: correctable && !isExam && !lesson.groupLessonId,
      isDetailsEditable: snap.isDetailsEditable,
      onSaveDetails: snap.onSaveDetails,
      onEvaluationAutosaved: snap.onEvaluationAutosaved,
      guide: {
        title: formatShortDay(lesson.startsAt),
        subtitle: [
          lesson.endsAt ? `${formatTime(lesson.startsAt)} – ${formatTime(lesson.endsAt)}` : formatTime(lesson.startsAt),
          snap.durationText,
        ].filter(Boolean).join(' · '),
        actions: true,
        payment: { settings: settings ?? null, canManage: canManageLessonPayments(autoscuolaRole) },
        onChanged: () => refreshAndSyncDrawer(lesson.id),
        agenda: {
          student: { id: lesson.studentId, name: studentName, phone: lesson.student?.phone ?? null },
          onOpenStudent: () =>
            router.push({ pathname: '/(tabs)/home/student-detail', params: { studentId: lesson.studentId, name: studentName } } as never),
          onPickInstructor: canChangeInstructor ? openInstructorPicker : null,
          onPickVehicle: !snap.vehiclesEnabled || !editableLogistics
            ? null
            : primaryIsMoto
              ? () => router.push('/(tabs)/home/manage-lesson-vehicles')
              : autoVehicles.length ? openVehiclePicker : null,
          location: { name: locName, address: locAddress, onPick: editableLogistics ? openLocationPicker : null },
          time: { label: formatTime(lesson.startsAt), onPick: canChangeDuration ? openStartPicker : null },
          duration: { label: snap.durationText, onPick: canChangeDuration ? openDurationPicker : null },
          motoType: motoType ? { label: MOTO_LESSON_TYPE_LABELS[motoType], hint: MOTO_LESSON_TYPE_HINTS[motoType] } : null,
          roadEnabled,
          roadPlan: roadLesson
            ? { appointmentId: roadLesson.appointmentId, studentId: roadLesson.student?.id ?? null, studentName: roadLesson.student?.name ?? null, durationMin: lessonMinutes(roadLesson) }
            : null,
          onStartRoad: roadLesson
            ? () => {
                router.back();
                setTimeout(() => void beginRoadEntry(router, roadLesson), SHEET_HANDOFF_MS);
              }
            : null,
          extraActions: snap.menuOptions.some((o) => o.key === 'scambia')
            ? [{ key: 'scambia', label: 'Scambia guida', run: () => snap.onMenu('scambia') }]
            : [],
          onClosed: () => {
            setSheetLesson(null);
            manageLessonStore.clear();
          },
        },
      },
    };
  };

  // Keep the route's store snapshot in sync while a lesson is being managed.
  useEffect(() => {
    if (!sheetLesson) return;
    const snap = buildManageSnapshot(sheetLesson);
    manageLessonStore.set(snap);
    // Il foglio «Guida» aperto vede la guida riletta (istruttore, luogo, veicolo…).
    if (lessonDetailsStore.get()?.guide?.agenda && lessonDetailsStore.get()?.lesson.id === sheetLesson.id) {
      lessonDetailsStore.set(buildGuideData(sheetLesson, snap));
    }
    // buildManageSnapshot reads current closure (now/settings/pending/etc.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetLesson, pendingAction, now, settings, defaultLocation, instructorBookingMode, vehicleOptions, students]);


  // Swappable candidates for a given source lesson (same instructor, future,
  // scheduled/confirmed, different student, not an exam).
  const computeSwapCandidates = (
    source: AutoscuolaAppointmentWithRelations,
  ): AutoscuolaAppointmentWithRelations[] => {
    const nowTs = Date.now();
    return featuredAppointments
      .filter((a) => {
        if (a.id === source.id) return false;
        if (a.studentId === source.studentId) return false;
        if (a.instructorId !== source.instructorId) return false;
        if (a.status !== 'scheduled' && a.status !== 'confirmed') return false;
        if (new Date(a.startsAt).getTime() <= nowTs) return false;
        if (isAnyExam(a.type)) return false;
        return true;
      })
      .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
  };

  // Performs the swap from the swap-lesson route. Returns true on success so the
  // route dismisses itself (revealing the home + success toast).
  const doSwap = useCallback(
    async (
      source: AutoscuolaAppointmentWithRelations,
      target: AutoscuolaAppointmentWithRelations,
    ): Promise<boolean> => {
      setToast(null);
      try {
        await regloApi.instructorSwapAppointments({
          appointmentIdA: source.id,
          appointmentIdB: target.id,
        });
        setToast({ text: 'Guide scambiate.', tone: 'success' });
        // Refresh the still-open "Gestisci guida" sheet with the swapped data.
        await refreshAndSyncDrawer(source.id);
        return true;
      } catch (err) {
        setToast({ text: err instanceof Error ? err.message : 'Errore nello scambio', tone: 'danger' });
        return false;
      }
    },
    [refreshAndSyncDrawer],
  );


  // New booking via the native modal route (same component family as Gestione guida).
  // Builds a provisional agenda row from a just-created booking so it shows
  // immediately; loadData() later replaces the whole array with BE data.
  // "Blocca slot" + "Malattia": seed the store with the viewed day + instructor,
  // then push the route. Non-optimistic: the form runs the create, then onApplied
  // (loadData) refreshes the agenda from the BE before the sheet closes.
  // Seeds blockSheetStore for the dedicated block-slot route AND the quick-book
  // sheet. `presetStartMinutes` (from a released scrub) seeds the start time.
  const seedBlockStore = useCallback((initialDate: Date, presetStartMinutes?: number, presetDurationMinutes?: number, kind?: 'generic' | 'theory') => {
    blockSheetStore.set({
      ...(kind ? { kind } : {}),
      initialDate: initialDate.toISOString(),
      ...(presetStartMinutes != null ? { presetStartMinutes } : {}),
      ...(presetDurationMinutes != null ? { presetDurationMinutes } : {}),
      instructorId: effectiveInstructorId ?? instructorId ?? '',
      onApplied: async () => { await loadData(); },
      onDone: (message) => { setToast({ text: message, tone: 'success' }); },
    });
  }, [effectiveInstructorId, instructorId, loadData]);

  const openBlockDrawer = useCallback(() => {
    seedBlockStore(selectedDate);
    router.push('/(tabs)/home/block-slot');
  }, [seedBlockStore, selectedDate, router]);

  const openTheoryDrawer = useCallback(() => {
    seedBlockStore(selectedDate, undefined, undefined, 'theory');
    router.push('/(tabs)/home/theory-lesson');
  }, [seedBlockStore, selectedDate, router]);

  // Apre il form blocco in modalità MODIFICA, pre-riempiendo da un blocco esistente.
  const openBlockEdit = useCallback((block: InstructorBlock) => {
    const start = new Date(block.startsAt);
    const end = new Date(block.endsAt);
    const startMinutes = start.getHours() * 60 + start.getMinutes();
    const durationMinutes = Math.max(15, Math.round((end.getTime() - start.getTime()) / 60000));
    const kind: 'generic' | 'theory' = blockKindOf(block.reason) === 'theory' ? 'theory' : 'generic';
    blockSheetStore.set({
      kind,
      blockId: block.id,
      initialDate: start.toISOString(),
      presetStartMinutes: startMinutes,
      presetDurationMinutes: durationMinutes,
      reason: block.reason ?? undefined,
      description: block.description ?? undefined,
      instructorId: block.instructorId,
      // REG-1004: presenti della teorica (allievi già in memoria; il server accetta il titolare o l'istruttore
      // della lezione, quindi agli altri la riga mostra solo il numero).
      ...(kind === 'theory'
        ? { attendanceStudents: students, canEditAttendance: office || (!!instructorId && block.instructorId === instructorId) }
        : {}),
      onApplied: async () => { await loadData(); },
      onDone: (message) => { setToast({ text: message, tone: 'success' }); },
    });
    router.push(kind === 'theory' ? '/(tabs)/home/theory-lesson' : '/(tabs)/home/block-slot');
  }, [loadData, router, students, office, instructorId]);

  // Tap su un blocco in agenda: teorica/generico → modifica; malattia/ferie →
  // rimozione (hanno flussi propri, niente edit).
  const handlePressBlock = useCallback((block: InstructorBlock) => {
    const bk = blockKindOf(block.reason);
    if (bk === 'theory' || bk === 'generic') { openBlockEdit(block); return; }
    const isSick = bk === 'sick';
    Alert.alert(
      isSick ? 'Rimuovi malattia' : 'Rimuovi ferie',
      isSick
        ? 'Vuoi rimuovere la segnalazione di malattia? Le guide già cancellate non verranno ripristinate.'
        : 'Vuoi rimuovere le ferie? Le guide già cancellate non verranno ripristinate.',
      [{ text: 'Annulla', style: 'cancel' }, { text: 'Rimuovi', style: 'destructive', onPress: () => handleDeleteBlock(block.id) }],
    );
  }, [openBlockEdit, handleDeleteBlock]);

  const openSickLeaveDrawer = useCallback(() => {
    sickLeaveSheetStore.set({
      initialDate: selectedDate.toISOString(),
      instructorId: effectiveInstructorId ?? instructorId ?? '',
      // Sick leave also cancels conflicting guides → loadData refreshes the agenda
      // from the BE so they drop out.
      onApplied: async () => { await loadData(); },
      onDone: (message) => { setToast({ text: message, tone: 'success' }); },
    });
    router.push('/(tabs)/home/sick-leave');
  }, [selectedDate, effectiveInstructorId, instructorId, loadData, router]);

  // Malattia o ferie per un istruttore scelto (da «Oggi» del titolare, REG-794).
  // `loadData` cambia a ogni «La mia / Tutti»: letto da un ref, così il menu delle testate (che dipende da qui) resta
  // lo stesso e gli 8 menu nativi non si ridisegnano al tocco (piano 021 fase 2).
  const loadDataRef = useRef(loadData);
  loadDataRef.current = loadData;
  const openSickLeaveFor = useCallback((forInstructorId: string) => {
    sickLeaveSheetStore.set({
      initialDate: new Date().toISOString(),
      instructorId: forInstructorId,
      forInstructorName: forInstructorId !== instructorId ? scopeDirectory[forInstructorId]?.name ?? '' : null,
      onApplied: async () => { await loadDataRef.current(); },
      onDone: (message) => { setToast({ text: message, tone: 'success' }); },
    });
    router.push('/(tabs)/home/sick-leave');
  }, [router, instructorId, scopeDirectory]);

  // Piano 018 fase 3: il menu dell'istruttore (ex foglio di «Oggi»), tenendo premuta la testata della colonna in
  // «Tutti» o il nome nella sua settimana. Solo per i titolari; per sé niente «Chiama».
  const canInstructorMenu = ownerMode || canSwitchScope;
  // In testa al menu solo il nome (Tiziano 18/12/2026: niente «· Libero» o «· 3 guide»).
  const instructorMenu = useCallback((id: string): InstructorMenuSpec | null => {
    if (!canInstructorMenu) return null;
    const who = scopeDirectory[id];
    if (!who) return null;
    const me = id === instructorId;
    const params = me ? undefined : { instructorId: id, name: who.name, phone: who.phone ?? '' };
    return {
      title: who.name,
      actions: [
        ...(!me && who.phone
          ? [{ key: 'call', title: 'Chiama', icon: 'phone' as const, onPress: () => { void Linking.openURL(`tel:${who.phone}`); } }]
          : []),
        {
          key: 'availability', title: 'Disponibilità', icon: 'clock' as const,
          onPress: () => router.push(params ? { pathname: '/(tabs)/home/availability', params } : '/(tabs)/home/availability'),
        },
        {
          key: 'absences', title: 'Assenze', icon: 'calendar.badge.minus' as const,
          onPress: () => router.push({ pathname: '/(tabs)/home/availability', params: { ...(params ?? {}), focus: 'absences' } }),
        },
        { key: 'sick', title: 'Segna malattia', icon: 'thermometer.medium' as const, onPress: () => openSickLeaveFor(id) },
      ],
    };
  }, [canInstructorMenu, scopeDirectory, instructorId, router, openSickLeaveFor]);

  const openCreateExam = useCallback(() => {
    examSheetStore.set({
      initialDate: selectedDate.toISOString(),
      // The create-exam route loads its own students; the screen-focus listener
      // reloads the agenda on return so the new exam appears. No optimistic insert.
      onDone: (message) => { setToast({ text: message, tone: 'success' }); },
    });
    router.push('/(tabs)/home/create-exam');
  }, [selectedDate, router]);

  // Seeds bookingSheetStore for the dedicated new-booking route AND the quick-book
  // sheet. `presetStartMinutes` (from a released scrub) seeds the start time.
  const seedBookingStore = useCallback((initialDate: Date, presetStartMinutes?: number, presetDurationMinutes?: number) => {
    bookingSheetStore.set({
      canBook: canInstructorBook,
      vehiclesEnabled: settings?.vehiclesEnabled !== false,
      availabilityWeeks: Number(settings?.availabilityWeeks) || 4,
      instructorId: instructorId ?? '',
      initialDate: initialDate.toISOString(),
      ...(presetStartMinutes != null ? { presetStartMinutes } : {}),
      durations: bookingDurations,
      // Bozza sulla griglia: la durata trascinata passa INTATTA fino al
      // salvataggio (anche se non è fra le durate dell'autoscuola).
      defaultDuration: presetDurationMinutes
        ?? (bookingDurations.includes(60) ? 60 : (bookingDurations[0] ?? 60)),
      // Precompile the instructor's fixed vehicle when they have one; the
      // picker stays editable so it can still be overridden per lesson.
      defaultVehicleId:
        vehicles.find((v) => v.assignedInstructorId === instructorId)?.id ??
        vehicles[0]?.id ??
        '',
      vehicles: vehicles.map((v) => ({ id: v.id, name: v.name, licenseCategory: v.licenseCategory ?? null, transmission: v.transmission ?? null, color: v.color ?? null })),
      followCarRules: settings?.followCarRules,
      studentOptions: bookingStudentOptions,
      defaultLocation: defaultLocation
        ? { id: defaultLocation.id, name: defaultLocation.name, address: defaultLocation.address ?? null }
        : null,
      bookedDateKeys: Array.from(bookedDatesSet),
      onApplied: async () => { await loadData(); },
      onDone: (message) => { setToast({ text: message, tone: 'success' }); },
    });
  }, [canInstructorBook, settings?.vehiclesEnabled, settings?.availabilityWeeks, settings?.followCarRules, instructorId, bookingDurations, vehicles, bookingStudentOptions, defaultLocation, bookedDatesSet, loadData]);

  const openNewBooking = useCallback(() => {
    if (!canInstructorBook) {
      setToast({ text: 'La prenotazione da app è abilitata solo per allievi.', tone: 'info' });
      return;
    }
    seedBookingStore(selectedDate);
    router.push('/(tabs)/home/new-booking');
  }, [canInstructorBook, seedBookingStore, selectedDate, router]);

  /* ── REG-671: creazione dal blocco fantasma dell'agenda ──
   * La card sotto il fantasma offre i tipi; il tocco apre il foglio del tipo
   * con giorno, inizio e durata del fantasma. Tutto è già in memoria (allievi,
   * veicoli, suggeriti calcolati dall'agenda): nessuna chiamata al tocco. A
   * creazione riuscita il fantasma sparisce (`ghostResetKey`). */
  const [ghostResetKey, setGhostResetKey] = useState(0);

  // Titolare senza profilo istruttore: la lista per scegliere l'istruttore,
  // caricata all'apertura dell'agenda (mai al tocco).
  useEffect(() => {
    if (!ownerMode || instructorList.length > 0 || instructorListLoading) return;
    setInstructorListLoading(true);
    regloApi.getInstructors()
      .then((l) => setInstructorList(l ?? []))
      .catch(() => { /* senza lista il foglio chiede comunque l'istruttore */ })
      .finally(() => setInstructorListLoading(false));
  }, [ownerMode, instructorList.length, instructorListLoading]);
  const ownerInstructorOptions = useMemo(
    () => (ownerMode
      ? instructorList.filter((i) => i.status !== 'inactive').map((i) => ({ id: i.id, name: i.name }))
      : undefined),
    [ownerMode, instructorList],
  );

  // Allievi suggeriti in «Con chi guidi?»: dalle guide già caricate. Prima chi
  // ha l'esame vicino, poi chi ha guidato con te e non ha guide in agenda, poi
  // chi ha guidato con te di recente. Al massimo tre.
  const bookingSuggestions = useMemo((): BookingSuggestion[] => {
    const bookable = new Set(bookingStudentOptions.map((o) => o.value));
    const nowMs = Date.now();
    const DAY = 86400000;
    const me = effectiveInstructorId ?? null;
    const exam = new Map<string, number>();
    const last = new Map<string, number>();
    const future = new Set<string>();
    for (const a of appointments) {
      const status = (a.status ?? '').trim().toLowerCase();
      if (status === 'cancelled' || !a.studentId || !bookable.has(a.studentId)) continue;
      const t = new Date(a.startsAt).getTime();
      if (isAnyExam(a.type)) {
        // Il suggerimento «esame vicino» vale solo per l'esame di guida.
        if (isDrivingExam(a.type) && t > nowMs && t - nowMs < 21 * DAY) exam.set(a.studentId, Math.min(exam.get(a.studentId) ?? Infinity, t));
        continue;
      }
      if (a.type === 'group_lesson') continue;
      if (t > nowMs) future.add(a.studentId);
      else if (!me || a.instructorId === me) last.set(a.studentId, Math.max(last.get(a.studentId) ?? 0, t));
    }
    const out: BookingSuggestion[] = [];
    const seen = new Set<string>();
    const add = (id: string, reason: string) => {
      if (seen.has(id) || out.length >= 3) return;
      seen.add(id);
      out.push({ id, reason });
    };
    [...exam.entries()].sort((x, y) => x[1] - y[1]).forEach(([id, t]) =>
      add(id, `Esame il ${new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}`));
    [...last.entries()].filter(([id]) => !future.has(id)).sort((x, y) => x[1] - y[1]).forEach(([id, t]) => {
      const days = Math.floor((nowMs - t) / DAY);
      add(id, days >= 2 ? `Senza guide da ${days} giorni` : 'Nessuna guida in agenda');
    });
    [...last.entries()].sort((x, y) => y[1] - x[1]).forEach(([id, t]) => {
      const d = new Date(t);
      const days = Math.floor((nowMs - t) / DAY);
      const when = days < 1 ? 'oggi' : days < 6 ? d.toLocaleDateString('it-IT', { weekday: 'long' }) : `il ${d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}`;
      add(id, `Ha guidato con te ${when}`);
    });
    return out;
  }, [appointments, bookingStudentOptions, effectiveInstructorId]);

  const canCreateLesson = ownerMode || canInstructorBook;
  const createKinds = useMemo((): AgendaCreateKind[] => [
    ...(canCreateLesson ? (['lesson'] as const) : []),
    ...(settings?.groupLessonsEnabled === true ? (['group'] as const) : []),
    'exam',
    'theory',
    'block',
  ], [canCreateLesson, settings?.groupLessonsEnabled]);

  // Istruttori fra cui scegliere nei fogli quando si crea per un collega (REG-794).
  const colleagueOptions = useMemo(
    () => scopeInstructors.filter((i) => i.status !== 'inactive').map((i) => ({ id: i.id, name: i.name })),
    [scopeInstructors],
  );

  /* ── Piano 018 fase 3: il «+» anche per il titolare puro. Ogni voce è per un istruttore: Guida, Guida di gruppo,
   * Lezione teorica e Blocca lo chiedono nel loro foglio (riga «Istruttore»); Esame e Malattia, che quella riga
   * non l'hanno, chiedono prima «Per quale istruttore?». ── */
  const ownerPickOptions = useMemo(
    () => (ownerInstructorOptions?.length ? ownerInstructorOptions : colleagueOptions),
    [ownerInstructorOptions, colleagueOptions],
  );
  const pickInstructorThen = useCallback((what: string, then: (id: string, name: string) => void) => {
    if (!ownerPickOptions.length) {
      setToast({ text: 'Non ci sono istruttori attivi.', tone: 'info' });
      return;
    }
    optionsPickerStore.set({
      title: what,
      hint: 'Per quale istruttore?',
      look: 'v2',
      multi: false,
      selected: [],
      options: ownerPickOptions.map((o) => ({ value: o.id, label: o.name })),
      onConfirm: (values) => {
        const pick = ownerPickOptions.find((o) => o.id === values[0]);
        // Il foglio successivo dopo la chiusura di questo (due presentazioni insieme si annullano).
        if (pick) setTimeout(() => then(pick.id, pick.name), 450);
      },
    });
    router.push(optionsPickerPath());
  }, [ownerPickOptions, router]);
  const ownerBook = useCallback(() => {
    seedBookingStore(selectedDate);
    const seeded = bookingSheetStore.get();
    if (!seeded) return;
    bookingSheetStore.set({ ...seeded, canBook: true, instructorId: '', instructorOptions: ownerPickOptions });
    router.push('/(tabs)/home/new-booking');
  }, [seedBookingStore, selectedDate, ownerPickOptions, router]);
  const ownerGroup = useCallback(() => {
    groupLessonSheetStore.set({
      initialDate: selectedDate.toISOString(),
      instructorOptions: ownerPickOptions,
      onApplied: async () => { await loadData(); },
      onDone: (message) => { setToast({ text: message, tone: 'success' }); },
    });
    router.push('/(tabs)/home/create-group-lesson');
  }, [selectedDate, ownerPickOptions, loadData, router]);
  const ownerBlock = useCallback((kind: 'generic' | 'theory') => {
    seedBlockStore(selectedDate, undefined, undefined, kind);
    const seeded = blockSheetStore.get();
    if (!seeded) return;
    blockSheetStore.set({ ...seeded, instructorOptions: ownerPickOptions });
    router.push(kind === 'theory' ? '/(tabs)/home/theory-lesson' : '/(tabs)/home/block-slot');
  }, [seedBlockStore, selectedDate, ownerPickOptions, router]);
  const ownerExam = useCallback(() => {
    pickInstructorThen('Esame', (id, name) => {
      examSheetStore.set({
        initialDate: selectedDate.toISOString(),
        instructorId: id,
        instructorName: name,
        onDone: (message) => { setToast({ text: message, tone: 'success' }); },
      });
      router.push('/(tabs)/home/create-exam');
    });
  }, [pickInstructorThen, selectedDate, router]);
  const ownerSick = useCallback(() => {
    pickInstructorThen('Malattia', (id) => openSickLeaveFor(id));
  }, [pickInstructorThen, openSickLeaveFor]);

  const handleCreateAt = useCallback((kind: AgendaCreateKind, slot: AgendaCreateSlot) => {
    const { date, startMin, durMin, outsideAvailability } = slot;
    // Per chi (REG-794): la colonna toccata nel giorno della scuola, o
    // l'istruttore di cui si guarda la settimana. Per un collega i fogli
    // mostrano la riga «Istruttore» già scelta (si può cambiare).
    const target = slot.instructorId ?? focusId ?? null;
    const forOther = !!target && target !== instructorId;
    const pickOptions = ownerMode
      ? (ownerInstructorOptions?.length ? ownerInstructorOptions : colleagueOptions)
      : forOther ? colleagueOptions : undefined;
    const at = new Date(date);
    at.setHours(Math.floor(startMin / 60), startMin % 60, 0, 0);
    const onCreated = (message: string) => {
      setToast({ text: message, tone: 'success' });
      setGhostResetKey((k) => k + 1);
    };
    if (kind === 'lesson') {
      seedBookingStore(date, startMin, durMin);
      const seeded = bookingSheetStore.get();
      if (!seeded) return;
      bookingSheetStore.set({
        ...seeded,
        ...(target ? {
          instructorId: target,
          instructorFromColumn: true,
          columnInstructorName: forOther ? scopeDirectory[target]?.name ?? null : null,
          defaultVehicleId: vehicles.find((v) => v.assignedInstructorId === target)?.id ?? seeded.defaultVehicleId,
        } : {}),
        suggestions: bookingSuggestions,
        outsideAvailability,
        instructorOptions: pickOptions,
        onDone: onCreated,
      });
      router.push('/(tabs)/home/quick-student');
      return;
    }
    if (kind === 'block' || kind === 'theory') {
      seedBlockStore(date, startMin, durMin, kind === 'theory' ? 'theory' : 'generic');
      const seeded = blockSheetStore.get();
      if (!seeded) return;
      blockSheetStore.set({
        ...seeded,
        ...(target ? { instructorId: target, presetInstructorId: pickOptions ? target : undefined } : {}),
        instructorOptions: pickOptions,
        onDone: onCreated,
      });
      router.push('/(tabs)/home/quick-block');
      return;
    }
    if (kind === 'exam') {
      examSheetStore.set({
        initialDate: at.toISOString(),
        presetDurationMinutes: durMin,
        instructorId: target,
        instructorName: forOther && target ? scopeDirectory[target]?.name ?? null : null,
        onDone: onCreated,
      });
      router.push('/(tabs)/home/create-exam');
      return;
    }
    groupLessonSheetStore.set({
      initialDate: at.toISOString(),
      presetDurationMinutes: durMin,
      instructorOptions: pickOptions,
      ...(target ? { presetInstructorId: target } : {}),
      onApplied: async () => { await loadData(); },
      onDone: onCreated,
    });
    router.push('/(tabs)/home/create-group-lesson');
  }, [seedBookingStore, seedBlockStore, bookingSuggestions, ownerInstructorOptions, colleagueOptions, focusId, instructorId, ownerMode, vehicles, scopeDirectory, loadData, router]);

  const openExamFromAgenda = useCallback((appts: AutoscuolaAppointmentWithRelations[]) => {
    if (!appts.length) return;
    const first = appts[0];
    openExamManage({
      startsAt: first.startsAt,
      endsAt: first.endsAt,
      instructorId: first.instructorId,
      instructorName: first.instructor?.name ?? null,
      // REG-585: unione dei colleghi su tutte le righe dell'esame.
      coInstructors: unionCoInstructors(appts),
      notes: first.notes,
      appointments: appts,
    });
  }, [openExamManage]);
  openExamFromAgendaRef.current = openExamFromAgenda;

  // Piano 018 fase 6 (ok di Tiziano 18/12/2026): account senza profilo istruttore = stato vuoto v2 a pagina
  // bianca (`EmptyMoment`, clessidra 3D), al posto di `Screen` + `Card` vecchi.
  if (!instructorId && !ownerMode) {
    return (
      <View style={hd.noProfile}>
        <StatusBar style="dark" />
        <EmptyMoment
          art={ATTESA_ART}
          artW={83}
          artH={132}
          title="Agenda non ancora pronta"
          line="Il tuo account non è collegato a un profilo istruttore. Chiedi alla tua autoscuola di collegarlo: poi qui trovi le tue guide."
        />
      </View>
    );
  }

  // Direzione «D · Mix» (REG-639): sopra il titolo il saluto che cambia con
  // l'ora; la data di oggi la dice la card «Oggi» e la griglia.
  // v2 (tavola 31): il titolo è il mese («dicembre ⌄», come «May ⌄» di Airbnb
  // Host) e apre il menu delle viste; l'anno solo se non è quello in corso.
  const titleDate = showDay ? selectedDate : new Date(mondayOf(selectedDate).getTime() + 2 * 86400000);
  const monthTitle = titleDate.toLocaleDateString('it-IT', titleDate.getFullYear() === now.getFullYear() ? { month: 'long' } : { month: 'long', year: 'numeric' });
  const onToday = showDay
    ? selectedDate.toDateString() === now.toDateString()
    : mondayOf(selectedDate).getTime() === mondayOf(now).getTime();
  const openMyDay = () => {
    if (personalView === 'day') return;
    const toToday = mondayOf(selectedDate).getTime() === mondayOf(now).getTime();
    // Dalla settimana di oggi si apre oggi; da un'altra settimana il suo lunedì.
    if (toToday) setSelectedDate(new Date());
    setPersonalView('day');
  };
  const openMyWeek = () => {
    if (personalView === 'week') return;
    setPersonalView('week');
  };
  const viewItems =
    currentScope.kind === 'personal'
      ? [
          { key: 'day', label: 'Giorno', checked: personalView === 'day', onPress: openMyDay },
          { key: 'week', label: 'Settimana', checked: personalView === 'week', onPress: openMyWeek },
        ]
      : showSchoolDay
        ? [{ key: 'day', label: 'Giorno', checked: true, onPress: () => undefined }]
        : [{ key: 'week', label: 'Settimana', checked: true, onPress: () => undefined }];
  // Fase 7 (titolare): nota del giorno scelto e guide annullate da sostituire.
  const selectedKey = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`;
  const dayNote = office ? officeExtras.notes[selectedKey] ?? null : null;
  const cancelledCount = office && !focusId ? officeExtras.blocks.length : 0;
  const openDayNote = () => {
    dayNoteStore.set({ date: selectedKey, text: dayNote ?? '', onSaved: () => void officeExtras.refetch() });
    router.push('/(tabs)/home/day-note');
  };
  const openCancelled = () => {
    cancelledLessonsStore.set({
      // «Assegna sostituto» del web: «Nuova guida» già sullo slot liberato, con lo stesso istruttore.
      onAssign: (b) => {
        const start = new Date(b.appointment.startsAt);
        const end = b.appointment.endsAt ? new Date(b.appointment.endsAt) : new Date(start.getTime() + 60 * 60 * 1000);
        const day = new Date(start);
        day.setHours(0, 0, 0, 0);
        handleCreateAt('lesson', {
          date: day,
          startMin: start.getHours() * 60 + start.getMinutes(),
          durMin: Math.max(30, Math.round((end.getTime() - start.getTime()) / 60_000)),
          instructorId: b.instructorId,
          outsideAvailability: false,
        });
      },
      onChanged: () => void loadData(),
    });
    router.push('/(tabs)/home/cancelled-lessons');
  };
  const titleItems = [
    ...viewItems,
    ...(office && showDay ? [{ key: 'note', label: dayNote ? 'Modifica la nota del giorno' : 'Nota del giorno', separated: true, onPress: openDayNote }] : []),
    ...(!onToday
      ? [{ key: 'today', label: 'Oggi', separated: true, onPress: () => (showDay ? selectSchoolDay(new Date()) : setTodayTick((n) => n + 1)) }]
      : []),
  ];
  // Settimana di un istruttore scelto (REG-794): volto e nome.
  const focusInfo = focusId ? scopeDirectory[focusId] ?? null : null;

  // Il contenuto di una vista dell'Agenda, coi SUOI dati: durante il cambio se ne disegnano due, e quelle che restano
  // montate nascoste non cambiano mai con l'ambito dell'altra.
  const renderPane = (pane: AgendaPane) => {
    const paneShowDay = pane === 'school' || pane === 'myday';
    return (
      <>
        {/* Striscia dei giorni DENTRO la dissolvenza: cambia insieme alla griglia. */}
        {paneShowDay ? (
          <View>
            <SchoolDayStrip
              date={selectedDate}
              width={screenWidth}
              holidays={holidays}
              // Variante A (18/12/2026): in «Tutti» niente filo fra i giorni e le testate, solo sotto i nomi.
              divider={pane !== 'school'}
              onSelect={selectSchoolDay}
            />
            {/* Patina anche sui giorni mentre c'è la bozza: il tocco la chiude (come uno spazio vuoto). */}
            <GhostVeil shown={ghostCtaActive} onPress={() => setGhostResetKey((k) => k + 1)} />
            {/* Fase 7 (titolare): la nota del giorno scelto, una riga calma sotto i giorni; il tocco la modifica. */}
            <GrowIn show={!!dayNote}>
              <Pressable onPress={openDayNote} style={hd.note} accessibilityRole="button" accessibilityLabel={`Nota del giorno: ${dayNote ?? ''}`} testID="agenda-day-note">
                <Text style={hd.noteText} numberOfLines={1}>{dayNote}</Text>
              </Pressable>
            </GrowIn>
          </View>
        ) : null}
        {/* Sotto i giorni niente righe di servizio (Tiziano 18/12/2026: via «N su M in guida adesso · oggi …»):
            subito le testate delle colonne. */}
        {pane === 'school' ? (
          /* «Tutti» (REG-794): il giorno della scuola, una colonna per istruttore. */
          <SchoolDayView
            date={selectedDate}
            instructors={schoolInstructors}
            appointments={allAppts}
            instructorBlocks={allBlocks}
            availability={schoolAvailability}
            holidays={holidays}
            loading={sliceLoading(allSlice)}
            refreshing={refreshing}
            onRefresh={handleRefresh}
            onPressAppointment={openLessonDrawer}
            onPressExam={openExamFromAgenda}
            onPressGroupLesson={openGroupLessonFromGrid}
            onPressBlock={handlePressBlock}
            onPressInstructor={openInstructorWeek}
            instructorMenu={canInstructorMenu ? instructorMenu : undefined}
            onCreateAt={handleCreateAt}
            createKinds={createKinds}
            carColor={myVehicle?.color ?? null}
            ghostResetKey={ghostResetKey}
            allowedDurations={bookingDurations}
            onGhostActiveChange={setGhostCtaActive}
          />
        ) : pane === 'myday' ? (
          /* «Giorno · La mia» (v2, tavola 31): la propria colonna a tutta larghezza. */
          <SchoolDayView
            single
            date={selectedDate}
            instructors={myDayInstructors}
            appointments={personalAppts}
            instructorBlocks={personalBlocks}
            availability={myDayAvailability}
            holidays={holidays}
            loading={sliceLoading(personalSlice)}
            refreshing={refreshing}
            onRefresh={handleRefresh}
            onPressAppointment={openLessonDrawer}
            onPressExam={openExamFromAgenda}
            onPressGroupLesson={openGroupLessonFromGrid}
            onPressBlock={handlePressBlock}
            onPressInstructor={() => undefined}
            onCreateAt={handleCreateAt}
            createKinds={createKinds}
            carColor={myVehicle?.color ?? null}
            ghostResetKey={ghostResetKey}
            allowedDurations={bookingDurations}
            onGhostActiveChange={setGhostCtaActive}
          />
        ) : (
          /* «La mia» o la settimana di un istruttore scelto (REG-639/794). */
          <WeeklyAgendaView
            key={pane === 'focus' ? shownFocusId ?? 'focus' : 'mine'}
            appointments={pane === 'focus' ? focusPaneAppts : personalAppts}
            instructorBlocks={pane === 'focus' ? focusPaneBlocks : personalBlocks}
            holidays={holidays}
            anchorDate={selectedDate}
            loading={sliceLoading(pane === 'focus' ? allSlice : personalSlice)}
            refreshing={refreshing}
            onRefresh={handleRefresh}
            myInstructorId={pane === 'focus' ? shownFocusId : instructorId ?? null}
            instructorDirectory={scopeDirectory}
            ghostInstructorName={pane === 'focus' && shownFocusId ? scopeDirectory[shownFocusId]?.name ?? null : null}
            weekAvailabilityByDate={pane === 'focus' ? focusPaneAvailability : weekAvailability}
            todayTick={todayTick}
            onDateChange={(monday) => {
              // Aggiorna selectedDate solo se cambia settimana (evita loop col sync anchor).
              setSelectedDate((prev) => {
                const pm = new Date(prev);
                const pd = pm.getDay();
                pm.setDate(pm.getDate() + (pd === 0 ? -6 : 1 - pd));
                pm.setHours(0, 0, 0, 0);
                return pm.getTime() === monday.getTime() ? prev : monday;
              });
            }}
            onPressAppointment={openLessonDrawer}
            onPressExam={openExamFromAgenda}
            onPressGroupLesson={openGroupLessonFromGrid}
            onPressBlock={handlePressBlock}
            onCreateAt={handleCreateAt}
            createKinds={createKinds}
            carColor={myVehicle?.color ?? null}
            ghostResetKey={ghostResetKey}
            allowedDurations={bookingDurations}
            onGhostActiveChange={setGhostCtaActive}
          />
        )}
      </>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <StatusBar style="dark" />
      <ToastNotice message={toast?.text ?? null} tone={toast?.tone} onHide={() => setToast(null)} />
      {/* Agenda REG-639: solo la settimana (griglia) con testata clay. */}
      <View style={{ flex: 1, paddingTop: safeInsets.top }}>
        {/* Entrata a cascata v2: card della guida in corso/prossima e avvisi; testata e griglia sono l'impalcatura. */}
        {/* `fast` si legge al primo disegno: conta la cache dell'Agenda, non lo stato (che si riempie dopo). */}
        <Cascade fast={!!bootstrapCached.data || appointments.length > 0} pending={initialLoading || oobPending} fadeOnly>
        <View style={hd.wrap}>
          {/* «La mia · Tutti»: capsule in cima, centrate (tavola 31). */}
          {canSwitchScope && !focusInfo ? (
            <ScopeCapsules
              look="tabs"
              options={scopeTabs}
              value={currentScope.kind === 'personal' ? 'personal' : 'all'}
              onChange={(v) => applyScope({ kind: v })}
              // Fluidità (Tiziano 18/12/2026): scheda (220 ms) e incrocio delle viste partono dal tocco sul thread
              // della UI; il cambio d'ambito, che ridisegna tutta l'Agenda, arriva a scheda ferma.
              onPickUI={scopePickUI}
              commit="end"
              testID="agenda-scope"
            />
          ) : null}
          {focusInfo && focusId ? (
            <View style={hd.focusBar}>
              {/* Riga già al margine 24: niente rientro; bersaglio 44 che passa sotto lo spazio prima del volto. */}
              <BackArrow
                style={{ marginLeft: 0, marginRight: -16 }}
                onPress={() => applyScope({ kind: 'all' })}
                label="Torna a tutti gli istruttori"
                testID="agenda-focus-back"
              />
              {/* Tocco sul nome: il menu dell'istruttore (piano 018 fase 6; prima a pressione lunga). */}
              <InstructorMenuTrigger
                menu={instructorMenu(focusId)}
                style={hd.focusWho}
                accessibilityLabel={focusInfo.name}
                accessibilityHint={canInstructorMenu ? 'Apre il menu: chiama, disponibilità, assenze o malattia' : undefined}
                testID="agenda-focus-who"
              >
                {/* Volto piatto v2 (Tiziano 18/12/2026: niente avatar clay in rilievo, come gli avatar di Airbnb). */}
                <Face userId={focusInfo.userId} name={focusInfo.name} size={32} />
                {/* Solo il nome (Tiziano 18/12/2026: via «N guide in questa settimana»). */}
                <View style={hd.titles}>
                  <Text style={hd.focusName} numberOfLines={1}>{focusInfo.name}</Text>
                </View>
              </InstructorMenuTrigger>
            </View>
          ) : null}
          <View style={[hd.top, (canSwitchScope || focusInfo) && hd.topAfter]}>
            <View style={hd.titles}>
              <AgendaTitleMenu title={monthTitle} items={titleItems} testID="agenda-title" />
            </View>
            {focusInfo && focusId ? (
              <View style={styles.headerActions}>
                {/* REG-794: l'orologio dell'istruttore apre «Disponibilità di …» (per sé: la propria). */}
                <AvailabilityButton
                  look="v2"
                  instructor={focusId === instructorId ? undefined : { id: focusId, name: focusInfo.name, phone: focusInfo.phone }}
                />
              </View>
            ) : headerActions ? (
              <View style={styles.headerActions}>
                {ownerMode ? null : <AvailabilityButton look="v2" />}
                <InboxBellButton look="v2" />
              </View>
            ) : null}
          </View>
          {/* Avviso d'errore in cima: condizionale come la card sotto, cresce in 250 ms (`GrowIn`). */}
          <GrowIn show={!initialLoading && !!error}>
            <Text style={styles.error}>{error}</Text>
          </GrowIn>
          {/* Card condizionale in cima (Tiziano 16/12/2026): niente skeleton. L'Agenda si disegna senza; se arriva e
              serve, il contenitore cresce in 250 ms, la griglia scende e la card entra in dissolvenza (`GrowIn`).
              Il margine sta DENTRO (sul contenitore comparirebbe di colpo). */}
          <GrowIn show={outOfAvailAppointments.length > 0 && !focusInfo}>
            <View style={hd.oob}>
            <RowCard
              icon={VITA_ART.campanella}
              title={`${outOfAvailCount} guid${outOfAvailCount === 1 ? 'a' : 'e'} fuori disponibilità`}
              subtitle="Spostale o tienile"
              onPress={() => {
                outOfAvailStore.set({
                  appointments: outOfAvailAppointments,
                  onChanged: () => { loadOutOfAvailability(); loadData(); },
                  onOpenGroupLesson: openGroupLessonManage,
                  // Piano 023 L: le proprie guide dicono «tuo orario»; quelle dei colleghi (e tutte, per il
                  // titolare puro) mostrano l'istruttore. Stesso `Instructor.name` dell'API delle guide.
                  viewerName: ownerMode || !instructorId ? null : scopeDirectory[instructorId]?.name ?? null,
                });
                router.push('/(tabs)/home/out-of-availability');
              }}
              testID="agenda-out-of-availability"
            />
            </View>
          </GrowIn>
          {/* Fase 7 (titolare): stessa card condizionale per le guide annullate il cui posto è ancora libero. */}
          <GrowIn show={cancelledCount > 0}>
            <View style={hd.oob}>
              <RowCard
                icon={VITA_ART.orologio}
                title={`${cancelledCount} guid${cancelledCount === 1 ? 'a annullata' : 'e annullate'} da sostituire`}
                subtitle={cancelledCount === 1 ? 'Riempi il posto o toglila' : 'Riempi i posti o toglile'}
                onPress={openCancelled}
                testID="agenda-cancelled"
              />
            </View>
          </GrowIn>
        </View>

        </Cascade>

        <Animated.View style={[{ flex: 1 }, scopeFadeStyle]}>
          {AGENDA_PANES.map((pane) => {
            const kept = keptPanes.includes(pane);
            if (pane !== activePane && pane !== leavingPane && !kept) return null;
            const state = pane === activePane ? 'active' : pane === leavingPane ? 'leaving' : 'hidden';
            return (
              <AgendaViewSlot
                key={pane}
                o={paneOpacity[AGENDA_PANES.indexOf(pane)]}
                state={state}
                entering={leavingPane !== null}
                // Giorno ↔ Settimana 220 ms come sempre; cambio d'ambito/istruttore 180 ms come i filtri (§2.5bis).
                duration={(pane === 'week' || pane === 'myday') && (leavingPane === 'week' || leavingPane === 'myday') ? 220 : 180}
                onEntered={paneSwapDone}
              >
                <PaneBody frozen={state !== 'active'}>{renderPane(pane)}</PaneBody>
              </AgendaViewSlot>
            );
          })}
        </Animated.View>
      </View>

      {/* ── FAB Menu (nascosto per il titolare: home in sola lettura;
           e mentre la CTA del blocco fantasma occupa il fondo schermo) ── */}
      {/* Mentre c'è la barra della bozza (o il fuoco) «Nuovo» sparisce in
          dissolvenza e ricompare allo stesso modo: mai due cose flottanti sovrapposte. */}
      {/* Piano 018 fase 3: per tutti (anche il titolare puro) su iOS le azioni vanno nel «+» della barra; su
          Android resta «Nuovo». Il titolare puro crea per un istruttore (le sue voci lo chiedono). */}
      <FabMenu
        hidden={ghostCtaActive || !!focusId}
        canBook={ownerMode || canInstructorBook}
        canGroupLesson={settings?.groupLessonsEnabled === true}
        myVehicle={ownerMode ? null : myVehicle}
        disabled={isPending}
        onBookLesson={ownerMode ? ownerBook : openNewBooking}
        onBlockSlot={ownerMode ? () => ownerBlock('generic') : openBlockDrawer}
        onTheoryLesson={ownerMode ? () => ownerBlock('theory') : openTheoryDrawer}
        onCreateExam={ownerMode ? ownerExam : openCreateExam}
        onCreateGroupLesson={ownerMode ? ownerGroup : openCreateGroupLesson}
        onSickLeave={ownerMode ? ownerSick : openSickLeaveDrawer}
      />

      {/* Screen-level scrub bubble (follows the finger during hold-to-book) */}
      <ScrubBubble />

      {/* ── Placeholder to keep old refs working ── */}
      {/* old content removed — timeline is above */}

      {/* ── Booking ── */}





    </View>
  );
};


const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const FabMenu = ({
  canBook,
  canGroupLesson,
  disabled,
  onBookLesson,
  onBlockSlot,
  onTheoryLesson,
  onCreateExam,
  onCreateGroupLesson,
  onSickLeave,
  myVehicle,
  hidden = false,
}: {
  hidden?: boolean;
  canBook: boolean;
  canGroupLesson: boolean;
  myVehicle: { name: string; color: string | null } | null;
  disabled: boolean;
  onBookLesson: () => void;
  onBlockSlot: () => void;
  onTheoryLesson: () => void;
  onCreateExam: () => void;
  onCreateGroupLesson: () => void;
  onSickLeave: () => void;
}) => {
  const router = useRouter();
  // «Nuovo» 24 pt sopra la tab bar, come il bottone fisso di Airbnb (misurato
  // sulle catture di Viaggi: 72 px a 3x fra il fondo del bottone e il bordo
  // della barra). Il contenitore arriva al fondo dello schermo.
  const fabBottom = useTabBarTopFromBottom() + FAB_GAP_ABOVE_TAB_BAR;
  const fabScale = useSharedValue(1);
  // Dissolvenza morbida (220 ms) quando la barra della bozza occupa il fondo.
  const fabShow = useSharedValue(hidden ? 0 : 1);
  useEffect(() => {
    fabShow.value = withTiming(hidden ? 0 : 1, { duration: 220, easing: Easing.bezier(0.25, 0.1, 0.25, 1), reduceMotion: ReduceMotion.Never });
  }, [hidden, fabShow]);
  const fabStyle = useAnimatedStyle(() => ({
    opacity: fabShow.value * (1 - ghostBarShown.value) * (disabled ? 0.5 : 1),
    transform: [{ scale: fabScale.value * (0.94 + 0.06 * fabShow.value * (1 - ghostBarShown.value)) }],
  }));

  // Seed the handlers, then open the native content-hugging formSheet route.
  const seed = useCallback(() => {
    homeAddSheetStore.set({
      canBook,
      canGroupLesson,
      onBook: onBookLesson,
      onBlock: onBlockSlot,
      onTheory: onTheoryLesson,
      onExam: onCreateExam,
      onGroupLesson: onCreateGroupLesson,
      onSick: onSickLeave,
      myVehicle,
    });
  }, [myVehicle, canBook, canGroupLesson, onBookLesson, onBlockSlot, onTheoryLesson, onCreateExam, onCreateGroupLesson, onSickLeave]);
  // iOS: il «+» staccato della tab bar (`TabPlusMenu`) lancia queste stesse azioni,
  // anche da un'altra tab: le azioni restano sempre a disposizione, aggiornate.
  useEffect(() => {
    seed();
  }, [seed]);
  const openMenu = useCallback(() => {
    seed();
    router.push('/(tabs)/home/add-action');
  }, [seed, router]);

  // Con il «+» nella tab bar (iOS) l'Agenda non ha il suo bottone «Nuovo».
  if (nativeTabPlus) return null;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
    <AnimatedPressable
      onPress={disabled || hidden ? undefined : openMenu}
      pointerEvents={hidden ? 'none' : 'auto'}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      onPressIn={() => { fabScale.value = withTiming(0.92, { duration: 90, reduceMotion: ReduceMotion.Never }); }}
      onPressOut={() => { fabScale.value = withTiming(1, { duration: 120, reduceMotion: ReduceMotion.Never }); }}
      entering={FadeIn.duration(160).reduceMotion(ReduceMotion.Never)}
      style={[styles.fab, { bottom: fabBottom }, fabStyle]}
      testID="agenda-fab"
      accessibilityRole="button"
      accessibilityLabel="Nuovo"
    >
      {/* Ombra e fondo su una vista interna ferma: sulla vista animata l'ombra si perdeva. */}
      <View style={[styles.fabFace, V2_SHADOW.fab]}>
        <Ionicons name="add" size={22} color="#FFFFFF" />
        <Text style={styles.fabTx}>Nuovo</Text>
      </View>
    </AnimatedPressable>
    </View>
  );
};

/** Distanza fra «Nuovo» e il bordo superiore della tab bar (Airbnb, 24 pt). */
const FAB_GAP_ABOVE_TAB_BAR = 24;
const LARGE_TITLE_H = 64;
// Max height for the in-sheet picker formsheets (instructor / location): hugs
// content for short lists, scrolls beyond this.


const AGENDA_PANES: AgendaPane[] = ['school', 'week', 'myday', 'focus'];
const SCHOOL_PANE_IDX = 0;

/**
 * Una vista dell'agenda nel cambio di vista: quella che arriva (`active`) sta sopra (fondo pieno) ed entra da
 * opacità 0 a 1; quella che se ne va (`leaving`) resta piena sotto finché l'altra non è arrivata; a fine corsa
 * diventa `hidden` (opacità 0, sotto, senza tocchi) se resta montata. Mai un fotogramma vuoto, mai due viste mezze
 * trasparenti.
 */
function AgendaViewSlot({
  state, entering, duration, onEntered, o, children,
}: {
  state: 'active' | 'leaving' | 'hidden';
  entering: boolean;
  duration: number;
  onEntered: () => void;
  /** L'opacità della vista, della schermata: il tocco su «La mia / Tutti» la muove dal thread della UI. */
  o: SharedValue<number>;
  children: React.ReactNode;
}) {
  // Al montaggio: piena se è già la vista attiva (senza cambio in corso), altrimenti trasparente.
  useState(() => {
    o.value = state === 'active' && !entering ? 1 : 0;
    return 0;
  });
  useEffect(() => {
    if (state === 'hidden') {
      o.value = 0;
      return;
    }
    if (state !== 'active') return;
    // Già piena (cambio rifatto a metà corsa: torna la vista che stava uscendo): niente da animare.
    if (o.value >= 1) { onEntered(); return; }
    o.value = withTiming(1, { duration, easing: SOFT, reduceMotion: ReduceMotion.Never }, (done) => {
      if (done) runOnJS(onEntered)();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View
      pointerEvents={state === 'active' ? 'auto' : 'none'}
      style={[StyleSheet.absoluteFill, styles.agendaSlot, { zIndex: state === 'active' ? 2 : state === 'leaving' ? 1 : 0 }, style]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Il contenuto di una vista che non è quella attiva (esce in dissolvenza o è nascosta) resta montato ma FERMO: non si
 * ridisegna (deve restare com'era mentre sfuma, e una griglia che non si vede non costa niente al tocco); torna a
 * seguire i dati appena ridiventa attiva.
 */
const PaneBody = React.memo(
  function PaneBody({ children }: { frozen: boolean; children: React.ReactNode }) {
    return <>{children}</>;
  },
  (_prev, next) => next.frozen,
);

const styles = StyleSheet.create({
  agendaSlot: { backgroundColor: V2.bg },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxl * 2 + spacing.md,
  },
  headerActions: { marginLeft: 'auto', flexDirection: 'row', gap: 12 },
  greetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  greetName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#929292',
    letterSpacing: 0.1,
  },

  /* ── Header ── */
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 4,
  },
  title: {
    ...typography.title,
    color: '#222222',
  },
  subtitle: {
    ...typography.body,
    color: '#6A6A6A',
    marginTop: 2,
  },

  /* ── Sticky blur header (Airbnb-style) ── */
  stickyHeader: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 20,
  },
  stickyHeaderBorder: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E8E8E8',
  },
  stickyHeaderRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  stickyHeaderTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#222222',
  },
  largeTitleWrap: {
    height: LARGE_TITLE_H,
    justifyContent: 'flex-end',
    paddingBottom: 2,
  },
  largeTitle: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: '#222222',
  },
  largeSub: {
    fontSize: 13,
    fontWeight: '500',
    color: '#6A6A6A',
    marginTop: 3,
  },

  /* ── Next Lesson Card (yellow gradient) ── */
  nextLessonShadow: {
    borderRadius: radii.lg,
    shadowColor: '#B45309',
    shadowOpacity: 0.35,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  nextLessonCard: {
    borderRadius: radii.lg,
    padding: 22,
    gap: 8,
    overflow: 'hidden',
  },
  nextLessonLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#FFFFFF',
    textTransform: 'uppercase',
    textShadowColor: 'rgba(120, 53, 0, 0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  nextLessonDateTime: {
    fontSize: 26,
    fontWeight: '700',
    color: '#FFFFFF',
    textShadowColor: 'rgba(120, 53, 0, 0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  nextLessonDetails: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.85)',
    textShadowColor: 'rgba(120, 53, 0, 0.25)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  nextLessonInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  nextLessonLiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: 'rgba(22, 163, 74, 0.15)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  nextLessonLiveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#16A34A',
  },
  nextLessonLiveBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803D',
    letterSpacing: 0.6,
  },
  nextLessonWaitingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  nextLessonWaitingText: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.8)',
    textShadowColor: 'rgba(120, 53, 0, 0.2)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  nextLessonStatusPill: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  nextLessonStatusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
    textShadowColor: 'rgba(120, 53, 0, 0.2)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  nextLessonNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  nextLessonNoteText: {
    fontSize: 13,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.7)',
    flex: 1,
    fontStyle: 'italic',
    textShadowColor: 'rgba(120, 53, 0, 0.2)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  nextLessonDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginVertical: 12,
  },
  nextLessonActions: {
    flexDirection: 'row',
    gap: 10,
  },
  nextLessonActionBtn: {
    flex: 1,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextLessonCheckIn: {
    backgroundColor: 'rgba(255,255,255,0.9)',
    shadowColor: 'rgba(120, 53, 0, 0.25)',
    shadowOpacity: 1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  nextLessonCheckInText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#16A34A',
  },
  nextLessonNoShow: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    shadowColor: 'rgba(120, 53, 0, 0.2)',
    shadowOpacity: 1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  nextLessonNoShowText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    textShadowColor: 'rgba(120, 53, 0, 0.25)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  nextLessonDetailLink: {
    alignSelf: 'center',
    paddingTop: 10,
    paddingBottom: 2,
  },
  nextLessonDetailLinkText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    textShadowColor: 'rgba(120, 53, 0, 0.25)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  nextLessonSkeleton: {
    backgroundColor: '#FEF9C3',
    paddingHorizontal: 22,
    paddingVertical: 24,
    gap: 12,
  },
  emptyLessonCard: {
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#FACC15',
    borderStyle: 'dashed',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    paddingHorizontal: spacing.lg,
    gap: 8,
  },
  emptyLessonImage: {
    width: 200,
    height: 125,
  },
  emptyLessonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#ACABB2',
    fontStyle: 'italic',
  },


  /* ── Calendar Section ── */
  calendarSection: {
    gap: spacing.sm,
    backgroundColor: '#F4F4F4',
    marginHorizontal: -spacing.lg,
    // leave ~16px of breathing room between the greeting eyebrow and the panel
    // (content container adds `gap: spacing.lg`; we cancel all but ~16px)
    marginTop: -spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  calendarMonthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  calendarMonthTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#222222',
    letterSpacing: -0.6,
    lineHeight: 26,
  },
  calendarMonthYear: {
    color: '#929292',
    fontWeight: '600',
  },
  calendarTodayChip: {
    height: 34,
    paddingHorizontal: 15,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#111111',
    shadowOpacity: 0.10,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  calendarTodayChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#222222',
  },
  calendarIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#111111',
    shadowOpacity: 0.10,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  dayPillsScroll: {
    // bleed to the full panel width so cells slide off the straight panel edge
    // instead of being clipped against the panel's inner padding
    marginHorizontal: -spacing.lg,
  },
  dayPillsRow: {
    gap: 10,
    // extra vertical room so the selected pill's drop shadow (radius 18, y+10)
    // isn't clipped by the horizontal ScrollView's bounds
    paddingTop: 12,
    paddingBottom: 26,
    paddingHorizontal: spacing.lg,
  },
  dayPill: {
    width: 58,
    height: 72,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  dayPillSelected: {
    backgroundColor: '#222222',
    borderWidth: 0,
    shadowColor: '#111111',
    shadowOpacity: 0.20,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  // Minimal style: inactive days are bare on the tonal panel (no fill, no border)
  dayPillUnselected: {
    backgroundColor: 'transparent',
  },
  // Today gets a soft tonal fill (not a ring) — lighter than the selected fill
  dayPillToday: {
    backgroundColor: '#EBEBEB',
  },
  dayPillWeekday: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  dayPillWeekdaySelected: {
    color: '#FFFFFF',
  },
  dayPillWeekdayUnselected: {
    color: '#929292',
  },
  dayPillWeekdayToday: {
    color: '#222222',
  },
  dayPillNumber: {
    fontSize: 20,
    fontWeight: '700',
  },
  dayPillNumberSelected: {
    color: '#FFFFFF',
  },
  dayPillNumberUnselected: {
    color: '#222222',
  },
  dayPillNumberToday: {
    color: '#222222',
  },

  dayPillDot: {
    position: 'absolute',
    bottom: 8,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#222222',
  },
  dayPillDotHighlight: {
    backgroundColor: '#FACC15',
  },
  // Exam / sick dots: absolute like the booking dot, so the weekday + number
  // stay vertically aligned across every day (inline dots used to push them up).
  dayPillExamDot: {
    backgroundColor: '#222222',
  },
  dayPillSickDot: {
    backgroundColor: '#C2410C',
  },
  dayPillFerieDot: {
    backgroundColor: '#0F766E',
  },
  dayPillTheoryDot: {
    backgroundColor: '#222222',
  },
  dayPillHoliday: {
    backgroundColor: '#FFF3DD',
  },
  dayPillWeekdayHoliday: {
    color: '#D97706',
  },
  dayPillNumberHoliday: {
    color: '#D97706',
  },
  dayPillHolidayDot: {
    position: 'absolute',
    bottom: 8,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D97706',
  },
  holidayBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 8,
  },
  holidayBannerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#DC2626',
  },
  holidayBannerSubtitle: {
    fontSize: 13,
    color: '#929292',
    marginTop: 2,
  },

  /* ── Agenda Section ── */
  agendaSection: {
    gap: spacing.sm,
  },
  agendaSectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#222222',
  },
  agendaList: {
    gap: spacing.sm,
  },
  agendaRowSkeleton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: 10,
  },
  agendaRow: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: '#DDDDDD',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 22,
    paddingVertical: 16,
    gap: spacing.xs,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  agendaRowPast: {
    opacity: 0.88,
  },
  agendaTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  agendaTime: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '700',
    color: '#222222',
    flex: 1,
  },
  agendaStudent: {
    fontSize: 14,
    lineHeight: 20,
    color: '#222222',
    fontWeight: '500',
  },
  agendaMeta: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
    color: '#6A6A6A',
  },
  empty: {
    ...typography.body,
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },


  /* ── State Tag ── */
  stateTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: spacing.xs,
  },
  stateTagLive: {
    backgroundColor: colors.positive,
  },
  stateTagConfirmed: {
    backgroundColor: colors.positive,
  },
  stateTagScheduled: {
    backgroundColor: '#F0F0F0',
  },
  stateTagPendingReview: {
    backgroundColor: '#FFF7ED',
  },
  stateTagText: {
    ...typography.caption,
    color: '#FFFFFF',
    fontWeight: '700',
    letterSpacing: 0,
    flexShrink: 0,
  },
  stateTagCompact: {
    marginTop: 0,
    marginBottom: 0,
    paddingVertical: 2,
    paddingHorizontal: spacing.xs,
  },
  stateTagTextCompact: {
    fontSize: 10,
  },
  stateTagTextScheduled: {
    color: '#222222',
  },
  sheetMoreBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F2F2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetSaveBtn: {
    backgroundColor: '#222222',
    minHeight: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#111111',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  sheetSaveText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* ── BottomSheet content styles ── */
  modalInfoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#ECECEC',
    padding: 16,
    gap: 4,
    shadowColor: '#111111',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  modalInfoBold: {
    fontSize: 16,
    fontWeight: '700',
    color: '#222222',
  },
  modalInfoName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#222222',
  },
  modalInfoPhone: {
    fontSize: 14,
    fontWeight: '600',
    color: '#222222',
    marginTop: 2,
  },
  studentContactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  contactCallBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#DDDDDD',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  contactWaBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#222222',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#111111',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 6,
  },
  contactWaText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  modalInfoSub: {
    fontSize: 13,
    color: '#929292',
  },
  modalSection: {
    gap: 4,
  },
  modalSectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#929292',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  /* ── Grouped detail list (istruttore + luogo) ── */
  detailGroupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#ECECEC',
    shadowColor: '#111111',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 64,
  },
  detailRowPressed: {
    opacity: 0.55,
  },
  detailRowIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#F0F0F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailRowBody: {
    flex: 1,
    gap: 2,
  },
  detailRowLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#929292',
  },
  detailRowValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#222222',
  },
  detailRowSub: {
    fontSize: 13,
    color: '#929292',
  },
  detailDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#ECECEC',
    marginLeft: 66,
  },
  pickerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F2F2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerAvatarActive: {
    backgroundColor: '#222222',
  },
  pickerName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#222222',
  },
  pickerNameActive: {
    fontWeight: '700',
  },
  /* ── Availability badge ── */
  availBadge: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  availBadgeNeutral: { backgroundColor: '#F2F2F2' },
  availBadgeNeutralText: { color: '#6A6A6A', fontSize: 13 },
  availBadgeOk: { backgroundColor: '#ECFDF5' },
  availBadgeOkText: { color: '#047857', fontSize: 13, fontWeight: '500' },
  availBadgeBad: { backgroundColor: '#FEF2F2' },
  availBadgeBadText: { color: '#B91C1C', fontSize: 13 },
  availBadgeWarn: { backgroundColor: '#FFFBEB' },
  availBadgeWarnText: { color: '#92400E', fontSize: 13 },
  modalBookingInfoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#ECECEC',
    padding: 16,
    gap: 4,
  },
  modalBookingInfoLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#CA8A04',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  modalBookingInfoMode: {
    fontSize: 15,
    fontWeight: '600',
    color: '#222222',
  },

  /* ── Sheet internals (kept for ScrollView sizing) ── */
  sheetContent: {
    gap: spacing.sm,
  },
  sheetScroll: {
    width: '100%',
  },
  scrollFadeHintTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 32,
    zIndex: 1,
  },
  scrollFadeHintBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 32,
  },
  sheetContentScroll: {
    gap: spacing.sm,
    paddingBottom: spacing.sm,
  },
  sheetMeta: {
    ...typography.body,
    color: colors.textSecondary,
  },
  sheetStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  sheetProgressSection: {
    gap: 6,
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: '#EEEDEB',
    borderRadius: 20,
    boxShadow: [
      { offsetX: 0, offsetY: 2, blurRadius: 6, spreadDistance: 0, color: 'rgba(0,0,0,0.12)', inset: true },
      { offsetX: 0, offsetY: 1, blurRadius: 2, spreadDistance: 0, color: 'rgba(0,0,0,0.06)', inset: true },
    ],
  },
  sheetProgressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sheetProgressLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: '#929292',
  },
  sheetProgressCount: {
    fontSize: 14,
    fontWeight: '700',
    color: '#222222',
  },
  sheetProgressBarBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#DDDDDD',
  },
  sheetProgressBarFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#222222',
  },
  sheetProgressHint: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6A6A6A',
  },
  lessonTypeBlock: {
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  lessonTypeTitle: {
    ...typography.body,
    color: colors.textPrimary,
  },
  lessonTypeList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  chipScroller: {
    flexDirection: 'row',
    gap: spacing.xs,
    paddingVertical: 1,
  },
  lessonTypeChip: {},
  notesBlock: {
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  notesTitle: {
    ...typography.body,
    color: colors.textPrimary,
  },
  notesInput: {
    minHeight: 110,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#ECECEC',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#222222',
    backgroundColor: '#F7F7F7',
    textAlignVertical: 'top',
    fontSize: 15,
    lineHeight: 22,
  },
  sheetFooterActions: {
    gap: spacing.sm,
    width: '100%',
  },
  datePickerPressable: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DDDDDD',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    gap: 2,
  },
  datePickerLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#929292',
    letterSpacing: 0.3,
  },
  datePickerValue: {
    fontSize: 15,
    fontWeight: '500',
    color: '#222222',
  },
  pickerRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  timePickerFieldWrap: {
    flex: 1,
  },
  timePickerField: {
    borderRadius: 14,
  },
  timePickerFieldPressed: {
    opacity: 0.8,
  },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(27,27,27, 0.3)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  pickerCard: {
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    padding: spacing.lg,
    gap: spacing.sm,
  },
  pickerTitle: {
    ...typography.subtitle,
    color: colors.textPrimary,
  },
  guidedSuggestionCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
    backgroundColor: '#FEF9C3',
    padding: 16,
    gap: spacing.xs,
  },
  guidedSuggestionTitle: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '700',
  },

  bookingStudentRow: {
    backgroundColor: '#F7F7F7',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bookingStudentName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#222222',
  },
  bookingStudentChange: {
    fontSize: 13,
    fontWeight: '700',
    color: '#222222',
  },

  actionHint: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  error: {
    ...typography.body,
    color: colors.destructive,
  },

  /* ── Next Lesson Banner ── */
  nextBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#ECECEC',
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 12,
    shadowColor: '#111111',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  nextBannerLive: {
    backgroundColor: '#F0F0F0',
    borderColor: '#DADADA',
  },
  nextBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  nextBannerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#222222',
  },
  nextBannerLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#222222',
  },
  nextBannerInfo: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6A6A6A',
    flex: 1,
    textAlign: 'right',
    marginLeft: 12,
  },

  /* ── Timeline ── */
  timelineSection: {
    gap: 0,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  timelineGridWrapper: {
    position: 'relative' as const,
  },
  emptyDayBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    marginBottom: 20,
    gap: 14,
    borderWidth: 1,
    borderColor: '#F2F2F2',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
    overflow: 'hidden',
  },
  emptyDayIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F0F0F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyDayTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#222222',
  },
  emptyDaySubtitle: {
    fontSize: 13,
    color: '#929292',
    marginTop: 2,
    lineHeight: 18,
  },

  /* ── Empty state (Fluent, centered) ── */
  dayEmpty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 },
  dayEmptyImg: { width: 76, height: 76, resizeMode: 'contain', marginBottom: 16 },
  dayEmptyTitle: { fontSize: 19, fontWeight: '700', color: '#222222', letterSpacing: -0.3 },
  dayEmptySub: { fontSize: 14, fontWeight: '500', color: '#929292', marginTop: 6, textAlign: 'center', lineHeight: 20, maxWidth: 280 },
  dayEmptyCta: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 20,
    paddingVertical: 13, paddingHorizontal: 22, borderRadius: 26,
    ...primaryCtaShadow,
  },
  dayEmptyCtaText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF', letterSpacing: -0.2 },

  /* ── Itinerary list (Airbnb-style day view) ── */
  itinerary: { marginBottom: 12 },
  itinRow: { flexDirection: 'row', alignItems: 'stretch' },
  itinRail: { width: 84, paddingTop: 16, alignItems: 'center', position: 'relative' },
  // Line linking the time pills, with a small gap above/below each pill.
  railLineTop: { position: 'absolute', left: 41, top: 0, height: 12, width: 2, backgroundColor: '#E8E8E8', borderRadius: 1 },
  railLineBottom: { position: 'absolute', left: 41, top: 46, bottom: -14, width: 2, backgroundColor: '#E8E8E8', borderRadius: 1 },
  railLineFull: { position: 'absolute', left: 41, top: 0, bottom: -14, width: 2, backgroundColor: '#E8E8E8', borderRadius: 1 },
  railPill: {
    minHeight: 26, minWidth: 52, paddingHorizontal: 9, justifyContent: 'center', alignItems: 'center',
    borderRadius: 13, backgroundColor: '#F0F0F0',
  },
  railPillMuted: { backgroundColor: '#F1F3F7' },
  railPillEndpoint: { backgroundColor: '#F1F3F7' },
  railPillNow: { backgroundColor: '#DCFCE7' },
  railPillText: { fontSize: 13, fontWeight: '700', color: '#222222', letterSpacing: -0.2, fontVariant: ['tabular-nums'] },
  railPillTextMuted: { color: '#929292' },
  railPillTextNow: { color: '#16A34A' },
  // Past portion of the rail is illuminated (green); future stays grey.
  lineLive: { backgroundColor: '#22C55E' },
  // In-progress lesson rail: start pill (light green) + current-time pill (solid green).
  itinRailNow: { width: 84, paddingTop: 16, alignItems: 'center', position: 'relative' },
  railFlowMid: { width: 2, height: 14, backgroundColor: '#22C55E', borderRadius: 1, marginVertical: 3 },
  railFlowFill: { width: 2, flex: 1, minHeight: 12, backgroundColor: '#E8E8E8', borderRadius: 1, marginTop: 3, marginBottom: -14 },
  railPillCurrent: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8 },
  railCurrentDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#16A34A' },
  // Current-time marker: a coloured dot centred on the rail line (left 41, w2 → centre 42),
  // green line above (past), grey below (future).
  itinNowRow: { flexDirection: 'row', height: 18 },
  railNowLineTop: { position: 'absolute', left: 41, top: 0, height: 9, width: 2, backgroundColor: '#22C55E', borderRadius: 1 },
  railNowLineBottom: { position: 'absolute', left: 41, top: 9, bottom: -14, width: 2, backgroundColor: '#E8E8E8', borderRadius: 1 },
  railNowDot: { position: 'absolute', left: 36, top: 3, width: 12, height: 12, borderRadius: 6, backgroundColor: '#16A34A', borderWidth: 2.5, borderColor: '#FFFFFF', zIndex: 3 },
  itinCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 14,
    marginBottom: 14,
    shadowColor: '#111111',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  // Active (in-progress) lesson: stays a 3D card — MORE elevated, never a flat outline.
  itinCardActive: { shadowOpacity: 0.16, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 7 },
  itinCardMuted: { backgroundColor: '#F7F8FA', shadowOpacity: 0, elevation: 0 },
  itinCardPressed: { opacity: 0.95, transform: [{ scale: 0.992 }] },
  // Exam card — student-app language (lavender surface + Fluent 3D icon), no right tag.
  examGroupCard: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#F7F7F7', borderRadius: 22, padding: 14, marginBottom: 14,
    shadowColor: '#8B5CF6', shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 4,
  },
  examGroupIcon: { width: 42, height: 42 },
  examGroupLabel: { fontSize: 12, fontWeight: '600', color: '#6D28D9' },
  examGroupTitle: { fontSize: 16, fontWeight: '600', color: '#4C1D95', letterSpacing: -0.2, marginTop: 2 },
  // Lezione teorica — sorella indaco della card esame (icona libri 3D).
  theoryItinCard: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#EFEDE8', borderRadius: 22, padding: 14, marginBottom: 14,
    shadowColor: '#111111', shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 4,
  },
  theoryItinIcon: { width: 42, height: 42 },
  theoryItinLabel: { fontSize: 12, fontWeight: '600', color: '#222222' },
  theoryItinTitle: { fontSize: 16, fontWeight: '600', color: '#222222', letterSpacing: -0.2, marginTop: 2 },
  // Group-lesson card — bigger than a normal lesson, teal accent, NO student name.
  groupLessonCard: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: '#ECFDF5', borderRadius: 22, paddingVertical: 20, paddingHorizontal: 16, marginBottom: 14,
    shadowColor: '#10B981', shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 4,
  },
  groupLessonCardMoto: { backgroundColor: '#FFEDD5', shadowColor: '#F97316' },
  groupLessonIcon: { width: 48, height: 48 },
  groupLessonLabel: { fontSize: 12.5, fontWeight: '600', color: '#0F766E' },
  groupLessonLabelMoto: { color: '#C2410C' },
  groupLessonTitle: { fontSize: 16, fontWeight: '600', color: '#115E59', letterSpacing: -0.2, marginTop: 2 },
  groupLessonTitleMoto: { color: '#9A3412' },
  // Chip tipo guida moto (birilli/strada) sulla card gruppo-moto della lista
  // itinerario — pill bianca, testo/icona arancio (REG-406).
  // REG-585: riga "condivisa con ..." sulla card della guida di gruppo.
  glSharedRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  glSharedText: { flex: 1, fontSize: 11.5, fontWeight: '600', color: '#047857' },
  glItinMotoChip: { flexDirection: 'row', alignItems: 'center', gap: 3, alignSelf: 'flex-start', marginTop: 5, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, backgroundColor: '#FFFFFF' },
  glItinMotoChipText: { fontSize: 10.5, fontWeight: '700', color: '#C2410C', letterSpacing: 0.2 },
  // Badge di tipo: stesso pill del web (bordo + fondo tenue + testo in tinta),
  // cosi' la card si riconosce a colpo d'occhio come di la'.
  typeBadge: {
    alignSelf: 'flex-start', marginTop: 6, borderWidth: 1, borderRadius: 999,
    paddingHorizontal: 8, paddingVertical: 2,
  },
  typeBadgeText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  badgeGroup: { borderColor: '#99F6E4', backgroundColor: 'rgba(153,246,228,0.6)' },
  badgeGroupText: { color: '#0F766E' },
  badgeMoto: { borderColor: '#FED7AA', backgroundColor: 'rgba(254,215,170,0.6)' },
  badgeMotoText: { color: '#C2410C' },
  badgeExam: { borderColor: '#E6E6E6', backgroundColor: 'rgba(221,214,254,0.6)' },
  badgeExamText: { color: '#6D28D9' },
  glSeats: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 9 },
  glSeat: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#0F766E' },
  glSeatEmpty: { backgroundColor: '#A7D8CE' },
  glSeatMoto: { backgroundColor: '#C2410C' },
  glSeatEmptyMoto: { backgroundColor: '#FCD9B8' },
  glSeatsText: { fontSize: 12, fontWeight: '500', color: '#0F766E', marginLeft: 4 },
  glSeatsTextMoto: { color: '#C2410C' },
  itinTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  itinAvatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#F0F0F0', alignItems: 'center', justifyContent: 'center' },
  itinAvatarText: { fontSize: 15, fontWeight: '700', color: '#222222' },
  itinName: { fontSize: 16, fontWeight: '700', color: '#222222', letterSpacing: -0.2 },
  itinMeta: { fontSize: 13, fontWeight: '500', color: '#929292', marginTop: 2 },
  itinStatusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, marginLeft: 8, flexShrink: 0 },
  itinStatusPillText: { fontSize: 11.5, fontWeight: '700', letterSpacing: 0.1 },
  itinActions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  itinRoadBtn: { minHeight: 46, marginTop: 10, borderRadius: 999, backgroundColor: '#222222', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  itinRoadIc: { width: 20, height: 20 },
  itinCar: { width: 52, height: 42 },
  itinStatusPillLive: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  itinLiveDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#E5484D' },
  itinRoadTx: { fontSize: 14.5, fontWeight: '600', color: '#FFFFFF' },
  itinActBtn: { flex: 1, minHeight: 46, paddingVertical: 11, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  itinActCheck: { backgroundColor: '#222222' },
  itinActCheckText: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },
  itinActNo: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: '#EBEBEB' },
  itinActNoText: { fontSize: 14, fontWeight: '600', color: '#6A6A6A' },
  itinGapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginLeft: 64,
    marginBottom: 14,
    marginTop: -4,
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E6E6EA',
    borderStyle: 'dashed',
  },
  itinGapText: { fontSize: 13, fontWeight: '600', color: '#9E9E9E' },
  itinGapAdd: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  itinGapAddText: { fontSize: 13, fontWeight: '700', color: '#222222' },
  itinFree: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 12, paddingHorizontal: 14, marginBottom: 14,
    borderRadius: 18, borderWidth: 1.5, borderColor: '#E6E6EA', borderStyle: 'dashed',
    backgroundColor: 'transparent',
  },
  itinFreeAdd: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#F0F0F0', alignItems: 'center', justifyContent: 'center' },
  itinFreeTitle: { fontSize: 14, fontWeight: '700', color: '#222222', letterSpacing: -0.1 },
  itinFreeSub: { fontSize: 12, fontWeight: '500', color: '#9E9E9E', marginTop: 1 },
  itinMarkerBody: { flex: 1, paddingTop: 22, marginBottom: 14 },
  itinMarkerText: { fontSize: 13, fontWeight: '700', color: '#595959', letterSpacing: 0.1 },
  dayEmptyInline: { fontSize: 13, fontWeight: '500', color: '#9E9E9E', textAlign: 'center', marginTop: 4, marginBottom: 16, paddingHorizontal: 24, lineHeight: 18 },
  itinNowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 22, marginBottom: 14 },
  itinNowLine: { flex: 1, height: 1.5, backgroundColor: '#C13515', opacity: 0.45 },
  itinNowLabel: { fontSize: 11, fontWeight: '700', color: '#C13515' },
  hourLabel: {
    width: 46,
    fontSize: 12,
    fontWeight: '500',
    color: '#929292',
    marginTop: -7,
  },
  timelineSlotArea: {
    flex: 1,
    paddingLeft: 14,
    position: 'relative' as const,
    overflow: 'visible',
  },
  timelineSlotUnavailable: {
    borderLeftWidth: 1,
    borderLeftColor: '#DDDDDD',
    borderStyle: 'dashed' as const,
  },
  unavailableLabelWrap: {
    position: 'absolute' as const,
    top: 0,
    left: 14,
    right: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  unavailableLabel: {
    fontSize: 13,
    fontStyle: 'italic' as const,
    fontWeight: '500' as const,
    color: '#C4C4C4',
    letterSpacing: 0.3,
  },
  emptyHourLine: {
    height: 1,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F2',
    borderStyle: 'dashed',
    marginTop: 12,
    flex: 1,
  },
  timelineBlock: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderColor: '#F2F2F2',
    shadowColor: '#6A6A6A',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    overflow: 'hidden' as const,
  },
  timelineBlockActive: {
    backgroundColor: '#F4F4F4',
    borderLeftWidth: 5,
    borderLeftColor: '#222222',
    borderColor: '#D9D9D9',
    shadowColor: '#111111',
    shadowOpacity: 0.15,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  timelineBlockHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  timelineBlockTime: {
    fontSize: 14,
    fontWeight: '700',
    color: '#222222',
    letterSpacing: -0.2,
  },
  timelineBlockStudent: {
    fontSize: 14,
    fontWeight: '600',
    color: '#444444',
  },
  timelineBlockMeta: {
    fontSize: 12,
    fontWeight: '500',
    color: '#929292',
  },
  timelineActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  timelineActionBtn: {
    flex: 1,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineCheckIn: {
    backgroundColor: '#16A34A',
    shadowColor: '#16A34A',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  timelineCheckInText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  timelineNoShow: {
    backgroundColor: '#F2F2F2',
  },
  timelineNoShowText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#6A6A6A',
  },
  timelineNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
  },
  timelineNoteText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#929292',
    fontStyle: 'italic',
    flex: 1,
  },
  timelineWaiting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#F7F7F7',
    borderRadius: 10,
  },
  timelineWaitingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#929292',
  },
  timelineSkeletonCard: {
    gap: spacing.xs,
  },

  /* ── NOW Line ── */
  nowLineOverlay: {
    position: 'absolute',
    left: -6,
    right: -8,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 20,
  },
  nowDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#C13515',
    marginLeft: -6,
    shadowColor: '#C13515',
    shadowOpacity: 0.4,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  nowLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#C13515',
    opacity: 0.7,
  },
  nowLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#C13515',
    marginLeft: 6,
  },

  /* ── FAB ── */
  // «Nuovo» (tavola 31): capsula nera al centro sopra la tab bar, come il
  // bottone «Mappa» di Airbnb: alta 48, «+» e parola bianchi 15/600.
  fab: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 52,
  },
  fabFace: {
    height: 48,
    paddingLeft: 16,
    paddingRight: 20,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: V2.ink,
  },
  fabTx: { fontSize: 15, lineHeight: 20, fontWeight: '600', color: '#FFFFFF' },
});


/* Testata dell'Agenda — design system v2 (fase 6, 12/12/2026): titolo 32
 * bold con la riga grigia sotto, tondi grigi da 40 a destra, segmentato v2,
 * avvisi come righe-card di Viaggi. Margine 24 come Airbnb. La griglia resta. */
const hd = StyleSheet.create({
  // Tavola 31: capsule in alto, poi «mese ⌄» 26/600 a sinistra e i tondi da 40
  // a destra; margini 24 (a destra 12, come i cerchi di Airbnb Host).
  // Sopra l'agenda (zIndex): le viste Giorno/Settimana hanno fondo pieno per la dissolvenza incrociata e,
  // essendo dopo, coprivano l'ombra della card avviso, tagliata a filo della striscia dei giorni (14/12/2026).
  wrap: { paddingLeft: V2_GUTTER, paddingRight: 12, paddingTop: 6, zIndex: 2 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  topAfter: { marginTop: 6 },
  titles: { flex: 1, minWidth: 0 },
  focusBar: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  focusWho: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  // Anteprima A: nome 16/500 accanto al volto piatto da 32.
  focusName: { fontFamily: V2_FONT.medium, fontSize: 16, lineHeight: 20, color: V2.ink, letterSpacing: -0.2 },
  oob: { marginTop: 8, marginRight: 12, marginBottom: 4 },
  note: { paddingHorizontal: V2_GUTTER, paddingTop: 2, paddingBottom: 10 },
  noteText: { ...V2_TYPE.meta, color: V2.ink },
  // Stato vuoto a pagina bianca, centrato un filo sopra il mezzo (come gli stati vuoti di Allievi e Guide).
  noProfile: { flex: 1, backgroundColor: '#FFFFFF', justifyContent: 'center', paddingBottom: 80 },
});
