import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { AppState } from 'react-native';

/**
 * REG-842 — richiesta di recensione NATIVA sugli store (iOS
 * SKStoreReviewController, Android Google Play In-App Review) con
 * `expo-store-review`. Nessuna interfaccia nostra prima del popup.
 *
 * Quando (solo momenti positivi, mai sopra un foglio aperto):
 * - allievo, `student_lessons`: chiude il foglio di una guida «Presente» e ha
 *   almeno {@link STUDENT_MIN_COMPLETED} guide completate;
 * - allievo, `exam_passed`: la PRIMA volta che vede la schermata «patentato»
 *   (anche se è la home all'apertura: Tiziano 08/12/2026), dopo qualche
 *   secondo. Una volta sola in assoluto, anche se i limiti la bloccano;
 * - istruttore, `instructor_lesson`: alla {@link INSTRUCTOR_MIN_CLOSED}ª guida
 *   chiusa bene su questo telefono (Presente col «Salva» del foglio guida, o
 *   pagellino salvato da Road).
 *
 * Regole nostre, oltre a quelle del sistema (iOS 3 popup in 365 giorni,
 * Android quota non pubblica; l'app non sa mai se il popup è comparso, per
 * questo contiamo le RICHIESTE): almeno {@link MIN_INTERVAL_MS} tra due
 * richieste (tranne `exam_passed`), al massimo {@link MAX_REQUESTS} per
 * telefono, poi basta.
 *
 * Il modulo nativo si carica con `requireOptionalNativeModule`: sui binari
 * senza il modulo (runtime 2.4.2 e prima, se questo codice ci arrivasse via
 * OTA) è `null` e tutto diventa un no-op invece di un crash all'avvio. Non
 * passiamo dal JS di `expo-store-review`: il suo `requestReview()`, senza
 * modulo, aprirebbe la pagina dello store (fuori dall'app). Per lo stesso
 * motivo in `app.json` NON ci sono `ios.appStoreUrl` / `android.playStoreUrl`.
 */

type NativeStoreReview = {
  isAvailableAsync?: () => Promise<boolean>;
  requestReview?: () => Promise<void>;
};

export type StoreReviewTrigger = 'student_lessons' | 'exam_passed' | 'instructor_lesson';

const KEY = 'storeReview.v1';
export const STUDENT_MIN_COMPLETED = 3;
export const INSTRUCTOR_MIN_CLOSED = 10;
const MIN_INTERVAL_MS = 120 * 24 * 60 * 60 * 1000;
const MAX_REQUESTS = 3;
/** Pausa dopo la chiusura di un foglio: il popup non deve salirgli sopra. */
const AFTER_SHEET_MS = 1000;
/** Sulla schermata «patentato»: il tempo di leggerla. */
const EXAM_PASSED_DELAY_MS = 4000;
/** Guide già contate (anti doppio conteggio Presente + pagellino). */
const KEEP_COUNTED = 30;

type State = {
  requests: number;
  lastRequestedAt: number | null;
  examPassedAsked: boolean;
  instructorClosed: number;
  countedLessons: string[];
};

const EMPTY: State = { requests: 0, lastRequestedAt: null, examPassedAsked: false, instructorClosed: 0, countedLessons: [] };

let state: State = { ...EMPTY };
/** Un evento non si richiede due volte nella stessa sessione. */
const askedThisSession = new Set<StoreReviewTrigger>();
let timer: ReturnType<typeof setTimeout> | null = null;

const ready: Promise<void> = AsyncStorage.getItem(KEY)
  .then((raw) => {
    const saved = raw ? (JSON.parse(raw) as Partial<State> | null) : null;
    if (!saved || typeof saved !== 'object') return;
    state = {
      requests: typeof saved.requests === 'number' ? saved.requests : 0,
      lastRequestedAt: typeof saved.lastRequestedAt === 'number' ? saved.lastRequestedAt : null,
      examPassedAsked: saved.examPassedAsked === true,
      instructorClosed: typeof saved.instructorClosed === 'number' ? saved.instructorClosed : 0,
      countedLessons: Array.isArray(saved.countedLessons)
        ? saved.countedLessons.filter((x): x is string => typeof x === 'string').slice(-KEEP_COUNTED)
        : [],
    };
  })
  .catch(() => undefined);

const persist = () => {
  AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => undefined);
};

let nativeModule: NativeStoreReview | null | undefined;
const native = (): NativeStoreReview | null => {
  if (nativeModule === undefined) {
    try {
      nativeModule = requireOptionalNativeModule<NativeStoreReview>('ExpoStoreReview');
    } catch {
      nativeModule = null;
    }
  }
  return nativeModule;
};

/**
 * L'esame superato è il momento migliore (Tiziano 08/12/2026): per
 * `exam_passed` NON vale l'intervallo dei 120 giorni, valgono solo il massimo
 * di richieste e la regola del una volta sola.
 */
const withinLimits = (trigger: StoreReviewTrigger) =>
  state.requests < MAX_REQUESTS &&
  (trigger === 'exam_passed' ||
    state.lastRequestedAt == null ||
    Date.now() - state.lastRequestedAt >= MIN_INTERVAL_MS);

async function request(trigger: StoreReviewTrigger): Promise<void> {
  await ready;
  if (trigger === 'exam_passed') {
    // Vale solo la PRIMA visione della schermata «patentato» (rimasta a
    // schermo per tutta la pausa): anche se i limiti la bloccano, non si riprova.
    if (state.examPassedAsked) return;
    state = { ...state, examPassedAsked: true };
    persist();
  }
  if (askedThisSession.has(trigger) || !withinLimits(trigger)) return;
  if (AppState.currentState !== 'active') return;
  const mod = native();
  if (!mod?.isAvailableAsync || !mod.requestReview) return;
  let available = false;
  try {
    // iOS: falso su TestFlight. Android: falso senza Play Store.
    available = await mod.isAvailableAsync();
  } catch {
    available = false;
  }
  if (!available || AppState.currentState !== 'active') return;
  // Si segna PRIMA: se il sistema non mostra niente, la richiesta conta lo stesso.
  askedThisSession.add(trigger);
  state = {
    ...state,
    requests: state.requests + 1,
    lastRequestedAt: Date.now(),
  };
  persist();
  try {
    await mod.requestReview();
  } catch {
    // Niente da dire all'utente: il popup è un di più.
  }
}

function schedule(trigger: StoreReviewTrigger, delayMs: number) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void request(trigger);
  }, delayMs);
}

export const storeReview = {
  /**
   * Allievo: si è appena chiuso il foglio di una guida fatta.
   * `completedCount` = guide «Presente» dell'allievo (dalla lista del server).
   */
  afterStudentLessonSheet(opts: { lessonCompleted: boolean; completedCount: number | undefined }) {
    if (!opts.lessonCompleted || (opts.completedCount ?? 0) < STUDENT_MIN_COMPLETED) return;
    schedule('student_lessons', AFTER_SHEET_MS);
  },

  /** Allievo: la schermata «patentato» è a schermo. Restituisce l'annullamento (smontaggio). */
  onExamPassedScreen(): () => void {
    let cancelled = false;
    void ready.then(() => {
      if (cancelled || state.examPassedAsked) return;
      schedule('exam_passed', EXAM_PASSED_DELAY_MS);
    });
    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };
  },

  /**
   * Istruttore: una guida chiusa bene (Presente salvato, o pagellino da Road
   * salvato dal server). Conta una volta per guida; alla soglia chiede dopo la
   * chiusura del foglio.
   */
  async instructorLessonClosed(appointmentId: string) {
    await ready;
    if (state.countedLessons.includes(appointmentId)) return;
    state = {
      ...state,
      instructorClosed: state.instructorClosed + 1,
      countedLessons: [...state.countedLessons, appointmentId].slice(-KEEP_COUNTED),
    };
    persist();
    if (state.instructorClosed >= INSTRUCTOR_MIN_CLOSED) schedule('instructor_lesson', AFTER_SHEET_MS);
  },
};
