import type { GroupLessonParticipant } from '../types/regloApi';
import { LICENSE_CATEGORY_LABELS } from './license';

/**
 * Piano 020 fase 2 — stati di un posto di guida di gruppo, per il roster
 * («Presente · Pagellino 4,2 · Nota») e per il foglio del ragazzo.
 */

export type SeatEvaluationSummary = { ratedCount: number; average: number | null; scaleMax: number };

/** Lo stesso conto del foglio della guida singola: voci valutate (anche «non valutabile»), media dei voti. */
export function summarizeEvaluation(
  scores: ReadonlyArray<{ itemId: string; score: number | null; notApplicable?: boolean }>,
  scaleOf: (itemId: string) => number | undefined,
): SeatEvaluationSummary {
  const rated = scores.filter((r) => r.notApplicable || r.score != null);
  const voted = rated.filter((r) => !r.notApplicable && r.score != null).map((r) => r.score as number);
  const scaleMax = Math.max(5, ...rated.map((r) => scaleOf(r.itemId) ?? 5));
  return {
    ratedCount: rated.length,
    average: voted.length ? voted.reduce((a, b) => a + b, 0) / voted.length : null,
    scaleMax,
  };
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
 * In nero solo ciò che c'è da fare. Il pagellino compare solo se il server
 * (o la lettura anticipata) lo dice, e mai per chi è assente.
 */
export function seatMetaParts(args: {
  p: GroupLessonParticipant;
  started: boolean;
  isMoto: boolean;
  evaluation: SeatEvaluationSummary | null | undefined;
}): MetaPart[] {
  const { p, started, isMoto, evaluation } = args;
  const parts: MetaPart[] = [];
  if (started) {
    if (p.attendance === 'present') parts.push({ text: 'Presente' });
    else if (p.attendance === 'absent') parts.push({ text: 'Assente' });
    else parts.push({ text: 'Presenza da segnare', todo: true });
    if (isMoto) {
      const moto = p.vehicleName ?? null;
      if (moto) parts.push({ text: moto });
    }
    if (p.attendance !== 'absent' && evaluation) {
      if (evaluation.ratedCount === 0) parts.push({ text: 'Pagellino da compilare', todo: true });
      else parts.push({ text: evaluation.average != null ? `Pagellino ${formatAverage(evaluation.average)}` : 'Pagellino' });
    }
  } else {
    const meta = seatLicenseMeta(isMoto, p);
    if (meta) parts.push({ text: meta });
  }
  if (p.notes?.trim()) parts.push({ text: 'Nota' });
  return parts;
}
