import type { GroupLessonParticipant } from '../types/regloApi';
import { LICENSE_CATEGORY_LABELS } from './license';

/**
 * Piano 020 fase 2 — stati di un posto di guida di gruppo, per il roster
 * («Presente · Pagellino 4,2 · Nota») e per il foglio del ragazzo.
 */

/**
 * Riepilogo del pagellino di un posto, stesso contratto del server
 * (`evaluation` di `GET /api/autoscuole/group-lessons/[id]`, reglo `0d35efd1`):
 * `ratedCount` = voci con un voto (le «non valutabili» non contano), `average`
 * non arrotondata, `average`/`scaleMax` null con scale miste o senza voti.
 * `null` (non questo tipo) = pagellino da compilare.
 */
export type SeatEvaluationSummary = { ratedCount: number; average: number | null; scaleMax: number | null };

/**
 * Il conto del server (`evaluationSummary` di reglo) sui voti in attesa del
 * foglio: niente righe → null (da compilare); solo «non valutabile» →
 * compilato senza media.
 */
export function summarizeEvaluation(
  scores: ReadonlyArray<{ itemId: string; score: number | null; notApplicable?: boolean }>,
  scaleOf: (itemId: string) => number | undefined,
): SeatEvaluationSummary | null {
  const rows = scores.filter((r) => r.notApplicable || r.score != null);
  if (!rows.length) return null;
  const voted = rows.filter((r) => !r.notApplicable && r.score != null);
  if (!voted.length) return { ratedCount: 0, average: null, scaleMax: null };
  const scales = new Set(voted.map((r) => scaleOf(r.itemId) ?? 5));
  const average = voted.reduce((a, r) => a + (r.score as number), 0) / voted.length;
  return scales.size > 1
    ? { ratedCount: voted.length, average: null, scaleMax: null }
    : { ratedCount: voted.length, average, scaleMax: [...scales][0] };
}

/** «4,2» (una cifra decimale, virgola italiana). */
export const formatAverage = (n: number) =>
  n.toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Patente che l'allievo sta facendo + (gruppi moto) la moto assegnata. */
export function seatLicenseMeta(isMoto: boolean, p: GroupLessonParticipant): string | null {
  const cat = p.licenseCategory
    ? LICENSE_CATEGORY_LABELS[p.licenseCategory as keyof typeof LICENSE_CATEGORY_LABELS] ?? p.licenseCategory
    : null;
  const license = cat ? `Patente ${cat}` : null;
  return [license, isMoto ? p.vehicleName ?? 'Moto a rotazione' : null].filter(Boolean).join(' · ') || null;
}

export type MetaPart = { text: string; todo?: boolean };

/**
 * La riga sotto il nome nel roster (variante A approvata il 18/12/2026):
 * guida iniziata → presenza, pagellino, nota; prima → patente (e moto), nota.
 * In nero solo ciò che c'è da fare. Pagellino dal campo `evaluation` del
 * posto: `null` = «Pagellino da compilare», riepilogo = «Pagellino 4,2» (o
 * solo «Pagellino» se compilato senza media), campo assente (backend vecchio)
 * = la riga non ne parla. Mai per chi è assente.
 */
export function seatMetaParts(args: {
  p: GroupLessonParticipant;
  started: boolean;
  isMoto: boolean;
}): MetaPart[] {
  const { p, started, isMoto } = args;
  const evaluation = p.evaluation;
  const parts: MetaPart[] = [];
  if (started) {
    if (p.attendance === 'present') parts.push({ text: 'Presente' });
    else if (p.attendance === 'absent') parts.push({ text: 'Assente' });
    else parts.push({ text: 'Presenza da segnare', todo: true });
    if (isMoto) {
      const moto = p.vehicleName ?? null;
      if (moto) parts.push({ text: moto });
    }
    if (p.attendance !== 'absent' && evaluation !== undefined) {
      if (evaluation === null) parts.push({ text: 'Pagellino da compilare', todo: true });
      else parts.push({ text: evaluation.average != null ? `Pagellino ${formatAverage(evaluation.average)}` : 'Pagellino' });
    }
  } else {
    const meta = seatLicenseMeta(isMoto, p);
    if (meta) parts.push({ text: meta });
  }
  if (p.notes?.trim()) parts.push({ text: 'Nota' });
  return parts;
}
