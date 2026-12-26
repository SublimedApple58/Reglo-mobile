import type { AutoscuolaAppointment, AutoscuolaSettings } from '../types/regloApi';
import { ANY_EXAM_TYPES } from './examKind';

/**
 * Pagamento manuale delle guide (REG-450) — lato istruttore/titolare.
 *
 * GEMELLO di `reglo/lib/autoscuole/lesson-unpaid.ts` (`isCompanyManualMode`,
 * `isLessonUnpaid`): è la STESSA definizione di "guida da pagare" che alimenta
 * il badge del dettaglio allievo web, il contatore della lista allievi e il
 * blocco automatico delle prenotazioni per debito. Le due copie vanno cambiate
 * insieme, altrimenti l'app conta guide diverse dal backend.
 */

const normalizeStatus = (value: string | null | undefined) =>
  (value ?? '').trim().toLowerCase();

/** Guide "effettuate": contano come da pagare in modalità manuale. */
const DONE_STATUSES = ['completed', 'checked_in'];
/** Guide saltate: contano solo se l'autoscuola ha deciso di addebitare la penale. */
const MISSED_STATUSES = ['cancelled', 'no_show'];
/** Tipi che non usano mai crediti: posti in guida di gruppo ed esami. */
const NO_CREDIT_TYPES: string[] = ['group_lesson', ...ANY_EXAM_TYPES];

/**
 * L'autoscuola incassa a mano quando NON usa i pagamenti automatici Stripe e
 * non ha un flusso a crediti, oppure quando i crediti ci sono ma non sono
 * obbligatori per prenotare. Fuori da questa modalità il concetto di "segna
 * pagata" non esiste: i soldi passano dalla sezione Pagamenti.
 */
export function isCompanyManualMode(
  settings: Pick<
    AutoscuolaSettings,
    'autoPaymentsEnabled' | 'lessonCreditFlowEnabled' | 'lessonCreditsRequired'
  > | null | undefined,
): boolean {
  if (!settings) return false;
  const auto = settings.autoPaymentsEnabled === true;
  const credits = settings.lessonCreditFlowEnabled === true;
  // Il BE tratta l'assenza del flag come `true` (credito obbligatorio).
  const creditsRequired = settings.lessonCreditsRequired !== false;
  return (!auto && !credits) || (credits && !creditsRequired);
}

/**
 * Marcatore di "Rimuovi dallo storico" (REG-634): la guida esce da tutti i
 * conteggi, debito compreso, anche se conserva una penale addebitata.
 */
const RECORD_CLEANUP_KIND = 'record_cleanup';

/** Predicato "guida da pagare non saldata". Copia esatta della regola backend. */
export function isLessonUnpaid(
  lesson: Pick<
    AutoscuolaAppointment,
    | 'status'
    | 'manualPaymentStatus'
    | 'creditApplied'
    | 'lateCancellationAction'
    | 'cancellationKind'
  > & { type?: string | null },
  manualMode: boolean,
): boolean {
  if (lesson.cancellationKind === RECORD_CLEANUP_KIND) return false;
  if (lesson.creditApplied) return false;
  if (lesson.manualPaymentStatus === 'paid') return false;
  const s = normalizeStatus(lesson.status);
  return (
    (DONE_STATUSES.includes(s) && manualMode) ||
    // REG-784: coi crediti obbligatori una guida singola prenotata dallo staff
    // senza credito nasce «da pagare» e conta nel debito quando è fatta.
    (DONE_STATUSES.includes(s) &&
      !manualMode &&
      lesson.manualPaymentStatus === 'unpaid' &&
      lesson.type != null &&
      !NO_CREDIT_TYPES.includes(lesson.type)) ||
    (MISSED_STATUSES.includes(s) &&
      lesson.lateCancellationAction === 'charged' &&
      lesson.manualPaymentStatus === 'unpaid')
  );
}

/**
 * Penale tardiva addebitata e non ancora saldata: è il caso in cui una guida
 * ANNULLATA finisce comunque tra le "da pagare".
 */
export function isPenaltyCharged(
  lesson: Pick<
    AutoscuolaAppointment,
    'status' | 'manualPaymentStatus' | 'lateCancellationAction'
  >,
): boolean {
  return (
    MISSED_STATUSES.includes(normalizeStatus(lesson.status)) &&
    lesson.lateCancellationAction === 'charged' &&
    lesson.manualPaymentStatus === 'unpaid'
  );
}

/** Penale tardiva già saldata. */
export function isPenaltyPaid(
  lesson: Pick<
    AutoscuolaAppointment,
    'status' | 'manualPaymentStatus' | 'lateCancellationAction'
  >,
): boolean {
  return (
    MISSED_STATUSES.includes(normalizeStatus(lesson.status)) &&
    lesson.lateCancellationAction === 'charged' &&
    lesson.manualPaymentStatus === 'paid'
  );
}

/**
 * La riga mostra i pulsanti "Segna pagata / Segna da pagare"?
 * Ricalca `showPaymentToggle` del dettaglio allievo web: con i crediti
 * OBBLIGATORI non si segna nulla a mano (paga il pacchetto); con i crediti
 * facoltativi solo le guide effettuate; senza crediti anche quelle già marcate
 * "unpaid" (tipicamente un posto di guida di gruppo).
 */
export function canToggleLessonPayment(
  lesson: Pick<
    AutoscuolaAppointment,
    'status' | 'manualPaymentStatus' | 'creditApplied' | 'lateCancellationAction'
  >,
  settings: Pick<
    AutoscuolaSettings,
    'autoPaymentsEnabled' | 'lessonCreditFlowEnabled' | 'lessonCreditsRequired'
  > | null | undefined,
): boolean {
  // Una guida coperta da credito è già saldata: nessuna azione.
  if (lesson.creditApplied) return false;

  // Le penali tardive si segnano sempre, anche fuori dai casi qui sotto.
  if (isPenaltyCharged(lesson) || isPenaltyPaid(lesson)) return true;

  if (!isCompanyManualMode(settings)) return false;
  const credits = settings?.lessonCreditFlowEnabled === true;
  const creditsRequired = settings?.lessonCreditsRequired !== false;
  if (credits && creditsRequired) return false;

  const s = normalizeStatus(lesson.status);
  const done = DONE_STATUSES.includes(s);
  return credits ? done : done || lesson.manualPaymentStatus === 'unpaid';
}

/**
 * Chi può segnare il pagamento: QUALSIASI membro staff (titolare o istruttore),
 * su QUALSIASI guida dell'allievo.
 *
 * Una prima versione restringeva l'istruttore alle proprie guide. È stata tolta
 * di proposito: l'incasso non è un dato didattico della guida, è un fatto
 * amministrativo dell'allievo, e in autoscuola chi incassa spesso non è
 * l'istruttore che quella guida l'ha tenuta.
 *
 * Gemella di `canManageLessonPayments` in
 * `reglo/lib/autoscuole/lesson-payments.ts` — il permesso VERO sta lì, questa è
 * solo la copia che decide se disegnare l'azione.
 */
export function canManageLessonPayments(
  autoscuolaRole: string | null | undefined,
): boolean {
  return (
    autoscuolaRole === 'OWNER' ||
    autoscuolaRole === 'INSTRUCTOR_OWNER' ||
    autoscuolaRole === 'INSTRUCTOR'
  );
}

/**
 * REG-840 — quanto pesa una guida nel debito a tempo: la sua durata in minuti,
 * 60 se manca la fine. Gemello di `lessonMinutes` in
 * reglo/lib/autoscuole/weekly-limit.ts.
 */
export function unpaidLessonMinutes(lesson: Pick<AutoscuolaAppointment, 'startsAt' | 'endsAt'>): number {
  if (!lesson.endsAt) return 60;
  const span = Math.round((new Date(lesson.endsAt).getTime() - new Date(lesson.startsAt).getTime()) / 60_000);
  return span > 0 ? span : 60;
}

