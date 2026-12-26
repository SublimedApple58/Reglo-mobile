import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Alert } from 'react-native';
import { useSession } from '../context/SessionContext';
import { useAutoscuolaSettings } from '../hooks/queries/useAutoscuolaSettings';
import { queryKeys } from '../hooks/queries/queryKeys';
import { regloApi } from '../services/regloApi';
import { optionsPickerStore, type OptionItem } from '../stores/optionsPickerStore';
import type { AutoscuolaSettings, StudentBookingExceptions } from '../types/regloApi';

/**
 * Impostazioni dell'autoscuola per il titolare (piano titolare/001 fase 1).
 *
 * Stessi campi di Impostazioni › Prenotazioni, Promemoria, Tipi di guida e
 * Festività della web app, letti e scritti con `GET/PATCH /api/autoscuole/settings`
 * (le stesse regole del server: chi non è titolare riceve 403).
 *
 * Come il web, ogni scelta si salva da sola, un campo alla volta: l'interruttore
 * si muove subito, il valore vero è quello che rimanda il server; se il server
 * rifiuta si torna al valore di prima con un avviso nativo.
 */

export type MessageChannel = 'push' | 'whatsapp' | 'email';

export type MessageChannelKey =
  | 'appointment_reminder_student'
  | 'morning_reminder_student'
  | 'day_before_reminder_student'
  | 'two_days_before_reminder_student'
  | 'appointment_created'
  | 'appointment_cancelled'
  | 'appointment_rescheduled'
  | 'appointment_location_changed'
  | 'exam_scheduled'
  | 'appointment_reminder_instructor'
  | 'appointment_rescheduled_instructor'
  | 'appointment_cancelled_instructor'
  | 'weekly_absence'
  | 'student_booked';

export type LessonPolicyType = 'manovre' | 'urbano' | 'extraurbano' | 'notturna' | 'autostrada' | 'parcheggio' | 'altro';
export type LessonTypeConstraint = { daysOfWeek: number[]; startMinutes: number; endMinutes: number };
export type PathBucket = 'moto' | 'auto' | 'pro';

/** I campi in più che la web app legge e scrive (il server li manda già tutti nel GET). */
export type SchoolSettings = Omit<AutoscuolaSettings, 'appBookingActors'> & {
  appBookingActors?: string;
  bookingMinStartDate?: string | null;
  studentReminderMorningEnabled?: boolean;
  studentReminderMorningTime?: string;
  studentReminderDayBeforeEnabled?: boolean;
  studentReminderDayBeforeTime?: string;
  /** REG-1003: spento di default, ora di default 19:00. */
  studentReminderTwoDaysBeforeEnabled?: boolean;
  studentReminderTwoDaysBeforeTime?: string;
  instructorReminderEnabled?: boolean;
  messageChannels?: Partial<Record<MessageChannelKey, string[]>>;
  /** Nel PATCH si chiama `channelsByMessage`. */
  channelsByMessage?: Partial<Record<MessageChannelKey, MessageChannel[]>>;
  whatsappReadyByMessage?: Partial<Record<MessageChannelKey, boolean>>;
  roundedHoursOnly?: boolean;
  appBookingActorsByPath?: Partial<Record<PathBucket, string>>;
  studentBookingExceptions?: StudentBookingExceptions;
  studentBookingExceptionsByPath?: Partial<Record<PathBucket, StudentBookingExceptions>>;
  bookingCutoffEnabled?: boolean;
  bookingCutoffTime?: string;
  lessonBufferEnabled?: boolean;
  lessonBufferMinutes?: number;
  emptySlotNotificationEnabled?: boolean;
  emptySlotNotificationTimes?: string[];
  weeklyBookingLimitEnabled?: boolean;
  weeklyBookingLimit?: number;
  weeklyBookingLimitMinutes?: number;
  weeklyLimitCountsGroupLessons?: boolean;
  autoBookingBlockEnabled?: boolean;
  autoBookingBlockThreshold?: number;
  autoBookingBlockThresholdMinutes?: number;
  examPriorityEnabled?: boolean;
  examPriorityDaysBeforeExam?: number;
  examPriorityBlockNonExam?: boolean;
  examPriorityPausedUntil?: string | null;
  restrictedTimeRangeEnabled?: boolean;
  restrictedTimeRangeStart?: string;
  restrictedTimeRangeEnd?: string;
  instructorPreferenceEnabled?: boolean;
  nationalHolidaysEnabled?: boolean;
  nationalHolidaysDisabled?: string[];
  groupLessonsDiscoveryEnabled?: boolean;
  motoGroupExactCategoryOnly?: boolean;
  lessonRequiredTypes?: LessonPolicyType[];
  lessonTypeConstraints?: Partial<Record<LessonPolicyType, LessonTypeConstraint | null>>;
  roadPlanEnabled?: boolean;
  roadPlanAlertsEnabled?: boolean;
  roadEarlyKeepDuration?: boolean;
};

export type SchoolSettingsPatch = Partial<SchoolSettings>;

export const errorText = (err: unknown, fallback = 'Non è stato possibile salvare. Riprova.') =>
  err instanceof Error && err.message ? err.message : fallback;

/** Le impostazioni dalla cache persistita (subito), aggiornate in silenzio. */
export function useSchoolSettings() {
  const q = useAutoscuolaSettings();
  return { settings: q.data as SchoolSettings | undefined, refetch: q.refetch, pending: !q.data };
}

/**
 * Salva un pezzo di impostazioni. Aggiorna subito la cache (la riga cambia nel
 * fotogramma del tocco), poi il server; su errore rimette il valore di prima e
 * lo dice con un avviso nativo. Ritorna `true` se il server ha accettato.
 */
export function useSaveSchoolSettings() {
  const qc = useQueryClient();
  const { activeCompanyId } = useSession();
  return useCallback(
    async (patch: SchoolSettingsPatch): Promise<boolean> => {
      const key = queryKeys.autoscuolaSettings(activeCompanyId);
      const prev = qc.getQueryData<SchoolSettings>(key);
      const local: SchoolSettingsPatch = { ...patch };
      // Il GET dice `messageChannels`, il PATCH vuole `channelsByMessage`: la cache segue il GET.
      if (patch.channelsByMessage) {
        local.messageChannels = { ...(prev?.messageChannels ?? {}), ...patch.channelsByMessage };
        delete local.channelsByMessage;
      }
      if (prev) qc.setQueryData(key, { ...prev, ...local });
      try {
        const next = await regloApi.updateAutoscuolaSettings(patch as Partial<AutoscuolaSettings>);
        const merged = { ...(prev ?? {}), ...local, ...(next && typeof next === 'object' ? next : {}) };
        qc.setQueryData(key, merged);
        return true;
      } catch (err) {
        if (prev) qc.setQueryData(key, prev);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        Alert.alert('Non salvato', errorText(err));
        return false;
      }
    },
    [qc, activeCompanyId],
  );
}

/**
 * Apre il foglio di scelta (un valore) della tab «Tu». La scelta si applica al
 * tocco e il foglio si chiude da solo (`OptionsPickerSheetV2`).
 */
export function usePickOne() {
  const router = useRouter();
  return useCallback(
    (input: { title: string; hint?: string; options: OptionItem[]; selected: string | null; onPick: (value: string) => void }) => {
      optionsPickerStore.set({
        title: input.title,
        hint: input.hint ?? null,
        options: input.options,
        selected: input.selected ? [input.selected] : [],
        multi: false,
        look: 'v2',
        onConfirm: (values) => {
          if (values[0] && values[0] !== input.selected) input.onPick(values[0]);
        },
      });
      router.push((input.options.length > 7 ? '/(tabs)/more/select-options-long' : '/(tabs)/more/select-options') as never);
    },
    [router],
  );
}

/** Più valori insieme (durate prenotabili, orari): CTA «Conferma». */
export function usePickMany() {
  const router = useRouter();
  return useCallback(
    (input: { title: string; hint?: string; options: OptionItem[]; selected: string[]; footnote?: string; onPick: (values: string[]) => void }) => {
      optionsPickerStore.set({
        title: input.title,
        hint: input.hint ?? null,
        options: input.options,
        selected: input.selected,
        multi: true,
        look: 'v2',
        confirmLabel: 'Salva',
        footnote: input.footnote ?? null,
        onConfirm: (values) => input.onPick(values),
      });
      router.push((input.options.length > 7 ? '/(tabs)/more/select-options-long' : '/(tabs)/more/select-options') as never);
    },
    [router],
  );
}

// ── Valori e testi (gli stessi del web) ─────────────────────────────────────

export const AVAILABILITY_WEEK_OPTIONS = [1, 2, 3, 4, 5, 6, 8, 10, 12];
export const BOOKABLE_DURATIONS = [30, 45, 50, 60, 90, 120];
export const REMINDER_MINUTES = [15, 20, 30, 60, 120];
export const PAYMENT_CUTOFF_HOURS = [1, 2, 4, 6, 12, 24, 48, 50, 72] as const;
export const BUFFER_MINUTES = [5, 10, 15, 20, 25, 30, 40, 45, 60];

/** «12:00», «12:30» … dalle `from` alle `to` ogni `step` minuti. */
export function timeSteps(from: string, to: string, step: number) {
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const out: string[] = [];
  for (let m = toMin(from); m <= toMin(to); m += step) {
    out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  }
  return out;
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** «1 h», «1 h 30», «30 min» (le guide contate a tempo). */
export function formatDriving(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m}` : `${h} ${h === 1 ? 'ora' : 'ore'}`;
}

// ── Prenotazione degli allievi dall'app (stessa logica del web) ─────────────

export type BookingMode = 'open' | 'exceptions' | 'closed';
export type BookingChoice = BookingMode | 'per_path';

export const PATH_BUCKETS: Array<{ key: PathBucket; label: string; cats: string }> = [
  { key: 'auto', label: 'Percorso auto', cats: 'B · BE · AM quadr. · B1' },
  { key: 'moto', label: 'Percorso moto', cats: 'AM · A1 · A2 · A' },
  { key: 'pro', label: 'Percorso professionali', cats: 'C · CE · D · DE' },
];

export const MODE_OPTIONS: Array<{ value: BookingMode; label: string; sub: string; short: string }> = [
  { value: 'open', label: 'Attiva per gli allievi', sub: 'Gli allievi prenotano quando vogliono.', short: 'attiva' },
  { value: 'exceptions', label: 'Solo eccezioni', sub: 'Gli allievi prenotano solo nei casi che scegli.', short: 'solo eccezioni' },
  { value: 'closed', label: 'Disattivata', sub: 'Le guide le fissano istruttori e segreteria.', short: 'disattivata' },
];

export const EXCEPTION_ROWS: Array<{ key: 'slotFill' | 'groupSeats' | 'lastMinute'; title: string; description: string }> = [
  { key: 'slotFill', title: 'Slot liberato da un annullamento', description: 'Gli altri allievi ricevono una notifica: il primo che conferma prende il posto.' },
  { key: 'groupSeats', title: 'Posti liberi nei gruppi', description: 'Chi partecipa alle guide di gruppo può prendere un posto che si libera.' },
  { key: 'lastMinute', title: 'Ultimo minuto', description: 'Gli allievi prenotano da soli i posti ancora vuoti nelle prossime ore.' },
];

export const INSTRUCTOR_MODE_TEXT: Record<string, string> = {
  manual_full: 'Manuale totale',
  manual_engine: 'Manuale con il motore degli annullamenti',
};

export const EXCEPTIONS_OFF: StudentBookingExceptions = {
  enabled: false,
  slotFill: false,
  groupSeats: false,
  lastMinute: false,
  lastMinuteHours: 3,
};

export type BookingValue = {
  appBookingActors: string;
  appBookingActorsByPath: Partial<Record<PathBucket, string>>;
  studentBookingExceptions: StudentBookingExceptions;
  studentBookingExceptionsByPath: Partial<Record<PathBucket, StudentBookingExceptions>>;
};

export const bookingValueOf = (s: SchoolSettings | undefined): BookingValue => ({
  appBookingActors: s?.appBookingActors ?? 'students',
  appBookingActorsByPath: s?.appBookingActorsByPath ?? {},
  studentBookingExceptions: s?.studentBookingExceptions ?? EXCEPTIONS_OFF,
  studentBookingExceptionsByPath: s?.studentBookingExceptionsByPath ?? {},
});

const hasAny = (ex: StudentBookingExceptions) => ex.slotFill || ex.groupSeats || ex.lastMinute;

export const modeOf = (actors: string | undefined, ex: StudentBookingExceptions): BookingMode => {
  if (actors !== 'instructors') return 'open';
  return ex.enabled && hasAny(ex) ? 'exceptions' : 'closed';
};

/** Passa a «Solo eccezioni» senza lasciare l'elenco vuoto (sarebbe «Disattivata»). */
export const toExceptions = (ex: StudentBookingExceptions): StudentBookingExceptions => ({
  ...ex,
  enabled: true,
  slotFill: ex.slotFill || (!ex.groupSeats && !ex.lastMinute),
});

export function bookingState(value: BookingValue) {
  const byPath = value.appBookingActorsByPath;
  const perPath = Boolean(byPath.moto || byPath.auto || byPath.pro);
  const defaultMode = modeOf(value.appBookingActors, value.studentBookingExceptions);
  const bucketActors = (key: PathBucket) => byPath[key] ?? value.appBookingActors;
  const bucketExceptions = (key: PathBucket) => value.studentBookingExceptionsByPath[key] ?? value.studentBookingExceptions;
  const bucketMode = (key: PathBucket) => modeOf(bucketActors(key), bucketExceptions(key));
  const openActors = perPath
    ? PATH_BUCKETS.filter((b) => bucketMode(b.key) === 'open').map((b) => bucketActors(b.key))
    : defaultMode === 'open'
      ? [value.appBookingActors]
      : [];
  const instructorsToo = openActors.length > 0 && openActors.every((a) => a === 'both');
  const openValue = instructorsToo || (openActors.length === 0 && value.appBookingActors !== 'students') ? 'both' : 'students';
  const applyMode = (mode: BookingMode, ex: StudentBookingExceptions) => {
    if (mode === 'open') return { actors: openValue, exceptions: ex };
    if (mode === 'exceptions') return { actors: 'instructors', exceptions: toExceptions(ex) };
    return { actors: 'instructors', exceptions: { ...ex, enabled: false } };
  };
  const setBucket = (key: PathBucket, actors: string, exceptions: StudentBookingExceptions): BookingValue => ({
    ...value,
    appBookingActorsByPath: { ...byPath, [key]: actors },
    studentBookingExceptionsByPath: { ...value.studentBookingExceptionsByPath, [key]: exceptions },
  });
  const choice: BookingChoice = perPath ? 'per_path' : defaultMode;
  return { byPath, perPath, defaultMode, choice, bucketActors, bucketExceptions, bucketMode, openActors, instructorsToo, applyMode, setBucket };
}

export function chooseBooking(value: BookingValue, v: BookingChoice): BookingValue {
  if (v === 'per_path') {
    const ex = value.studentBookingExceptions;
    return {
      ...value,
      appBookingActorsByPath: { moto: value.appBookingActors, auto: value.appBookingActors, pro: value.appBookingActors },
      studentBookingExceptionsByPath: { moto: ex, auto: ex, pro: ex },
    };
  }
  const next = bookingState(value).applyMode(v, value.studentBookingExceptions);
  return { appBookingActors: next.actors, studentBookingExceptions: next.exceptions, appBookingActorsByPath: {}, studentBookingExceptionsByPath: {} };
}

export function withInstructorsToo(value: BookingValue, on: boolean): BookingValue {
  const st = bookingState(value);
  const actors = on ? 'both' : 'students';
  if (!st.perPath) return { ...value, appBookingActors: actors };
  const next = { ...st.byPath };
  for (const b of PATH_BUCKETS) if (st.bucketMode(b.key) === 'open') next[b.key] = actors;
  return { ...value, appBookingActorsByPath: next };
}

const exceptionsText = (ex: StudentBookingExceptions) =>
  [
    ex.slotFill && 'slot liberati',
    ex.groupSeats && 'posti nei gruppi',
    ex.lastMinute && `ultimo minuto (${ex.lastMinuteHours === 1 ? '1 ora' : `${ex.lastMinuteHours} ore`})`,
  ]
    .filter(Boolean)
    .join(', ');

export function bookingSummary(value: BookingValue): string {
  const st = bookingState(value);
  if (st.perPath) {
    return PATH_BUCKETS.map((b) => `${b.label.replace('Percorso ', '')} ${MODE_OPTIONS.find((m) => m.value === st.bucketMode(b.key))?.short}`)
      .map((t) => t.charAt(0).toUpperCase() + t.slice(1))
      .join(' · ');
  }
  if (st.defaultMode === 'open') return 'Attiva: gli allievi prenotano quando vogliono';
  if (st.defaultMode === 'exceptions') return `Solo eccezioni: ${exceptionsText(value.studentBookingExceptions)}`;
  return 'Disattivata: le guide le fissano istruttori e segreteria';
}

// ── Festività nazionali (stesso elenco del web) ─────────────────────────────

export const NATIONAL_HOLIDAYS: Array<{ id: string; label: string; month?: number; day?: number; easterOffset?: number }> = [
  { id: 'capodanno', label: 'Capodanno', month: 1, day: 1 },
  { id: 'epifania', label: 'Epifania', month: 1, day: 6 },
  { id: 'pasqua', label: 'Pasqua', easterOffset: 0 },
  { id: 'pasquetta', label: "Lunedì dell'Angelo", easterOffset: 1 },
  { id: 'liberazione', label: 'Festa della Liberazione', month: 4, day: 25 },
  { id: 'lavoro', label: 'Festa del Lavoro', month: 5, day: 1 },
  { id: 'repubblica', label: 'Festa della Repubblica', month: 6, day: 2 },
  { id: 'ferragosto', label: 'Ferragosto', month: 8, day: 15 },
  { id: 'ognissanti', label: 'Ognissanti', month: 11, day: 1 },
  { id: 'immacolata', label: 'Immacolata Concezione', month: 12, day: 8 },
  { id: 'natale', label: 'Natale', month: 12, day: 25 },
  { id: 'stefano', label: 'Santo Stefano', month: 12, day: 26 },
];

/** Pasqua gregoriana (Meeus/Butcher). */
function easter(year: number) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

export function holidayDate(h: (typeof NATIONAL_HOLIDAYS)[number], year: number): Date {
  if (h.easterOffset != null) {
    const d = easter(year);
    d.setDate(d.getDate() + h.easterOffset);
    return d;
  }
  return new Date(year, (h.month ?? 1) - 1, h.day ?? 1);
}

export const dayLong = (d: Date) => d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
export const isoOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fromIso = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
};
