import type {
  RoadDetail,
  RoadEvaluationSummary,
  RoadGroupLesson,
  RoadMarker,
  RoadParticipant,
  RoadTurn,
} from '../types/regloApi';
import { formatHm, formatKm, formatMinutes, formatRange, haversineMeters } from './format';

/**
 * REG-801 Road per le guide di gruppo — regole pure dell'app istruttore (niente
 * React, niente rete: si provano con `npm run test:road`).
 *
 * Decisioni di Tiziano (29/11/2026): una sola sessione per uscita; segnalazioni,
 * pagellino e resoconto per allievo; in auto «chi guida adesso» a turni; in moto
 * «Birilli» il piazzale, senza mappa. Le stesse regole del server stanno in
 * `reglo/lib/autoscuole/road/road-group.ts`.
 */

export const firstNameOf = (name: string | null | undefined) => (name ?? '').trim().split(/\s+/)[0] || 'Allievo';

/** «Luca, Marta e Giulia». */
export function namesLine(names: readonly string[]): string {
  const f = names.map(firstNameOf);
  if (f.length <= 1) return f[0] ?? '';
  return `${f.slice(0, -1).join(', ')} e ${f[f.length - 1]}`;
}

export const allieviLabel = (n: number) => (n === 1 ? '1 allievo' : `${n} allievi`);
export const segnalazioniLabel = (n: number) => (n === 1 ? '1 segnalazione' : `${n} segnalazioni`);

/** «15:00 – 18:00 · Peugeot 208» (gruppo moto: l'auto al seguito, se c'è). */
export function groupMeta(g: Pick<RoadGroupLesson, 'startsAt' | 'endsAt' | 'vehicle' | 'followVehicle'>): string {
  return [formatRange(g.startsAt, g.endsAt), g.vehicle?.name ?? g.followVehicle?.name ?? null].filter(Boolean).join(' · ');
}

export const groupTitle = (kind: string | null | undefined) => (kind === 'moto' ? 'Guida di gruppo moto' : 'Guida di gruppo');

/** Posti da cui si può partire (come il server: `GROUP_SEAT_STARTABLE`). */
const STARTABLE = ['scheduled', 'confirmed', 'checked_in'];
export const startableSeats = <T extends { status: string }>(seats: readonly T[]) => seats.filter((s) => STARTABLE.includes(s.status));

/** CTA di «Chi c'è?». */
export const startLabel = (present: number) => (present === 1 ? 'Parti con 1 allievo' : `Parti con ${present} allievi`);

// ─── presenze e turni in guida ──────────────────────────────────────────────

export const presentOf = (participants: readonly RoadParticipant[]) => participants.filter((p) => p.attendance === 'present');

/** «2 presenti su 3». */
export function presentLine(participants: readonly RoadParticipant[]): string {
  const n = presentOf(participants).length;
  return `${n} ${n === 1 ? 'presente' : 'presenti'} su ${participants.length}`;
}

/** Chi è alla guida adesso (turno aperto), o null. */
export function currentDriverId(turns: readonly RoadTurn[]): string | null {
  const open = turns.filter((t) => !t.endedAt);
  return open.length ? open[open.length - 1].studentId : null;
}

/** Secondi alla guida dell'allievo fino a `nowMs` (turni chiusi + quello aperto). */
export function drivenSeconds(turns: readonly RoadTurn[], studentId: string, nowMs: number): number {
  let ms = 0;
  for (const t of turns) {
    if (t.studentId !== studentId) continue;
    const a = Date.parse(t.startedAt);
    const b = t.endedAt ? Date.parse(t.endedAt) : nowMs;
    if (Number.isFinite(a) && Number.isFinite(b) && b > a) ms += b - a;
  }
  return Math.round(ms / 1000);
}

/** Da quanto dura il turno aperto dell'allievo (secondi), o null se non guida. */
export function openTurnSeconds(turns: readonly RoadTurn[], studentId: string, nowMs: number): number | null {
  const open = turns.find((t) => !t.endedAt && t.studentId === studentId);
  if (!open) return null;
  return Math.max(0, Math.round((nowMs - Date.parse(open.startedAt)) / 1000));
}

export const turnCount = (turns: readonly RoadTurn[], studentId: string) => turns.filter((t) => t.studentId === studentId).length;

/** Riga di «Chi guida adesso?»: «Alla guida da 12 min» / «Ha guidato 18 min» / niente. */
export function driverLine(turns: readonly RoadTurn[], studentId: string, nowMs: number): string | null {
  const open = openTurnSeconds(turns, studentId, nowMs);
  if (open != null) return `Alla guida da ${formatMinutes(open)} min`;
  const sec = drivenSeconds(turns, studentId, nowMs);
  return sec > 0 ? `Ha guidato ${formatMinutes(sec)} min` : null;
}

type MarkerLike = Pick<RoadMarker, 'sentiment'> & { studentId?: string | null };

export const markersOf = <T extends { studentId?: string | null }>(markers: readonly T[], studentId: string) =>
  markers.filter((m) => m.studentId === studentId);

/** Conteggi «da migliorare» / «fatte bene» di un allievo. */
export function tallyOf(markers: readonly MarkerLike[], studentId: string): { bad: number; good: number; total: number } {
  let bad = 0;
  let good = 0;
  let total = 0;
  for (const m of markers) {
    if (m.studentId !== studentId) continue;
    total += 1;
    if (m.sentiment === 'bad') bad += 1;
    else if (m.sentiment === 'good') good += 1;
  }
  return { bad, good, total };
}

/** «2 da migliorare · 3 fatte bene» (vuoto senza segnalazioni col segno). */
export function tallyLine(t: { bad: number; good: number }): string {
  return [
    t.bad ? `${t.bad} da migliorare` : null,
    t.good ? (t.good === 1 ? '1 fatta bene' : `${t.good} fatte bene`) : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Riga di «Il gruppo» in guida. */
export function rosterLine(
  p: RoadParticipant,
  turns: readonly RoadTurn[],
  markers: readonly MarkerLike[],
  nowMs: number,
): string {
  if (p.attendance === 'absent') return 'Assente';
  if (p.attendance === 'left') return p.leftAt ? `Ha finito alle ${formatHm(p.leftAt)}` : 'Ha finito';
  const n = tallyOf(markers, p.studentId).total;
  const driving = openTurnSeconds(turns, p.studentId, nowMs) != null;
  const sec = drivenSeconds(turns, p.studentId, nowMs);
  const head = driving ? 'Alla guida' : sec > 0 ? `Ha guidato ${formatMinutes(sec)} min` : null;
  const tail = n ? segnalazioniLabel(n) : null;
  return [head, tail].filter(Boolean).join(' · ') || 'Presente';
}

/**
 * A chi va la prossima segnalazione: chi è alla guida (auto), altrimenti
 * l'ultimo scelto (moto), altrimenti l'unico presente. Null = va scelto.
 */
export function defaultMarkTarget(input: {
  participants: readonly RoadParticipant[];
  turns: readonly RoadTurn[];
  last: string | null;
}): string | null {
  const present = presentOf(input.participants).map((p) => p.studentId);
  const driver = currentDriverId(input.turns);
  if (driver && present.includes(driver)) return driver;
  if (input.last && present.includes(input.last)) return input.last;
  return present.length === 1 ? present[0] : null;
}

// ─── la parte di un allievo (stesse regole di `studentShare` sul server) ────

type TrackPoint = [number, number, number];

function turnIntervals(turns: readonly RoadTurn[], studentId: string, untilMs: number): Array<[number, number]> {
  const raw = turns
    .filter((t) => t.studentId === studentId)
    .map((t) => [Date.parse(t.startedAt), Math.min(t.endedAt ? Date.parse(t.endedAt) : untilMs, untilMs)] as [number, number])
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);
  const out: Array<[number, number]> = [];
  for (const [a, b] of raw) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

export type StudentShare = {
  /** I suoi tratti, separati ([lat, lng, tMs]). */
  segments: TrackPoint[][];
  distanceMeters: number;
  durationSec: number;
  /** true = contano i turni alla guida (auto); false = tutta l'uscita finché c'era. */
  byTurns: boolean;
  turns: number;
};

/**
 * Il resoconto di UN allievo dentro l'uscita: in auto coi turni solo i tratti in
 * cui guidava lui; senza turni la traccia fra il suo arrivo e «Ha finito»; in
 * piazzale niente traccia, solo i minuti.
 */
export function studentShare(detail: Pick<RoadDetail, 'track' | 'turns' | 'surface' | 'endedAt' | 'startedAt'>, p: RoadParticipant, nowMs = Date.now()): StudentShare {
  const endMs = detail.endedAt ? Date.parse(detail.endedAt) : nowMs;
  const leftMs = p.leftAt ? Date.parse(p.leftAt) : null;
  const untilMs = leftMs != null && leftMs < endMs ? leftMs : endMs;
  const fromMs = p.joinedAt ? Date.parse(p.joinedAt) : Date.parse(detail.startedAt);
  const window: [number, number] = [fromMs, Math.max(fromMs, untilMs)];
  const seconds = (iv: Array<[number, number]>) => Math.round(iv.reduce((s, [a, b]) => s + (b - a), 0) / 1000);
  const turns = detail.turns ?? [];
  if (p.attendance === 'absent' || !p.joinedAt) return { segments: [], distanceMeters: 0, durationSec: 0, byTurns: false, turns: 0 };
  if (detail.surface === 'yard') return { segments: [], distanceMeters: 0, durationSec: seconds([window]), byTurns: false, turns: 0 };
  const byTurns = turns.length > 0;
  const intervals = byTurns ? turnIntervals(turns, p.studentId, untilMs) : [window];
  const segments: TrackPoint[][] = [];
  for (const [a, b] of intervals) {
    const piece = (detail.track ?? []).filter((pt) => pt[2] >= a && pt[2] <= b);
    if (piece.length >= 2) segments.push(piece);
  }
  let m = 0;
  for (const seg of segments) for (let i = 1; i < seg.length; i++) m += haversineMeters(seg[i - 1][0], seg[i - 1][1], seg[i][0], seg[i][1]);
  return { segments, distanceMeters: Math.round(m), durationSec: seconds(intervals), byTurns, turns: turnCount(turns, p.studentId) };
}

/** Sottotitolo del resoconto: «Ha guidato 52 min in 2 turni» / «In guida 52 min». */
export function shareLine(share: StudentShare, yard: boolean): string {
  const min = formatMinutes(share.durationSec);
  if (yard) return `In piazzale ${min} min`;
  if (!share.byTurns) return `In guida ${min} min`;
  return share.turns > 1 ? `Ha guidato ${min} min in ${share.turns} turni` : `Ha guidato ${min} min`;
}

/** Riga del riepilogo a persone: «9,6 km · 52 min · 3 segnalazioni» (piazzale: i conteggi). */
export function summaryLine(p: RoadParticipant, share: StudentShare, tally: { bad: number; good: number; total: number }, yard: boolean): string {
  if (p.attendance === 'absent') return 'Assente';
  if (yard) return tallyLine(tally) || 'Nessuna segnalazione';
  return [`${formatKm(share.distanceMeters)} km`, `${formatMinutes(share.durationSec)} min`, segnalazioniLabel(tally.total)].join(' · ');
}

export type PagellinoState = { done: number; total: number; complete: boolean; label: string } | null;

/** Stato del pagellino di un allievo (null = pagellino spento o senza voci). */
export function pagellinoState(ev: RoadEvaluationSummary | null | undefined): PagellinoState {
  const total = ev?.items?.length ?? 0;
  if (!ev || !total) return null;
  const done = ev.items.filter((it) => it.score != null || it.notApplicable).length;
  const complete = done >= total;
  return {
    done,
    total,
    complete,
    label: complete ? 'Pagellino completo' : done === 0 ? 'Pagellino da compilare' : `Pagellino: ${done} su ${total}`,
  };
}

/** Media dei voti dati («3,3»); null senza voti o con scale diverse (stessa regola del roster, piano 020 fase 4). */
export function pagellinoAverage(ev: RoadEvaluationSummary | null | undefined): string | null {
  const voted = (ev?.items ?? []).filter((it) => !it.notApplicable && it.score != null);
  if (!voted.length || new Set(voted.map((it) => it.scaleMax)).size > 1) return null;
  const avg = voted.reduce((a, it) => a + (it.score as number), 0) / voted.length;
  return avg.toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/**
 * Sotto il volto nel pagellino per allievo (piano 020 fase 7c, tavola approvata il 18/12/2026): la media («3,3»)
 * quando c'è almeno un voto, niente se è ancora da compilare.
 */
export function pagellinoShort(ev: RoadEvaluationSummary | null | undefined): string | null {
  const st = pagellinoState(ev);
  if (!st || st.done === 0) return null;
  return pagellinoAverage(ev);
}

/**
 * Seconda riga di «Il gruppo» durante la guida (piano 020 fase 7c): «Pagellino da compilare» in nero (è da fare),
 * «Pagellino 3,3» in grigio se compilato (o solo «Pagellino» senza media). Pagellino spento, assenti o campo che
 * il server non manda: niente.
 */
export function pagellinoRosterLine(
  p: Pick<RoadParticipant, 'attendance' | 'evaluation'>,
  enabled: boolean,
): { text: string; strong: boolean } | null {
  if (!enabled || p.attendance === 'absent' || p.evaluation === undefined) return null;
  const st = pagellinoState(p.evaluation);
  if (!st || st.done === 0) return { text: 'Pagellino da compilare', strong: true };
  const avg = pagellinoAverage(p.evaluation);
  return { text: avg ? `Pagellino ${avg}` : 'Pagellino', strong: false };
}

/** Seconda riga del riepilogo: pagellino, oppure «Ha finito alle 17:10» per chi è uscito prima. */
export function summarySecondLine(p: RoadParticipant, sessionEndedAt: string | null): { text: string; strong: boolean } | null {
  if (p.attendance === 'absent') return null;
  const st = pagellinoState(p.evaluation);
  if (st && !st.complete) return { text: st.label, strong: true };
  if (p.attendance === 'left' && p.leftAt && (!sessionEndedAt || Date.parse(p.leftAt) < Date.parse(sessionEndedAt))) {
    return { text: `Ha finito alle ${formatHm(p.leftAt)}`, strong: false };
  }
  return st ? { text: st.label, strong: false } : null;
}

export type SummaryStep =
  | { kind: 'ripasso'; studentId: string; name: string }
  | { kind: 'pagellino'; studentId: string; name: string }
  | { kind: 'fine' };

/**
 * L'unica CTA del riepilogo dice il prossimo passo: il ripasso col primo allievo
 * con segnalazioni non ancora ripassato, poi il successivo; poi il primo
 * pagellino ancora vuoto; poi «Fine». Gli assenti non contano.
 */
export function nextSummaryStep(input: {
  participants: readonly RoadParticipant[];
  markers: readonly MarkerLike[];
  reviewed: ReadonlySet<string>;
}): SummaryStep {
  const there = input.participants.filter((p) => p.attendance !== 'absent');
  const toReview = there.find((p) => !input.reviewed.has(p.studentId) && tallyOf(input.markers, p.studentId).total > 0);
  if (toReview) return { kind: 'ripasso', studentId: toReview.studentId, name: toReview.name };
  const toRate = there.find((p) => pagellinoState(p.evaluation)?.done === 0);
  if (toRate) return { kind: 'pagellino', studentId: toRate.studentId, name: toRate.name };
  return { kind: 'fine' };
}

export function summaryStepTitle(step: SummaryStep): string {
  if (step.kind === 'ripasso') return `Ripassa con ${firstNameOf(step.name)}`;
  if (step.kind === 'pagellino') return `Pagellino di ${firstNameOf(step.name)}`;
  return 'Fine';
}

/** «2 h 55 min» a pezzi (numero grande + unità piccola nel riepilogo del piazzale). */
export function hoursMinutes(seconds: number): { h: number; m: number } {
  const total = Math.max(0, Math.round(seconds / 60));
  return { h: Math.floor(total / 60), m: total % 60 };
}

/** Sottotitolo del riepilogo: «Completata · Oggi · 15:00 – 17:55». */
export function summarySubtitle(day: string, startsAt: string, endedAt: string | null, fallbackEnd: string): string {
  return `Completata · ${day} · ${formatHm(startsAt)} – ${formatHm(endedAt ?? fallbackEnd)}`;
}

// ─── piazzale ───────────────────────────────────────────────────────────────

export const YARD_KIND_PREFIX = 'yard:';
export const isYardKind = (kind: string) => kind.startsWith(YARD_KIND_PREFIX);

/** Esercizi del piazzale di riserva (se il server non manda `catalog.yard`). */
export const FALLBACK_YARD_CATALOG = [
  { key: 'slalom', label: 'Slalom' },
  { key: 'otto', label: 'Otto' },
  { key: 'frenata', label: 'Frenata' },
  { key: 'equilibrio', label: 'Equilibrio a bassa velocità' },
  { key: 'partenza', label: 'Partenza e arresto' },
  { key: 'altro', label: 'Altro' },
];

/** Etichette corte delle tessere (stanno sotto il riquadro). */
const YARD_SHORT: Record<string, string> = { equilibrio: 'Equilibrio' };
export const yardShortLabel = (key: string, label: string) => YARD_SHORT[key] ?? label;
