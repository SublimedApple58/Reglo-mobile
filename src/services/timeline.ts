import { RegloApiError } from './apiClient';
import { regloApi } from './regloApi';
import type { TimelineItem, TimelineKind, TimelinePayload } from '../types/regloApi';

/**
 * Adattatore della timeline «Il tuo percorso» (piano allievi/005, spec `plans/allievi/005-spec-timeline-backend.md`).
 *
 * L'app parla SOLO con questo file. Chiede l'endpoint vero; finché il backend non lo ha (404) o non risponde:
 * - in sviluppo (`__DEV__`) restituisce i dati finti delle tavole approvate (giro 4), per vedere e provare tutto;
 * - in produzione restituisce `null`, e gli ingressi non si mostrano (nessun vuoto, nessun errore).
 * Quando l'endpoint esce non cambia nient'altro nell'app.
 */
export type StudentPhaseKey = 'AWAITING' | 'TEORIA' | 'PRATICA' | 'PATENTATO';

const missing = (e: unknown) => e instanceof RegloApiError && (e.status === 404 || e.status === 405 || e.status === 501);

async function withFallback(load: () => Promise<TimelinePayload>, mock: () => TimelinePayload): Promise<TimelinePayload | null> {
  try {
    return await load();
  } catch (e) {
    if (missing(e)) return __DEV__ ? mock() : null;
    // Un intoppo di rete: react-query tiene l'ultima risposta buona (cache persistita) e riprova.
    throw e;
  }
}

/** I kind che l'app sa disegnare: una tappa nuova o sconosciuta dal server si salta (niente icona né frase = niente riga). */
const KNOWN: ReadonlySet<TimelineKind> = new Set<TimelineKind>([
  'enrollment', 'dossier_complete', 'theory_lessons', 'theory_ready', 'theory_exam', 'pink_sheet',
  'first_lesson', 'required_lessons', 'driving_ready', 'driving_exam', 'license',
]);
/** Risposta vera (backend REG-1005): si tengono solo le tappe note; un percorso rimasto vuoto sparisce. */
export function sanitizeTimeline(p: TimelinePayload | null): TimelinePayload | null {
  if (!p || !Array.isArray(p.paths)) return p;
  const paths = p.paths
    .map((path) => ({ ...path, items: (path.items ?? []).filter((i) => KNOWN.has(i.kind)) }))
    .filter((path) => path.items.length > 0);
  return { ...p, paths };
}

export const fetchMyTimeline = (phase: StudentPhaseKey) =>
  withFallback(() => regloApi.getMyTimeline(), () => mockForPhase(phase)).then(sanitizeTimeline);

export const fetchStudentTimeline = (studentId: string) =>
  withFallback(() => regloApi.getStudentTimeline(studentId), () => mockStaff()).then(sanitizeTimeline);

/* ── Dati finti: le tappe delle tavole (Giulia in pratica, Marco in teoria, Aurora in attesa e patentata) ──── */

const d = (iso: string) => `${iso}T09:00:00.000Z`;
const NOW = d('2026-12-27');
const one = (items: TimelineItem[], label = 'Patente B'): TimelinePayload => ({ now: NOW, paths: [{ id: 'mock', label, items }] });

const PRATICA: TimelineItem[] = [
  { id: 'enrollment', kind: 'enrollment', at: d('2026-09-14'), state: 'done', schoolName: 'Autoscuola Reglo Torino' },
  { id: 'dossier', kind: 'dossier_complete', at: d('2026-10-12'), state: 'done' },
  { id: 'theory-lessons', kind: 'theory_lessons', at: d('2026-10-30'), state: 'done', count: { done: 22, total: 22 } },
  { id: 'exam:t1', kind: 'theory_exam', at: d('2026-11-26'), state: 'done', attempt: 1, outcome: 'passed', place: 'Motorizzazione di Torino', ref: { type: 'exam', id: 'mock-t1' } },
  { id: 'pink:1', kind: 'pink_sheet', at: d('2026-11-26'), state: 'done', validUntil: d('2027-11-26') },
  { id: 'first-lesson', kind: 'first_lesson', at: d('2026-12-01'), state: 'done', instructorName: 'Luca Bianchi', ref: { type: 'lesson', id: 'mock-l1' } },
  { id: 'required', kind: 'required_lessons', at: d('2026-12-21'), state: 'done', count: { done: 6, total: 6 }, missing: null },
  { id: 'exam:g1', kind: 'driving_exam', at: '2027-01-14T08:30:00.000Z', state: 'next', attempt: 1, place: 'Motorizzazione di Torino', ref: { type: 'exam', id: 'mock-g1' } },
  { id: 'license', kind: 'license', at: null, state: 'upcoming', deadline: d('2027-11-26') },
];

const TEORIA: TimelineItem[] = [
  { id: 'enrollment', kind: 'enrollment', at: d('2026-11-02'), state: 'done', schoolName: 'Autoscuola Reglo Torino' },
  { id: 'dossier', kind: 'dossier_complete', at: d('2026-11-06'), state: 'done' },
  { id: 'theory-lessons', kind: 'theory_lessons', at: d('2026-12-14'), state: 'done', count: { done: 20, total: 20 } },
  { id: 'exam:t1', kind: 'theory_exam', at: '2027-01-14T08:00:00.000Z', state: 'next', attempt: 1, place: 'Motorizzazione di Torino', ref: { type: 'exam', id: 'mock-t1' } },
  { id: 'pink:1', kind: 'pink_sheet', at: null, state: 'upcoming' },
  { id: 'first-lesson', kind: 'first_lesson', at: null, state: 'upcoming' },
  { id: 'license', kind: 'license', at: null, state: 'upcoming' },
];

const ATTESA: TimelineItem[] = [
  { id: 'enrollment', kind: 'enrollment', at: d('2026-12-21'), state: 'done', schoolName: 'Autoscuola Reglo Torino' },
  { id: 'dossier', kind: 'dossier_complete', at: d('2026-12-23'), state: 'done' },
  { id: 'theory-lessons', kind: 'theory_lessons', at: null, state: 'upcoming' },
  { id: 'exam:t1', kind: 'theory_exam', at: null, state: 'upcoming', attempt: 1 },
  { id: 'pink:1', kind: 'pink_sheet', at: null, state: 'upcoming' },
  { id: 'first-lesson', kind: 'first_lesson', at: null, state: 'upcoming' },
  { id: 'license', kind: 'license', at: null, state: 'upcoming' },
];

const PATENTATO: TimelineItem[] = [
  { id: 'enrollment', kind: 'enrollment', at: d('2026-03-02'), state: 'done', schoolName: 'Autoscuola Reglo Torino' },
  { id: 'dossier', kind: 'dossier_complete', at: d('2026-03-13'), state: 'done' },
  { id: 'exam:t1', kind: 'theory_exam', at: d('2026-06-18'), state: 'done', attempt: 1, outcome: 'passed', ref: { type: 'exam', id: 'mock-t1' } },
  { id: 'pink:1', kind: 'pink_sheet', at: d('2026-06-18'), state: 'done', validUntil: d('2027-06-18') },
  { id: 'first-lesson', kind: 'first_lesson', at: d('2026-07-06'), state: 'done', instructorName: 'Luca Bianchi', ref: { type: 'lesson', id: 'mock-l1' } },
  { id: 'required', kind: 'required_lessons', at: d('2026-11-24'), state: 'done', count: { done: 3, total: 3 } },
  { id: 'exam:g1', kind: 'driving_exam', at: d('2026-12-17'), state: 'done', attempt: 1, outcome: 'passed', ref: { type: 'exam', id: 'mock-g1' } },
  { id: 'license', kind: 'license', at: d('2026-12-17'), state: 'done' },
];

const STAFF: TimelineItem[] = [
  { id: 'enrollment', kind: 'enrollment', at: d('2026-09-14'), state: 'done', schoolName: 'Autoscuola Reglo Torino' },
  { id: 'dossier', kind: 'dossier_complete', at: d('2026-10-12'), state: 'done' },
  { id: 'exam:t0', kind: 'theory_exam', at: d('2026-11-10'), state: 'done', attempt: 1, outcome: 'failed', ref: { type: 'exam', id: 'mock-t0' } },
  { id: 'exam:t1', kind: 'theory_exam', at: d('2026-11-26'), state: 'done', attempt: 2, outcome: 'passed', ref: { type: 'exam', id: 'mock-t1' } },
  { id: 'pink:1', kind: 'pink_sheet', at: d('2026-11-26'), state: 'done', validUntil: d('2027-11-26') },
  { id: 'first-lesson', kind: 'first_lesson', at: d('2026-12-01'), state: 'done', instructorName: 'Luca Bianchi', ref: { type: 'lesson', id: 'mock-l1' } },
  { id: 'required', kind: 'required_lessons', at: d('2026-12-21'), state: 'done', count: { done: 6, total: 6 }, missing: null },
  { id: 'ready', kind: 'driving_ready', at: d('2026-12-22'), state: 'done', markedBy: { name: 'Luca Bianchi', at: d('2026-12-22') } },
  { id: 'exam:g1', kind: 'driving_exam', at: '2027-01-14T08:30:00.000Z', state: 'next', attempt: 1, place: 'Motorizzazione di Torino', ref: { type: 'exam', id: 'mock-g1' } },
  { id: 'license', kind: 'license', at: null, state: 'upcoming', deadline: d('2027-11-26') },
];

function mockForPhase(phase: StudentPhaseKey): TimelinePayload {
  if (phase === 'AWAITING') return one(ATTESA);
  if (phase === 'TEORIA') return one(TEORIA);
  if (phase === 'PATENTATO') return one(PATENTATO);
  return one(PRATICA);
}

const mockStaff = () => one(STAFF);

/** I dati finti per fase (o dello staff): servono alle scene di prova e alle catture. */
export const timelineMock = (k: StudentPhaseKey | 'STAFF'): TimelinePayload => (k === 'STAFF' ? mockStaff() : mockForPhase(k));
