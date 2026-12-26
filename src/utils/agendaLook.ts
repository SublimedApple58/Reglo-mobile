import type { AutoscuolaAppointmentWithRelations } from '../types/regloApi';
import {
  agendaBlockLook,
  automaticMarkerColorFor,
  resolveGuideBlockStyle,
  type AgendaColorConfig,
} from './agendaColors';

/**
 * Aspetto di un evento dell'agenda (settimana, giorno, giorno della scuola):
 * UN solo punto per i colori dei blocchi. Dal 13/12/2026 (tavola 34) la resa è
 * quella «brillante» del blocco esame della web app, calcolata da
 * `agendaBlockLook` in `agendaColors`: fondo chiarissimo nella tinta, niente
 * bordo, alone morbido nella tinta, nome nella tinta piena, orario nella tinta
 * media. Doc: `docs/features/agenda-block-colors.md`.
 *
 * - `ring`: bordo delle guide col cambio automatico (REG-622).
 * - `muted`: annullata → grigio tenue. L'assente ha un grigio suo, leggibile.
 *
 * Priorità: annullata/assente > esame il giorno dopo (rosso) > criterio
 * colore (durata|patente + eccezioni).
 */
export type AgendaLook = {
  /** Sempre null dal 13/12 (niente barretta); resta per i chiamanti. */
  bar: string | null;
  wash: string;
  text: string;
  sub: string;
  ring: string | null;
  muted: boolean;
  /** Colore dell'alone (rgba). L'ombra completa: `agendaBlockShadow(glow)`. */
  glow: string;
};

/** Ombra dei blocchi come `.agenda-card` della web app: alone neutro stretto + alone in tinta. */
export const agendaBlockShadow = (glow: string) => [
  { offsetX: 0, offsetY: 0, blurRadius: 3, spreadDistance: 0, color: 'rgba(15,23,42,0.10)' },
  { offsetX: 0, offsetY: 4, blurRadius: 12, spreadDistance: 0, color: glow },
];

const fromHex = (hex: string, ring: string | null = null): AgendaLook => {
  const l = agendaBlockLook(hex);
  return { bar: null, wash: l.fill, text: l.ink, sub: l.sub, ring, muted: false, glow: l.glow };
};

const MUTED_LOOK: AgendaLook = { bar: null, wash: '#F3F3F3', text: '#8E8E8E', sub: '#A6A6A6', ring: null, muted: true, glow: 'rgba(17,17,17,0.08)' };
/** Rosso dell'esame il giorno dopo. */
const RED = '#E11D48';
/**
 * Allievo assente (REG-785): grigio tenue come le annullate ma a piena
 * opacità, così il nome si legge; «Assente» lo scrive il blocco in `absent`.
 */
const NO_SHOW_LOOK: AgendaLook = { bar: null, wash: '#F4F4F4', text: '#5E5E5E', sub: '#8A8A8A', ring: null, muted: false, glow: 'rgba(17,17,17,0.08)' };
/** Rosso semantico di «Assente» nel blocco (lo stesso dello storico allievo). */
export const NO_SHOW_INK = '#B42318';

export function guideLook(appt: AutoscuolaAppointmentWithRelations, config: AgendaColorConfig): AgendaLook {
  const status = (appt.status ?? '').trim().toLowerCase();
  if (status === 'no_show') return NO_SHOW_LOOK;
  if (status === 'cancelled') return MUTED_LOOK;
  const durationMin = appt.endsAt
    ? (new Date(appt.endsAt).getTime() - new Date(appt.startsAt).getTime()) / 60000
    : 60;
  const ctx = { durationMin, student: appt.student, vehicle: appt.vehicle };
  if (appt.examNextDay) return fromHex(RED, automaticMarkerColorFor(ctx, config));
  const style = resolveGuideBlockStyle(ctx, config);
  if (!style) return { ...fromHex('#64748B'), wash: '#FFFFFF' };
  // Colore esattamente da «Aspetto agenda» (anche blu/azzurro: Tiziano 29/10), resa brillante.
  return { bar: null, wash: style.fill, text: style.ink, sub: style.sub, ring: style.borderColor ?? null, muted: false, glow: style.glow };
}

/** Esami: il viola del blocco esame della web app (tavola 34). */
export const EXAM_LOOK: AgendaLook = fromHex('#8B5CF6');
/**
 * REG-1005 (D7): i due esami hanno lo stesso viola; li distingue il segno.
 * Guida = tocco di laurea (come prima), teoria = libro (come il web).
 */
export const examSign = (kind: 'driving' | 'theory') => (kind === 'theory' ? 'book' : 'school') as 'book' | 'school';
/** Riserva per i gruppi senza un posto leggibile: verde foglia / ambra moto. */
export const GROUP_LOOK: AgendaLook = fromHex('#2FA36B');
export const GROUP_MOTO_LOOK: AgendaLook = fromHex('#F5A524');

/**
 * Guida di gruppo (fase Agenda-I, 13/12/2026): lo stesso colore di «Aspetto
 * agenda» delle guide singole (durata o patente, con le eccezioni), nella
 * resa brillante della tavola 34 — non più un verde fisso deciso da noi. Si
 * legge dal primo posto non annullato, con la durata della guida intera; il
 * tipo «gruppo» lo dicono l'icona e il conteggio.
 */
export function groupLook(appts: AutoscuolaAppointmentWithRelations[], config: AgendaColorConfig): AgendaLook {
  const seat = appts.find((a) => !String(a.id).startsWith('gl-empty:') && (a.status ?? '').trim().toLowerCase() !== 'cancelled');
  const moto = appts[0]?.groupLessonKind === 'moto';
  if (!seat) return moto ? GROUP_MOTO_LOOK : GROUP_LOOK;
  const ctx = { ...seat, status: 'scheduled', examNextDay: false, startsAt: appts[0].startsAt, endsAt: appts[0].endsAt } as AutoscuolaAppointmentWithRelations;
  return guideLook(ctx, config);
}

/** Codici di sistema dei blocchi istruttore: hanno un'etichetta propria. */
const BLOCK_REASON_CODES = new Set(['sick_leave', 'ferie', 'theory_lesson', 'lesson_buffer']);

/**
 * Etichetta dei blocchi istruttore. La pausa tra guide (REG-484) si legge
 * «Pausa»; un blocco generico mostra il titolo scritto da chi l'ha creato
 * (`reason`, come sul web), altrimenti l'etichetta del tipo («Bloccato»).
 */
export function blockLabel(reason: string | null | undefined, short: string): string {
  if (reason === 'lesson_buffer') return 'Pausa';
  const title = (reason ?? '').trim();
  if (title && !BLOCK_REASON_CODES.has(title)) return title;
  return short;
}
