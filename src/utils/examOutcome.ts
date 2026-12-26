import { ActionSheetIOS, Platform } from 'react-native';
import type { Router } from 'expo-router';
import { openActionPicker } from './actionPicker';
import { isAnyExam } from './examKind';

/**
 * Esito di un esame (REG-513) — gemello mobile di
 * `reglo/lib/autoscuole/exam-outcome.ts`. Stesse etichette, stessi colori,
 * stessa regola su quando un esito è registrabile: due schermate dell'app (il
 * foglio esame e il dettaglio allievo) devono raccontare la stessa cosa.
 *
 * REG-1005: «assente» è il terzo esito e vale anche per l'esame di teoria.
 * Si PROPONE solo se il backend lo conosce (`backendKnowsTheoryExam`): il
 * backend di prima legge un valore sconosciuto come «togli l'esito».
 */

export const EXAM_OUTCOMES = ['idoneo', 'respinto', 'assente'] as const;
export type ExamOutcome = (typeof EXAM_OUTCOMES)[number];

export const EXAM_OUTCOME_LABELS: Record<ExamOutcome, string> = {
  idoneo: 'Idoneo',
  respinto: 'Respinto',
  assente: 'Assente',
};

/** Null-safe: qualunque cosa non sia un esito noto vale "non registrato". */
export const asExamOutcome = (value: unknown): ExamOutcome | null =>
  typeof value === 'string' && (EXAM_OUTCOMES as readonly string[]).includes(value)
    ? (value as ExamOutcome)
    : null;

/** Tinte identiche al web (pill "Idoneo"/"Respinto" del registro allievo); assente grigio. */
export const EXAM_OUTCOME_TONE: Record<ExamOutcome, { border: string; bg: string; ink: string }> = {
  idoneo: { border: '#C5E8D4', bg: '#F0FAF4', ink: '#1A7F50' },
  respinto: { border: '#FAD4CC', bg: '#FFF4F2', ink: '#C13515' },
  assente: { border: '#EBEBEB', bg: '#F7F7F7', ink: '#6A6A6A' },
};

/**
 * Un esito si registra solo su un esame vero (non un segnaposto senza
 * iscritti), non annullato, e non prima che l'esame sia iniziato: un esame di
 * domani non ha un esito, ha una data. La tolleranza di 10 minuti è la stessa
 * dell'esito delle guide.
 */
export const EXAM_OUTCOME_LEAD_MS = 10 * 60 * 1000;

export function canRecordExamOutcome(
  appointment: {
    id?: string;
    type?: string | null;
    status?: string | null;
    studentId?: string | null;
    startsAt: string | Date;
  },
  now: Date = new Date(),
): boolean {
  if (!isAnyExam(appointment.type)) return false;
  if (!appointment.studentId) return false;
  // Riga ancora non salvata lato server (foglio esame): niente da aggiornare.
  if (appointment.id?.startsWith('pending-')) return false;
  const status = (appointment.status ?? '').trim().toLowerCase();
  if (status === 'cancelled' || status === 'proposal') return false;
  const startsAt =
    appointment.startsAt instanceof Date ? appointment.startsAt : new Date(appointment.startsAt);
  if (Number.isNaN(startsAt.getTime())) return false;
  return startsAt.getTime() - EXAM_OUTCOME_LEAD_MS <= now.getTime();
}

/**
 * Il menu "Esito esame": ActionSheet su iOS; su Android il foglio di scelta v2
 * nello stack di chi lo apre (`android.stackBase`), perché un Alert Android
 * mostra al massimo 3 bottoni e con «Togli esito» perdeva «Idoneo». `onPick`
 * riceve `null` quando si toglie l'esito (voce presente solo se un esito c'è già).
 *
 * Il **numero di patente** non si chiede da qui — arriva quasi sempre giorni
 * dopo, e lo inserisce dal web chi ha la tastiera davanti. Ometterlo non
 * cancella quello eventualmente già registrato.
 */
export function askExamOutcome(opts: {
  title: string;
  current: ExamOutcome | null;
  onPick: (outcome: ExamOutcome | null) => void;
  /** REG-1005: «Assente» solo col backend che lo conosce. */
  allowAbsent?: boolean;
  /** Android: router e stack in cui aprire il foglio di scelta (es. `/(tabs)/notes`, `/road`). */
  android: { router: Router; stackBase: string };
}) {
  const { title, current, onPick, android } = opts;
  // Un «assente» già registrato resta sempre visibile e modificabile.
  const allowAbsent = !!opts.allowAbsent || current === 'assente';
  const choices: ExamOutcome[] = allowAbsent ? ['idoneo', 'respinto', 'assente'] : ['idoneo', 'respinto'];
  const labels = [...choices.map((c) => EXAM_OUTCOME_LABELS[c]), ...(current ? ['Togli esito'] : [])];
  const removeIndex = current ? choices.length : -1;
  const pick = (i: number) => {
    if (i >= 0 && i < choices.length) onPick(choices[i]);
    else if (i === removeIndex) onPick(null);
  };
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: [...labels, 'Annulla'],
        cancelButtonIndex: labels.length,
        destructiveButtonIndex: current ? removeIndex : undefined,
      },
      pick,
    );
  } else {
    openActionPicker(android.router, android.stackBase, {
      title: 'Esito esame',
      hint: title,
      selected: current,
      actions: labels.map((label, i) => ({
        key: i < choices.length ? choices[i] : 'togli',
        label,
        run: () => pick(i),
      })),
    });
  }
}

/**
 * Cosa ha fatto l'esito (REG-1005, `effects` della risposta): la riga che il
 * foglio mostra dopo il salvataggio. `null` se non c'è niente da dire.
 */
export type ExamOutcomeEffects = {
  phase?: 'PRATICA' | 'PATENTATO' | null;
  pinkSheetExpiresAt?: string | null;
  attempt?: number | null;
};

export function examEffectLine(effects: ExamOutcomeEffects | null | undefined): string | null {
  if (!effects) return null;
  if (effects.phase === 'PRATICA') {
    const until = effects.pinkSheetExpiresAt ? new Date(effects.pinkSheetExpiresAt) : null;
    const day = until && !Number.isNaN(until.getTime())
      ? until.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
      : null;
    return day ? `Passa in Pratica. Foglio rosa fino al ${day}.` : 'Passa in Pratica.';
  }
  if (effects.phase === 'PATENTATO') return 'Patente conseguita.';
  return null;
}
