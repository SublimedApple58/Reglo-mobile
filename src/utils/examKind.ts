/**
 * REG-1005 — i due esami della patente, in un punto solo.
 * Gemello di `reglo/lib/autoscuole/exam-kind.ts` (stessi nomi, stessi testi).
 *
 * - `type = "esame"` è e resta l'**esame di guida**.
 * - `type = "esame_teoria"` è l'**esame di teoria**: allievi, accompagnatore
 *   facoltativo, niente auto, niente esaminatori, niente Road.
 *
 * Regola: mai un `'esame'` letterale fuori da qui (lo controlla
 * `tests/agenda/examKindGuard.test.ts`). Si sceglie la domanda giusta:
 * - «vale per entrambi gli esami?» (niente crediti, scambi, limite settimanale,
 *   presenza, esito) → `isAnyExam`;
 * - «vale solo per la guida?» (Road, esaminatori, auto) → `isDrivingExam`.
 */

export const DRIVING_EXAM_TYPE = 'esame' as const;
export const THEORY_EXAM_TYPE = 'esame_teoria' as const;
export const ANY_EXAM_TYPES = [DRIVING_EXAM_TYPE, THEORY_EXAM_TYPE] as const;

export type ExamType = (typeof ANY_EXAM_TYPES)[number];
export type ExamKind = 'driving' | 'theory';

const norm = (type: string | null | undefined) => (type ?? '').trim().toLowerCase();

export const isDrivingExam = (type: string | null | undefined) => norm(type) === DRIVING_EXAM_TYPE;
export const isTheoryExam = (type: string | null | undefined) => norm(type) === THEORY_EXAM_TYPE;
export const isAnyExam = (type: string | null | undefined) => isDrivingExam(type) || isTheoryExam(type);

/** `null` se l'appuntamento non è un esame. */
export function examKindOf(type: string | null | undefined): ExamKind | null {
  if (isDrivingExam(type)) return 'driving';
  if (isTheoryExam(type)) return 'theory';
  return null;
}

export const examTypeFor = (kind: ExamKind): ExamType =>
  kind === 'theory' ? THEORY_EXAM_TYPE : DRIVING_EXAM_TYPE;

/** `data.examKind` delle notifiche: assente (backend vecchio) = guida. */
export const asExamKind = (value: unknown): ExamKind => (value === 'theory' ? 'theory' : 'driving');

/**
 * Testi unici (D6): resta sempre «Esame», ma si dice quale.
 * - `full`: «Esame di teoria» / «Esame di guida» (titoli, fogli, righe)
 * - `cell`: «Esame teoria» / «Esame guida» (blocchi d'agenda)
 * - `short`: «Es. teoria» / «Es. guida» (celle strette)
 * - `tiny`: «Teoria» / «Guida» (accanto al segno d'esame, sotto i 60 pt)
 */
export type ExamLabelSize = 'full' | 'cell' | 'short' | 'tiny';

const LABELS: Record<ExamKind, Record<ExamLabelSize, string>> = {
  driving: { full: 'Esame di guida', cell: 'Esame guida', short: 'Es. guida', tiny: 'Guida' },
  theory: { full: 'Esame di teoria', cell: 'Esame teoria', short: 'Es. teoria', tiny: 'Teoria' },
};

export const examLabel = (kind: ExamKind, size: ExamLabelSize = 'full') => LABELS[kind][size];

/** Come `examLabel`, dal `type` dell'appuntamento. `null` se non è un esame. */
export function examLabelForType(type: string | null | undefined, size: ExamLabelSize = 'full'): string | null {
  const kind = examKindOf(type);
  return kind ? examLabel(kind, size) : null;
}

/** «esame di teoria» / «esame di guida», dentro le frasi. */
export const examNounFor = (kind: ExamKind) => (kind === 'theory' ? 'esame di teoria' : 'esame di guida');

/**
 * Il backend conosce l'esame di teoria? REG-1005: `data.examKinds` di
 * GET /api/autoscuole/settings (`["driving","theory"]`, staff e allievi; solo
 * in lettura, la PATCH non lo ridà: le scritture in cache fondono col GET).
 * `regloApi` restituisce già `data`, quindi qui si legge `settings.examKinds`.
 * Il backend di prima non lo manda: lì `kind` verrebbe scartato (nascerebbe un
 * esame di guida) e «assente» cancellerebbe l'esito.
 */
export function backendKnowsTheoryExam(settings: { examKinds?: unknown } | null | undefined): boolean {
  const kinds = settings?.examKinds;
  return Array.isArray(kinds) && kinds.includes('theory');
}
