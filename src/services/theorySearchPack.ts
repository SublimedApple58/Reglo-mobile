import { useSyncExternalStore } from 'react';
import * as FileSystem from 'expo-file-system/legacy';
import { apiDownloadInfo } from './apiClient';
import { APP_BLOCKED } from './appBlocked';
import { buildQuestionIndex, isQuizSearchPack, type QuestionIndex } from '../features/theorySearch/questions';

/*
 * Il pacchetto delle domande per la ricerca della teoria (piano 027, fase 4). `GET /api/autoscuole/quiz/ricerca`
 * (~260 KB gzip) si scarica in anticipo, appena si apre la Teoria, e resta sul disco con il suo ETag: alle aperture
 * dopo si legge dal file e si chiede al server solo «è cambiato?» (`If-None-Match` → 304). Funziona anche senza rete.
 *
 * Niente blocca la UI: lo scarico lo fa il nativo dritto su file (`downloadAsync`), la lettura e l'indice partono
 * dopo le interazioni e l'indice si costruisce a blocchi cedendo il thread JS. Un allievo con l'app bloccata riceve
 * `code: "APP_BLOCKED"` (403 qui, 400 altrove: si guarda il code, mai lo status): il gruppo Domande sparisce.
 */

const PATH = '/api/autoscuole/quiz/ricerca';
const DIR = `${FileSystem.documentDirectory ?? ''}theory-search/`;
/** Riconferma col server al più ogni 10 minuti (304 = poche centinaia di byte). */
const REVALIDATE_MS = 10 * 60_000;
/** Dopo un errore di rete si riprova alla prossima apertura, non prima di 30 s. */
const RETRY_MS = 30_000;

export type QuestionPackState =
  /** `loading`: non c'è ancora niente (solo la prima volta: ossi). `none`: niente gruppo (rete giù al primo giro, app bloccata). */
  | { status: 'loading' | 'none'; data: null; readyAt: 0 }
  | { status: 'ready'; data: QuestionIndex; readyAt: number };

const LOADING: QuestionPackState = { status: 'loading', data: null, readyAt: 0 };
const NONE: QuestionPackState = { status: 'none', data: null, readyAt: 0 };

let company: string | null = null;
let state: QuestionPackState = LOADING;
let running = false;
let checkedAt = 0;
let failedAt = 0;
/** Cresce a ogni cambio di autoscuola: un lavoro vecchio non scrive sullo stato nuovo. */
let gen = 0;
const listeners = new Set<() => void>();

const set = (next: QuestionPackState) => {
  state = next;
  listeners.forEach((fn) => fn());
};

const safe = (c: string) => c.replace(/[^A-Za-z0-9_-]/g, '_');
const bodyFile = (c: string) => `${DIR}${safe(c)}.json`;
const metaFile = (c: string) => `${DIR}${safe(c)}.meta.json`;
const tick = () => new Promise<void>((r) => setTimeout(r, 0));

type Meta = { etag: string | null; version: string };

async function readJson(file: string): Promise<unknown> {
  const info = await FileSystem.getInfoAsync(file);
  if (!info.exists) return null;
  try {
    return JSON.parse(await FileSystem.readAsStringAsync(file));
  } catch {
    return null;
  }
}

/** Il corpo `{ success, data }` (o il pacchetto nudo) → l'indice, a blocchi. */
async function indexFrom(body: unknown, g: number): Promise<QuestionIndex | null> {
  const pack = (body as { data?: unknown } | null)?.data ?? body;
  if (!isQuizSearchPack(pack)) return null;
  return buildQuestionIndex(pack, tick, () => g !== gen);
}

function headerOf(headers: Record<string, string> | undefined, name: string): string | null {
  if (!headers) return null;
  const k = Object.keys(headers).find((h) => h.toLowerCase() === name);
  return k ? headers[k] : null;
}

async function run(c: string, g: number) {
  await FileSystem.makeDirectoryAsync(DIR, { intermediates: true }).catch(() => {});
  // 1. Dal disco (aperture dopo la prima, anche senza rete).
  let meta = (await readJson(metaFile(c))) as Meta | null;
  if (state.status !== 'ready' && meta) {
    const idx = await indexFrom(await readJson(bodyFile(c)), g);
    if (g !== gen) return;
    if (idx) set({ status: 'ready', data: idx, readyAt: Date.now() });
    else meta = null;
  }
  // 2. Dal server: tutto la prima volta, poi solo se è cambiato.
  const { url, headers } = await apiDownloadInfo(PATH);
  const part = `${bodyFile(c)}.part`;
  const etag = state.status === 'ready' ? meta?.etag : null;
  const res = await FileSystem.downloadAsync(url, part, {
    headers: { Accept: 'application/json', ...headers, ...(etag ? { 'If-None-Match': etag } : {}) },
  });
  if (g !== gen) return;
  checkedAt = Date.now();
  if (res.status === 304) {
    await FileSystem.deleteAsync(part, { idempotent: true });
    return;
  }
  const body = await readJson(part);
  if (g !== gen) return;
  if (res.status < 200 || res.status >= 300) {
    await FileSystem.deleteAsync(part, { idempotent: true });
    if ((body as { code?: unknown } | null)?.code === APP_BLOCKED) {
      set(NONE);
      await FileSystem.deleteAsync(bodyFile(c), { idempotent: true });
      await FileSystem.deleteAsync(metaFile(c), { idempotent: true });
    }
    throw new Error(`ricerca: HTTP ${res.status}`);
  }
  const idx = await indexFrom(body, g);
  if (g !== gen || !idx) return;
  await FileSystem.moveAsync({ from: part, to: bodyFile(c) });
  const next: Meta = { etag: headerOf(res.headers, 'etag'), version: idx.version };
  await FileSystem.writeAsStringAsync(metaFile(c), JSON.stringify(next));
  if (state.status === 'ready' && state.data.version === idx.version) return;
  set({ status: 'ready', data: idx, readyAt: Date.now() });
}

/**
 * Prepara il pacchetto dell'autoscuola attiva: dal disco se c'è, poi una riconferma col server. Si chiama senza
 * aspettare (apertura della Teoria e della ricerca); più chiamate ravvicinate = un solo lavoro.
 */
export function ensureQuestionPack(c: string | null | undefined): void {
  if (!c) return;
  if (c !== company) {
    company = c;
    gen += 1;
    running = false;
    checkedAt = 0;
    failedAt = 0;
    set(LOADING);
  }
  const now = Date.now();
  if (running || now - checkedAt < REVALIDATE_MS || now - failedAt < RETRY_MS) return;
  running = true;
  const g = gen;
  run(c, g)
    .catch(() => {
      if (g !== gen) return;
      failedAt = Date.now();
      // Primo giro senza rete e senza niente sul disco: il gruppo non compare (niente ossi per sempre).
      if (state.status === 'loading') set(NONE);
    })
    .finally(() => {
      if (g === gen) running = false;
    });
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const snapshot = () => state;

export function useQuestionPack(): QuestionPackState {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** Quando il pacchetto è diventato pronto (le righe nate subito dopo entrano in dissolvenza al posto degli ossi). */
export const questionPackReadyAt = () => state.readyAt;

/** Una domanda del pacchetto (foglio della domanda). */
export const getPackQuestion = (id: number) => (state.status === 'ready' ? state.data.byId.get(id) ?? null : null);
