import type {
  AgendaColorCriterion,
  AgendaColorExceptions,
  AgendaColorOverrides,
  AutoscuolaStudent,
  AutoscuolaVehicle,
} from '../types/regloApi';
import { isMotoLicenseCategory } from './license';

/**
 * Colore dei blocchi guida in agenda — porta lato mobile della logica web
 * `reglo/lib/autoscuole/agenda-color-criterion.ts` (pannello "Aspetto").
 *
 * Vale SOLO per le guide individuali normali: esami, gruppi, blocchi istruttore
 * e stati no-show/annullata mantengono sempre il loro colore per tipo/stato.
 * Il criterio ("durata" default | "patente"), gli override per-voce e le
 * eccezioni pre-costruite arrivano dai settings company (`AutoscuolaSettings`,
 * già esposti da `GET /api/autoscuole/settings`). Gli hex, le soglie e l'ordine
 * delle eccezioni sono allineati 1:1 al web per coerenza cross-platform.
 *
 * Le guide a cambio automatico NON hanno un colore loro (REG-622): tengono il
 * colore del criterio e prendono un BORDO, se il titolare tiene acceso
 * "Contrassegna le guide con mezzi automatici".
 */

export const AGENDA_COLOR_CRITERIA = ['durata', 'patente'] as const;
export const DEFAULT_AGENDA_COLOR_CRITERION: AgendaColorCriterion = 'durata';

export function asAgendaColorCriterion(value: unknown): AgendaColorCriterion {
  return AGENDA_COLOR_CRITERIA.includes(value as AgendaColorCriterion)
    ? (value as AgendaColorCriterion)
    : DEFAULT_AGENDA_COLOR_CRITERION;
}

// ─── Voci colore ──────────────────────────────────────────────────────────────
export type AgendaColorEntry = {
  key: string;
  label: string;
  short: string;
  bgHex: string;
  /** rgba dell'ombra in tinta (come il web). */
  shadowRgba: string;
  /** Voce madre (patenti, REG-461): finché non personalizzata ne eredita il colore. */
  parent?: string;
};

const ENTRY = (
  key: string,
  label: string,
  short: string,
  bgHex: string,
  shadowRgba: string,
  parent?: string,
): AgendaColorEntry => ({ key, label, short, bgHex, shadowRgba, ...(parent ? { parent } : {}) });

/** Bucket del criterio "durata" (default storici dei blocchi). */
export const DURATION_COLOR_ENTRIES: AgendaColorEntry[] = [
  ENTRY('d30', 'Fino a 30 minuti', '30 min', '#E3EEFF', 'rgba(59,130,246,0.22)'),
  ENTRY('d45', '31–45 minuti', '45 min', '#EAF7CE', 'rgba(132,204,22,0.22)'),
  ENTRY('d60', '46–60 minuti', '60 min', '#FCEFC7', 'rgba(245,158,11,0.22)'),
  ENTRY('d90', '61–90 minuti', '90 min', '#F9DDF3', 'rgba(217,70,239,0.22)'),
  ENTRY('d90plus', 'Oltre 90 minuti', '> 90', '#FBD9DD', 'rgba(244,63,94,0.22)'),
];

// Quadricicli (REG-588): famiglia propria, la B1 eredita dalla AMQ.
const QUAD_BG = '#FFF1CF';
const QUAD_SHADOW = 'rgba(234,179,8,0.22)';
const C_BG = '#FCEFC7';
const C_SHADOW = 'rgba(245,158,11,0.22)';
const D_BG = '#F9DDF3';
const D_SHADOW = 'rgba(217,70,239,0.22)';

/** Una voce per ogni patente gestita (REG-461, allineato 1:1 al web). */
export const LICENSE_COLOR_ENTRIES: AgendaColorEntry[] = [
  ENTRY('b', 'Patente B', 'B', '#E3EEFF', 'rgba(59,130,246,0.22)'),
  ENTRY('be', 'Patente BE', 'BE', '#E6E9FF', 'rgba(99,102,241,0.22)'),
  ENTRY('amq', 'AM quadriciclo (microcar)', 'AM quadr.', QUAD_BG, QUAD_SHADOW),
  ENTRY('b1', 'Patente B1', 'B1', QUAD_BG, QUAD_SHADOW, 'amq'),
  ENTRY('am', 'Patente AM', 'AM', '#EAF7CE', 'rgba(132,204,22,0.22)'),
  ENTRY('a1', 'Patente A1', 'A1', '#D6F5E3', 'rgba(16,185,129,0.22)'),
  ENTRY('a2', 'Patente A2', 'A2', '#FFE8D1', 'rgba(249,115,22,0.22)'),
  ENTRY('a', 'Patente A', 'A', '#FBD9DD', 'rgba(244,63,94,0.22)'),
  ENTRY('c', 'Patente C', 'C', C_BG, C_SHADOW),
  ENTRY('ce', 'Patente CE', 'CE', C_BG, C_SHADOW, 'c'),
  ENTRY('c1', 'Patente C1', 'C1', C_BG, C_SHADOW, 'c'),
  ENTRY('c1e', 'Patente C1E', 'C1E', C_BG, C_SHADOW, 'c'),
  ENTRY('d', 'Patente D', 'D', D_BG, D_SHADOW),
  ENTRY('de', 'Patente DE', 'DE', D_BG, D_SHADOW, 'd'),
  ENTRY('d1', 'Patente D1', 'D1', D_BG, D_SHADOW, 'd'),
  ENTRY('d1e', 'Patente D1E', 'D1E', D_BG, D_SHADOW, 'd'),
  ENTRY('cqc', 'CQC merci', 'CQC merci', C_BG, C_SHADOW, 'c'),
  ENTRY('cqcp', 'CQC persone', 'CQC persone', D_BG, D_SHADOW, 'd'),
  ENTRY('adr', 'ADR (merci pericolose)', 'ADR', '#E4E8EE', 'rgba(71,85,105,0.2)'),
  ENTRY('none', 'Patente non impostata', 'Nessuna', '#F3F4F8', 'rgba(100,116,139,0.16)'),
];

const licenseEntryByKey = new Map(LICENSE_COLOR_ENTRIES.map((e) => [e.key, e]));

/** Override effettivo: quello della voce, altrimenti quello della voce madre. */
export function resolveColorOverride(
  entry: AgendaColorEntry,
  overrides: Record<string, string> | undefined,
): string | null {
  if (!overrides) return null;
  return overrides[entry.key] ?? (entry.parent ? overrides[entry.parent] ?? null : null);
}

/** Bucket durata per minuti (stesse soglie storiche del web). */
export function durationColorEntry(minutes: number): AgendaColorEntry {
  if (minutes <= 30) return DURATION_COLOR_ENTRIES[0];
  if (minutes <= 45) return DURATION_COLOR_ENTRIES[1];
  if (minutes <= 60) return DURATION_COLOR_ENTRIES[2];
  if (minutes <= 90) return DURATION_COLOR_ENTRIES[3];
  return DURATION_COLOR_ENTRIES[4];
}

/**
 * Risolve il tag patente ("B", "B autom.", "AM", …) nella voce colore. Il
 * suffisso " autom." non cambia colore: "B autom." è una B (lo dice il bordo).
 */
export function licenseColorEntryForTag(tag: string | null | undefined): AgendaColorEntry {
  const none = licenseEntryByKey.get('none')!;
  if (!tag) return none;
  const t = tag.trim().toUpperCase();
  if (!t) return none;
  const exact = licenseEntryByKey.get(t.split(/\s+/)[0].toLowerCase());
  if (exact && exact.key !== 'none') return exact;
  if (t.startsWith('AD')) return licenseEntryByKey.get('adr')!;
  if (t.startsWith('AM')) return licenseEntryByKey.get('am')!;
  if (t.startsWith('A1')) return licenseEntryByKey.get('a1')!;
  if (t.startsWith('A2')) return licenseEntryByKey.get('a2')!;
  if (t.startsWith('A')) return licenseEntryByKey.get('a')!;
  if (t.startsWith('BE')) return licenseEntryByKey.get('be')!;
  if (t.startsWith('B')) return licenseEntryByKey.get('b')!;
  if (t.startsWith('C')) return licenseEntryByKey.get('c')!;
  if (t.startsWith('D')) return licenseEntryByKey.get('d')!;
  return none;
}

/** Costruisce il tag patente della guida dall'allievo (categoria + " autom."). */
export function licenseTagForStudent(student?: AutoscuolaStudent | null): string | null {
  const category = student?.licenseCategory?.trim();
  if (!category) return null;
  return student?.transmission === 'automatic' ? `${category} autom.` : category;
}

// ─── Eccezioni pre-costruite ──────────────────────────────────────────────────
export type AgendaColorException = {
  key: string;
  label: string;
  description: string;
  defaultEnabled: boolean;
  /** Criteri in cui l'eccezione ha senso (mostrata + applicata solo lì). */
  criteria: AgendaColorCriterion[];
  entry: AgendaColorEntry;
};

export const AGENDA_COLOR_EXCEPTIONS: AgendaColorException[] = [
  {
    key: 'exam_ready',
    label: "Pronti per l'esame in evidenza",
    description:
      'Le guide degli allievi segnati “Pronto per l\'esame” si accendono di viola.',
    defaultEnabled: false,
    criteria: ['durata', 'patente'],
    entry: ENTRY('exam_ready', "Pronto per l'esame", 'Esame', '#F0E9FF', 'rgba(139,92,246,0.22)'),
  },
  {
    key: 'moto',
    label: 'Guide moto in evidenza',
    description:
      'Tutte le guide degli allievi con patente moto (AM, A1, A2, A) hanno lo stesso colore arancio, come i gruppi moto.',
    defaultEnabled: false,
    criteria: ['durata', 'patente'],
    entry: ENTRY('moto', 'Guida moto', 'Moto', '#FFEDD5', 'rgba(249,115,22,0.22)'),
  },
];

/** Normalizza il JSON grezzo delle eccezioni: solo chiavi note, default dal registry. */
export function asAgendaColorExceptions(value: unknown): AgendaColorExceptions {
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const out: AgendaColorExceptions = {};
  for (const exc of AGENDA_COLOR_EXCEPTIONS) {
    out[exc.key] = typeof raw[exc.key] === 'boolean' ? (raw[exc.key] as boolean) : exc.defaultEnabled;
  }
  return out;
}

// ─── Overrides del titolare ───────────────────────────────────────────────────
const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const OVERRIDE_NAMESPACES = ['durata', 'patente', 'eccezioni'] as const;

const VALID_OVERRIDE_KEYS: Record<(typeof OVERRIDE_NAMESPACES)[number], Set<string>> = {
  durata: new Set(DURATION_COLOR_ENTRIES.map((e) => e.key)),
  patente: new Set(LICENSE_COLOR_ENTRIES.map((e) => e.key)),
  eccezioni: new Set(AGENDA_COLOR_EXCEPTIONS.map((e) => e.key)),
};

/** Normalizza il JSON grezzo dei limits: solo chiavi note + hex validi. */
export function asAgendaColorOverrides(value: unknown): AgendaColorOverrides {
  const out: AgendaColorOverrides = {};
  if (!value || typeof value !== 'object') return out;
  for (const namespace of OVERRIDE_NAMESPACES) {
    const raw = (value as Record<string, unknown>)[namespace];
    if (!raw || typeof raw !== 'object') continue;
    const rec: Record<string, string> = {};
    for (const [key, hex] of Object.entries(raw)) {
      if (VALID_OVERRIDE_KEYS[namespace].has(key) && typeof hex === 'string' && HEX_RE.test(hex)) {
        rec[key] = hex.toUpperCase();
      }
    }
    if (Object.keys(rec).length) out[namespace] = rec;
  }
  return out;
}

// ─── Stile del blocco ─────────────────────────────────────────────────────────
const hexToRgb = (hex: string): [number, number, number] | null => {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};


// ─── Resa «brillante» dei blocchi (Tiziano 13/12/2026, tavola 34) ────────────
/*
 * Modello: il blocco ESAME dell'agenda web (`AutoscuoleAgendaPage.tsx`: fondo
 * #F5F0FF, niente bordo, alone viola morbido, titolo violet-700, orario
 * violet-500). La vivacità sta nel testo nella stessa tinta, il fondo resta
 * chiaro (dal 22/12/2026 più pieno, per distinguere le tinte). La stessa ricetta vale per OGNI colore scelto in «Aspetto
 * agenda» (blu compreso): si tiene la tinta (hue) e si fissano luce e
 * saturazione in OKLCH, così tutti i colori hanno la stessa luminosità
 * percepita (niente gialli fluorescenti, niente blu cupi). I grigi scelti
 * apposta restano grigi. Contrasto: nome ≥ 5,8, orario ≥ 4,4 su tutti i 21
 * colori del selettore e dei predefiniti.
 *
 * È l'UNICO punto da cui escono i colori dei blocchi: guide (criterio ed
 * eccezioni), esami, gruppi, esame-domani (`utils/agendaLook`).
 */
export type AgendaBlockLook = {
  /** Fondo chiaro e pieno nella tinta. */
  fill: string;
  /** Nome / titolo: la tinta piena. */
  ink: string;
  /** Orario e righe secondarie: la tinta media. */
  sub: string;
  /** Colore dell'alone (rgba, 24%). */
  glow: string;
};

// 22/12/2026: il fondo quasi bianco (l 0.958, c 0.036) rendeva le tinte di
// «Aspetto agenda» quasi uguali (Robatto). Fondo più pieno e più scuro, nome e
// orario più scuri per tenere il contrasto (nome ≥ 6,2, orario ≥ 5,0).
const BLOCK_FILL = { l: 0.9, c: 0.085 };
const BLOCK_INK = { l: 0.42, c: 0.2 };
const BLOCK_SUB = { l: 0.47, c: 0.17 };
const BLOCK_GLOW = { l: 0.62, c: 0.18, alpha: 0.24 };
/**
 * Grigio voluto o tinta chiara? Si guarda il croma RELATIVO (rispetto al
 * massimo possibile a quella luce e tinta): un pastello (#E3EEFF) è una tinta
 * piena e resta colore, uno slate (#64748B) è un grigio e resta quasi grigio.
 * Sotto GREY_REL_LOW è grigio, sopra GREY_REL_HIGH tinta piena.
 */
const GREY_REL_LOW = 0.12;
const GREY_REL_HIGH = 0.3;

/** Croma massimo nello schermo per luce e tinta date (ricerca binaria). */
function maxChroma(L: number, h: number): number {
  let lo = 0;
  let hi = 0.4;
  for (let i = 0; i < 24; i += 1) {
    const mid = (lo + hi) / 2;
    if (oklchToLinear(L, mid, h).every((v) => v >= -0.0005 && v <= 1.0005)) lo = mid;
    else hi = mid;
  }
  return lo;
}

const srgbToLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const linearToSrgb = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function toOklch(rgb: [number, number, number]): { l: number; c: number; h: number } {
  const [r, g, b] = rgb.map((v) => srgbToLinear(v / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: L, c: Math.hypot(A, B), h: Math.atan2(B, A) };
}

function oklchToLinear(L: number, C: number, h: number): [number, number, number] {
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** OKLCH → sRGB, togliendo croma finché il colore sta nello schermo. */
function oklchToRgb(L: number, C: number, h: number): [number, number, number] {
  let c = C;
  let lin = oklchToLinear(L, c, h);
  while (c > 0 && lin.some((v) => v < -0.0005 || v > 1.0005)) {
    c = Math.max(0, c - 0.002);
    lin = oklchToLinear(L, c, h);
  }
  return lin.map((v) => Math.round(linearToSrgb(Math.min(1, Math.max(0, v))) * 255)) as [number, number, number];
}

const toHex = (r: number, g: number, b: number): string =>
  '#' + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('').toUpperCase();

const lookCache = new Map<string, AgendaBlockLook>();

/** Fondo, nome, orario e alone di un blocco per il colore (hex) scelto. */
export function agendaBlockLook(hex: string): AgendaBlockLook {
  const key = hex.toUpperCase();
  const hit = lookCache.get(key);
  if (hit) return hit;
  const rgb = hexToRgb(key) ?? [17, 17, 17];
  const { l, c, h } = toOklch(rgb);
  const rel = c / Math.max(1e-6, maxChroma(l, h));
  const t = Math.min(1, Math.max(0, (rel - GREY_REL_LOW) / (GREY_REL_HIGH - GREY_REL_LOW)));
  const k = t * t;
  const at = (p: { l: number; c: number }) => toHex(...oklchToRgb(p.l, p.c * k, h));
  const [gr, gg, gb] = oklchToRgb(BLOCK_GLOW.l, BLOCK_GLOW.c * k, h);
  const look: AgendaBlockLook = {
    fill: at(BLOCK_FILL),
    ink: at(BLOCK_INK),
    sub: at(BLOCK_SUB),
    glow: `rgba(${gr},${gg},${gb},${BLOCK_GLOW.alpha})`,
  };
  lookCache.set(key, look);
  return look;
}

/** Stile del blocco di una voce colore (criterio o eccezione), più il bordo
 * delle guide automatiche quando serve (REG-622). */
export type AgendaBlockStyle = AgendaBlockLook & {
  /** = `fill` (nome storico, usato dall'anteprima del pannello). */
  backgroundColor: string;
  borderWidth?: number;
  borderColor?: string;
};

/** Colore del blocco per una voce (default o override del titolare). */
export function agendaBlockStyle(
  entry: AgendaColorEntry,
  overrideHex?: string | null,
): AgendaBlockStyle {
  const look = agendaBlockLook(vividHex(entry, overrideHex));
  return { ...look, backgroundColor: look.fill };
}

export function mixWithWhite(hex: string, white: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const [r, g, b] = rgb;
  return toHex(r + (255 - r) * white, g + (255 - g) * white, b + (255 - b) * white);
}

// ─── Config risolta + risoluzione per-guida ───────────────────────────────────
export type AgendaColorConfig = {
  criterion: AgendaColorCriterion;
  overrides: AgendaColorOverrides;
  exceptions: AgendaColorExceptions;
  /** Contrassegno guide automatiche (REG-622): color null = nero standard. */
  automaticMarker: { enabled: boolean; color: string | null };
};

/** Nero standard del bordo delle guide automatiche (come sul web). */
export const DEFAULT_AUTOMATIC_MARKER_COLOR = '#111111';
/** Spessore del bordo: deve leggersi anche sui blocchi stretti della settimana. */
export const AUTOMATIC_MARKER_WIDTH = 2;

/** Estrae/normalizza la config dai settings company (default sicuri se assenti). */
export function resolveAgendaColorConfig(settings?: {
  agendaColorCriterion?: unknown;
  agendaColorOverrides?: unknown;
  agendaColorExceptions?: unknown;
  automaticLessonMarker?: unknown;
  automaticLessonMarkerColor?: unknown;
} | null): AgendaColorConfig {
  const markerColor = settings?.automaticLessonMarkerColor;
  return {
    criterion: asAgendaColorCriterion(settings?.agendaColorCriterion),
    overrides: asAgendaColorOverrides(settings?.agendaColorOverrides),
    exceptions: asAgendaColorExceptions(settings?.agendaColorExceptions),
    // Il backend risolve già l'eredità dai setting vecchi; se il campo manca
    // (backend precedente) si resta sul default: acceso.
    automaticMarker: {
      enabled: settings?.automaticLessonMarker !== false,
      color: typeof markerColor === 'string' && HEX_RE.test(markerColor) ? markerColor.toUpperCase() : null,
    },
  };
}

export type GuideColorContext = {
  durationMin: number;
  student?: AutoscuolaStudent | null;
  vehicle?: AutoscuolaVehicle | null;
};

const isAutomaticGuide = (ctx: GuideColorContext): boolean =>
  ctx.vehicle?.transmission === 'automatic' || ctx.student?.transmission === 'automatic';

/** Colore del bordo per la guida, o null se non è automatica o il contrassegno è spento. */
export function automaticMarkerColorFor(
  ctx: GuideColorContext,
  config: AgendaColorConfig,
): string | null {
  if (!config.automaticMarker.enabled || !isAutomaticGuide(ctx)) return null;
  return config.automaticMarker.color ?? DEFAULT_AUTOMATIC_MARKER_COLOR;
}

/** Predicati delle eccezioni (mirror dei predicati web in AutoscuoleAgendaPage). */
const EXCEPTION_MATCHERS: Record<string, (ctx: GuideColorContext) => boolean> = {
  exam_ready: (ctx) => ctx.student?.examReady === true,
  moto: (ctx) => isMotoLicenseCategory(ctx.student?.licenseCategory),
};

/**
 * Risolve lo stile del blocco per una guida individuale normale. Le eccezioni
 * attive e pertinenti al criterio VINCONO (prima che matcha, ordine registry);
 * altrimenti si applica il criterio (durata|patente). Restituisce `null` per le
 * guide che non vanno colorate col criterio (chiamante: esami/gruppi/blocchi e
 * stati annullata/assente restano col loro colore).
 */
export function resolveGuideBlockStyle(
  ctx: GuideColorContext,
  config: AgendaColorConfig,
): AgendaBlockStyle | null {
  const base = resolveGuideTint(ctx, config);
  const marker = automaticMarkerColorFor(ctx, config);
  return marker ? { ...base, borderWidth: AUTOMATIC_MARKER_WIDTH, borderColor: marker } : base;
}

function resolveGuideTint(ctx: GuideColorContext, config: AgendaColorConfig): AgendaBlockStyle {
  // Eccezioni: prima che matcha vince (solo se attiva e valida per il criterio).
  for (const exc of AGENDA_COLOR_EXCEPTIONS) {
    if (!config.exceptions[exc.key]) continue;
    if (!exc.criteria.includes(config.criterion)) continue;
    if (EXCEPTION_MATCHERS[exc.key]?.(ctx)) {
      return agendaBlockStyle(exc.entry, config.overrides.eccezioni?.[exc.key]);
    }
  }
  // Criterio.
  if (config.criterion === 'patente') {
    const entry = licenseColorEntryForTag(licenseTagForStudent(ctx.student));
    return agendaBlockStyle(entry, resolveColorOverride(entry, config.overrides.patente));
  }
  const entry = durationColorEntry(ctx.durationMin);
  return agendaBlockStyle(entry, config.overrides.durata?.[entry.key]);
}

// ─── Editing (pannello "Aspetto agenda" owner) ────────────────────────────────
// Palette curata del picker — stessi 16 swatch del web (`INSTRUCTOR_COLOR_CHOICES`)
// così la scelta resta coerente cross-platform. Nei blocchi vengono poi
// resi «brillanti» da `agendaBlockLook`.
export type AgendaSwatch = { hex: string; name: string };
export const AGENDA_SWATCHES: AgendaSwatch[] = [
  { hex: '#EC4899', name: 'Rosa' },
  { hex: '#0EA5E9', name: 'Azzurro' },
  { hex: '#10B981', name: 'Smeraldo' },
  { hex: '#F59E0B', name: 'Ambra' },
  { hex: '#8B5CF6', name: 'Viola' },
  { hex: '#F43F5E', name: 'Corallo' },
  { hex: '#14B8A6', name: 'Teal' },
  { hex: '#F97316', name: 'Arancio' },
  { hex: '#3B82F6', name: 'Blu' },
  { hex: '#6366F1', name: 'Indaco' },
  { hex: '#84CC16', name: 'Lime' },
  { hex: '#06B6D4', name: 'Ciano' },
  { hex: '#D946EF', name: 'Fucsia' },
  { hex: '#EF4444', name: 'Rosso' },
  { hex: '#EAB308', name: 'Giallo' },
  { hex: '#64748B', name: 'Grigio' },
];

/** Le voci colore del criterio attivo (bucket durata o palette patenti). */
export function entriesForCriterion(criterion: AgendaColorCriterion): AgendaColorEntry[] {
  return criterion === 'patente' ? LICENSE_COLOR_ENTRIES : DURATION_COLOR_ENTRIES;
}

/** Il namespace override del criterio attivo. */
export function overrideNamespaceForCriterion(
  criterion: AgendaColorCriterion,
): 'durata' | 'patente' {
  return criterion === 'patente' ? 'patente' : 'durata';
}

/** Le eccezioni pertinenti al criterio attivo (mostrate + applicabili solo lì). */
export function exceptionsForCriterion(criterion: AgendaColorCriterion): AgendaColorException[] {
  return AGENDA_COLOR_EXCEPTIONS.filter((e) => e.criteria.includes(criterion));
}

/** Colore di anteprima (il fondo del blocco) per una voce + eventuale override. */
export function previewColor(entry: AgendaColorEntry, overrideHex?: string | null): string {
  return agendaBlockStyle(entry, overrideHex).backgroundColor;
}

const rgbaToHex = (rgba: string): string | null => {
  const m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(rgba);
  if (!m) return null;
  return '#' + [1, 2, 3].map((i) => Number(m[i]).toString(16).padStart(2, '0')).join('').toUpperCase();
};

/**
 * Colore IDENTITÀ pieno/vivo di una voce (per swatch e pallini del pannello
 * "Aspetto agenda"): la hue satura da cui deriva la tinta soft del blocco. Con
 * override si usa direttamente l'hex scelto (già vivo). NB: i blocchi in agenda
 * prendono la resa «brillante» (`agendaBlockLook`) — qui serve la versione riconoscibile.
 */
export function vividHex(entry: AgendaColorEntry, overrideHex?: string | null): string {
  if (overrideHex) return overrideHex.toUpperCase();
  return rgbaToHex(entry.shadowRgba) ?? entry.bgHex;
}
