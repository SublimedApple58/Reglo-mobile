import { formatHm } from './format';

/**
 * REG-836 Reglo Road — la guida si chiude da sola (segnalazione Robatto: il
 * GPS aveva registrato anche il rientro a casa dell'istruttrice).
 *
 * La scadenza la decide il server (`lesson.roadAutoEndAt`: fine prevista + 15
 * minuti, spostata di 15 da «Continua 15 min»). Qui le regole pure dell'app:
 * quando compare la card di fine orario, quando la guida è scaduta, le parole
 * del riepilogo. Niente React, niente moduli nativi: le prova `npm run test:road`.
 *
 * Avvisi (Tiziano, 4/12/2026: «lo deve ricordare non prima di 5 minuti prima
 * della fine della guida»):
 * - fine − 5 min: «Mancano 5 minuti» (8 s, come sempre) — il primo promemoria;
 * - fine: la card «Orario finito · Si chiude da sola alle …» resta a schermo;
 * - dopo «Continua 15 min»: la card torna 5 minuti prima della nuova chiusura.
 */

/** La card torna 5 minuti prima della chiusura spostata da «Continua». */
export const AUTO_END_REMIND_MS = 5 * 60_000;
/** «Si chiude alle 20:37» dopo «Continua 15 min». */
export const AUTO_END_CONFIRM_MS = 4_000;

/** Quando la guida si chiude da sola (ms), o null: esame, server vecchio, data non valida. */
export function roadAutoEndMs(lesson: { roadAutoEndAt?: string | null } | null | undefined): number | null {
  const t = lesson?.roadAutoEndAt ? Date.parse(lesson.roadAutoEndAt) : NaN;
  return Number.isFinite(t) ? t : null;
}

export const isAutoEndDue = (now: number, autoEndAt: number | null) => autoEndAt != null && now >= autoEndAt;

/**
 * Da quando si vede la card di fine orario: dalla fine della guida, mai prima;
 * dopo «Continua» da 5 minuti prima della nuova chiusura (`snoozedFor` = la
 * chiusura per cui è stato toccato «Continua»).
 */
export function endCardFrom(opts: { endsAt: number; autoEndAt: number; snoozedFor: number | null }): number {
  if (opts.snoozedFor === opts.autoEndAt) return Math.max(opts.endsAt, opts.autoEndAt - AUTO_END_REMIND_MS);
  return opts.endsAt;
}

/** Riga del riepilogo: «Chiusa da sola alle 20:22. In agenda resta 19:00–20:00.» */
export function autoClosedLine(detail: {
  autoClosed?: boolean;
  endedAt: string | null;
  lesson: { startsAt: string; endsAt: string };
}): string | null {
  if (!detail.autoClosed || !detail.endedAt) return null;
  return `Chiusa da sola alle ${formatHm(detail.endedAt)}. In agenda resta ${formatHm(detail.lesson.startsAt)}–${formatHm(detail.lesson.endsAt)}.`;
}

/** «Continua» toccato per questa chiusura: la card aspetta (vale finché l'app resta viva). */
let snooze: { sessionId: string; autoEndAt: number } | null = null;
export const endCardSnooze = {
  get: (sessionId: string) => (snooze?.sessionId === sessionId ? snooze.autoEndAt : null),
  set(sessionId: string, autoEndAt: number) {
    snooze = { sessionId, autoEndAt };
  },
};

/** Il riepilogo di una guida chiusa da sola va aperto appena Road è a schermo (lo fa `RoadController`). */
let summaryPending = false;
export const autoSummary = {
  get pending() {
    return summaryPending;
  },
  set(v: boolean) {
    summaryPending = v;
  },
};
