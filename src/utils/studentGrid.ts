import type {
  StudentAvailabilityBand,
  StudentRangeRules,
  StudentRangesByDay,
  StudentTimeRange,
} from '../types/regloApi';
import { WEEK, mergeRanges, type DayKey } from './studentAvailability';

/**
 * REG-819 — la settimana a riquadri: conti puri dietro la griglia giorni ×
 * momenti (`StudentWeekGrid`) e la lista degli orari precisi.
 *
 * La verità restano gli ORARI in minuti per giorno (`StudentRangesByDay`), gli
 * stessi che vanno a `student-register` e a `PUT me/availability`. La griglia
 * è solo un modo di leggerli:
 *
 * - un riquadro è PIENO quando gli orari del giorno coprono tutta la fascia;
 * - quello che resta fuori dai riquadri pieni sono gli ORARI PRECISI
 *   («15–17»), anche più d'uno nello stesso giorno.
 *
 * Così non serve nessuno stato a parte: quello che torna dal server si
 * ridisegna uguale.
 */
type Ranges = readonly StudentTimeRange[] | undefined;

const len = (r: StudentTimeRange) => r.endMinutes - r.startMinutes;

/** Gli orari senza il pezzo `cut`. */
export function subtractRange(ranges: Ranges, cut: StudentTimeRange): StudentTimeRange[] {
  const out: StudentTimeRange[] = [];
  for (const r of mergeRanges(ranges)) {
    if (cut.endMinutes <= r.startMinutes || cut.startMinutes >= r.endMinutes) {
      out.push(r);
      continue;
    }
    if (cut.startMinutes > r.startMinutes) out.push({ startMinutes: r.startMinutes, endMinutes: cut.startMinutes });
    if (cut.endMinutes < r.endMinutes) out.push({ startMinutes: cut.endMinutes, endMinutes: r.endMinutes });
  }
  return out;
}

/** Vero se gli orari coprono tutta la fascia. */
export const cellFull = (ranges: Ranges, band: StudentTimeRange) =>
  mergeRanges(ranges).some((r) => r.startMinutes <= band.startMinutes && r.endMinutes >= band.endMinutes);

/** Gli orari precisi di un giorno: quello che resta fuori dai riquadri pieni. */
export function preciseOf(ranges: Ranges, bands: readonly StudentAvailabilityBand[]): StudentTimeRange[] {
  let rest = mergeRanges(ranges);
  for (const band of bands) if (cellFull(ranges, band)) rest = subtractRange(rest, band);
  return rest;
}

/** Via i ritagli più corti di una guida (il server li scarterebbe in silenzio). */
const tidy = (ranges: StudentTimeRange[], rules: StudentRangeRules) =>
  mergeRanges(ranges).filter((r) => len(r) >= Math.max(rules.minDurationMinutes, rules.stepMinutes));

const sameRanges = (a: Ranges, b: Ranges) => {
  const x = mergeRanges(a);
  const y = mergeRanges(b);
  return x.length === y.length && x.every((r, i) => r.startMinutes === y[i].startMinutes && r.endMinutes === y[i].endMinutes);
};

const put = (days: StudentRangesByDay, day: DayKey, ranges: StudentTimeRange[]): StudentRangesByDay => {
  const next = { ...days };
  if (ranges.length) next[day] = ranges;
  else delete next[day];
  return next;
};

/** Il server accetta al massimo `maxPerDay` orari distinti in un giorno. */
const fits = (ranges: StudentTimeRange[], rules: StudentRangeRules) => ranges.length <= rules.maxPerDay;

/** Esito di un tocco: la settimana nuova, oppure `null` se quel giorno avrebbe troppi orari distinti. */
export type GridResult = StudentRangesByDay | null;

/** Tocco su un riquadro: lo riempie, o lo svuota se era pieno. */
export function toggleCell(
  days: StudentRangesByDay,
  day: DayKey,
  band: StudentAvailabilityBand,
  rules: StudentRangeRules,
): GridResult {
  const current = days[day];
  const next = cellFull(current, band)
    ? tidy(subtractRange(current, band), rules)
    : mergeRanges([...(current ?? []), band]);
  return fits(next, rules) ? put(days, day, next) : null;
}

/** Tocco sul nome di un giorno: tutta la colonna, o la svuota se era già piena. */
export function toggleDay(
  days: StudentRangesByDay,
  day: DayKey,
  bands: readonly StudentAvailabilityBand[],
  rules: StudentRangeRules,
): GridResult {
  const current = days[day];
  if (bands.every((b) => cellFull(current, b))) return put(days, day, []);
  const next = mergeRanges([...(current ?? []), ...bands]);
  return fits(next, rules) ? put(days, day, next) : null;
}

/** Tocco su un momento: tutta la riga, o la svuota se era già piena. */
export function toggleBandRow(
  days: StudentRangesByDay,
  band: StudentAvailabilityBand,
  rules: StudentRangeRules,
): GridResult {
  const all = WEEK.every((d) => cellFull(days[d.key], band));
  let next = days;
  for (const d of WEEK) {
    const current = days[d.key];
    const ranges = all ? tidy(subtractRange(current, band), rules) : mergeRanges([...(current ?? []), band]);
    if (!fits(ranges, rules)) return null;
    next = put(next, d.key, ranges);
  }
  return next;
}

export type PreciseItem = { day: DayKey; range: StudentTimeRange };

/** Gli orari precisi di tutta la settimana, da lunedì a domenica. */
export const preciseList = (days: StudentRangesByDay, bands: readonly StudentAvailabilityBand[]): PreciseItem[] =>
  WEEK.flatMap((d) => preciseOf(days[d.key], bands).map((range) => ({ day: d.key, range })));

/** Quanti «momenti»: riquadri pieni più orari precisi. */
export const momentsCount = (days: StudentRangesByDay, bands: readonly StudentAvailabilityBand[]) =>
  WEEK.reduce(
    (n, d) => n + bands.filter((b) => cellFull(days[d.key], b)).length + preciseOf(days[d.key], bands).length,
    0,
  );

export const momentsText = (n: number) => `${n} ${n === 1 ? 'momento' : 'momenti'}`;

/** Toglie un orario preciso. */
export const removePrecise = (days: StudentRangesByDay, item: PreciseItem, rules: StudentRangeRules) =>
  put(days, item.day, tidy(subtractRange(days[item.day], item.range), rules));

export type PreciseOutcome =
  | { ok: true; days: StudentRangesByDay }
  /** `limit` = troppi orari distinti quel giorno; `same` = in quell'orario era già libero. */
  | { ok: false; reason: 'limit' | 'same' };

/**
 * Aggiunge un orario preciso a un giorno; con `replacing` prima toglie quello
 * che si sta cambiando (anche se il giorno è un altro).
 */
export function setPrecise(
  days: StudentRangesByDay,
  day: DayKey,
  range: StudentTimeRange,
  rules: StudentRangeRules,
  replacing?: PreciseItem | null,
): PreciseOutcome {
  const base = replacing ? removePrecise(days, replacing, rules) : days;
  const next = mergeRanges([...(base[day] ?? []), range]);
  if (sameRanges(next, days[day]) && (!replacing || replacing.day === day)) return { ok: false, reason: 'same' };
  if (!fits(next, rules)) return { ok: false, reason: 'limit' };
  return { ok: true, days: put(base, day, next) };
}

/**
 * Come si disegna un riquadro: pieno, oppure con i pezzi degli orari precisi
 * in proporzione (0–1 dall'alto). La prima e l'ultima fascia si allargano ai
 * limiti delle rotelle, così un «6:30–8» non sparisce dal disegno.
 */
export function cellParts(
  ranges: Ranges,
  bands: readonly StudentAvailabilityBand[],
  index: number,
  rules: StudentRangeRules,
): { full: boolean; parts: Array<{ top: number; height: number; range: StudentTimeRange; whole: boolean }> } {
  const band = bands[index];
  if (cellFull(ranges, band)) return { full: true, parts: [] };
  const from = index === 0 ? Math.min(band.startMinutes, rules.minMinutes) : band.startMinutes;
  const to = index === bands.length - 1 ? Math.max(band.endMinutes, rules.maxMinutes) : band.endMinutes;
  const span = to - from;
  const parts = preciseOf(ranges, bands)
    .map((range) => ({ range, s: Math.max(range.startMinutes, from), e: Math.min(range.endMinutes, to) }))
    .filter((p) => p.e > p.s)
    .map((p) => ({
      top: (p.s - from) / span,
      height: (p.e - p.s) / span,
      range: p.range,
      /** Il pezzo sta tutto in questo riquadro (non continua in quello accanto). */
      whole: p.s === p.range.startMinutes && p.e === p.range.endMinutes,
    }));
  return { full: false, parts };
}

/**
 * Piano 008, tavola «Tutto giusto?» — la settimana in una riga, per fascia:
 * «lun, mer, ven mattina e altri 3» (la prima fascia scelta coi suoi giorni,
 * poi quanti altri momenti). Tutte le fasce tutti i giorni = «Sempre».
 */
export function bandSummaryText(days: StudentRangesByDay, bands: readonly StudentAvailabilityBand[]): string | null {
  const total = momentsCount(days, bands);
  if (!total) return null;
  if (total === WEEK.length * bands.length && !preciseList(days, bands).length) return 'Sempre';
  for (const band of bands) {
    const list = WEEK.filter((d) => cellFull(days[d.key], band)).map((d) => d.short);
    if (!list.length) continue;
    const head = `${list.join(', ')} ${band.label.toLowerCase()}`;
    const rest = total - list.length;
    return rest ? `${head} e ${rest === 1 ? 'un altro' : `altri ${rest}`}` : head;
  }
  return `${total} ${total === 1 ? 'orario preciso' : 'orari precisi'}`;
}
