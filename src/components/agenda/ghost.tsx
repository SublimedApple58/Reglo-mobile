import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Animated, {
  Easing,
  makeMutable,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  runOnJS,
  interpolate,
  interpolateColor,
  ReduceMotion,
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutDown,
  type SharedValue,
} from 'react-native-reanimated';
import { View, Text, Pressable, StyleSheet, BackHandler, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from '../../utils/haptics';
import { V2 } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import { SOFT } from '../../utils/motion';
import { Button as V2Button } from '../v2/Button';
import { useTabBarCover } from '../sheetPresence';
import { useTabBarKind } from '../tabBarSpace';
import { createKindSheetStore } from '../../stores/createKindSheetStore';
import { CREATE_LABEL } from './createKinds';

/**
 * Blocco fantasma dell'agenda (REG-671), condiviso dalle griglie (REG-794):
 * la settimana di un istruttore (`WeeklyAgendaView`, colonne = giorni) e il
 * giorno della scuola (`schoolDay`, colonne = istruttori). Stesso gesto,
 * stessa bozza, stessa barra «Guida ⌄ · Continua»: cambia solo la geometria
 * (`GhostGeometry`) e cosa rappresenta una colonna (`GhostColumn`).
 */

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type AgendaCreateKind = 'lesson' | 'group' | 'exam' | 'theory' | 'block';
export type AgendaCreateSlot = {
  date: Date;
  startMin: number;
  durMin: number;
  /** Fuori dalle fasce di disponibilità del giorno (si crea lo stesso). */
  outsideAvailability: boolean;
  /** Colonna di un istruttore (giorno della scuola): la creazione va a lui. */
  instructorId?: string | null;
};
export const ALL_CREATE_KINDS: AgendaCreateKind[] = ['lesson', 'group', 'exam', 'theory', 'block'];

/** Dove sta la griglia e quanto è grande una colonna. */
export type GhostGeometry = {
  /** Altezza di un'ora (pt). */
  rowH: number;
  /** Primo e ultimo minuto della griglia (minuti dalla mezzanotte). */
  dayMin: number;
  dayMax: number;
  /** x della colonna 0 nel contenitore del fantasma. */
  x0: number;
  /** Larghezza di una colonna e passo fra due colonne (larghezza + spazio). */
  colW: number;
  stride: number;
  /** Ultima colonna raggiungibile trascinando. */
  maxCol: number;
  /** Orario del bordo in mano nella colonna delle ore (larga `x0`). */
  edgeLabel: boolean;
};

/** Cosa rappresenta una colonna: il giorno e, nel giorno della scuola, l'istruttore. */
export type GhostColumn = { date: Date; instructorId?: string | null; instructorName?: string | null };

export type GhostInfo = { date: Date; startMin: number; durMin: number; instructorId?: string | null };

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

export const STEP = 15; // minutes per snap step (drag granularity)
export const FALLBACK_DURATIONS = [30, 50, 60, 90, 120]; // used only if the parent passes none

const MONTH_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const DAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const pad = (n: number) => String(n).padStart(2, '0');
export const fmtMin = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
/** «Sabato 31 ottobre». */
export const fmtLongDay = (d: Date) => {
  const t = d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
/** «Ven 6 nov». */
export const fmtShortDay = (d: Date) => `${DAY_SHORT[d.getDay()]} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
export const fmtDur = (min: number) => {
  if (min % 60 === 0) return `${min / 60} h`;
  if (min > 60) return `${Math.floor(min / 60)} h ${min % 60}'`;
  return `${min}'`;
};

/** Durate consentite ordinate e la durata con cui nasce il fantasma (60' se c'è). */
export function useGhostDurations(allowedDurations?: number[]) {
  const allowedDur = useMemo(
    () => (allowedDurations && allowedDurations.length ? allowedDurations : FALLBACK_DURATIONS).slice().sort((a, b) => a - b),
    [allowedDurations],
  );
  const defaultDur = useMemo(() => (allowedDur.includes(60) ? 60 : allowedDur[0]), [allowedDur]);
  return { allowedDur, defaultDur };
}

/**
 * Spazi liberi di una colonna = la giornata [dayMin, dayMax] meno gli intervalli
 * occupati (guide, esami, gruppi, blocchi). Il fantasma ci deve stare dentro.
 */
export function freeSegments(occupied: Array<[number, number]>, dayMin: number, dayMax: number): Array<[number, number]> {
  const sorted = occupied.filter(([s, e]) => e > s).sort((a, b) => a[0] - b[0]);
  const occ: Array<[number, number]> = [];
  for (const o of sorted) {
    const last = occ[occ.length - 1];
    if (last && o[0] <= last[1]) last[1] = Math.max(last[1], o[1]);
    else occ.push([o[0], o[1]]);
  }
  const segments: Array<[number, number]> = [];
  let cursor = dayMin;
  for (const [os, oe] of occ) {
    if (oe <= cursor) continue;
    if (os > cursor) segments.push([cursor, Math.min(os, dayMax)]);
    cursor = Math.max(cursor, oe);
    if (cursor >= dayMax) break;
  }
  if (cursor < dayMax) segments.push([cursor, dayMax]);
  return segments.filter(([s, e]) => e - s >= STEP);
}

// Snap a raw duration to a free 15-min step (any length — NOT limited to the
// allowed guide durations), clamped to [STEP, cap].
function snapDurFree(raw: number, cap: number): number {
  'worklet';
  let d = Math.round(raw / STEP) * STEP;
  const capSnap = Math.floor(cap / STEP) * STEP;
  if (d > capSnap) d = capSnap;
  if (d < STEP) d = STEP;
  return d;
}

// ── Overlap prevention ──
// `free` is a flat list of free segments [s0,e0,s1,e1,…] (minutes from midnight,
// the day minus guides/blocks). The ghost must always fit inside ONE free
// segment so it can never be dragged/resized on top of an existing block.

// Clamp a candidate start so [start, start+dur] fits inside the nearest free
// segment that can hold it. Returns -1 if no segment in this column fits `dur`.
function clampStartToFree(start: number, dur: number, free: number[]): number {
  'worklet';
  const center = start + dur / 2;
  let best = -1;
  let bestDist = 1e9;
  for (let i = 0; i + 1 < free.length; i += 2) {
    const gs = free[i];
    const ge = free[i + 1];
    if (ge - gs < dur) continue;
    let cs = start;
    if (cs < gs) cs = gs;
    if (cs > ge - dur) cs = ge - dur;
    const d = Math.abs((cs + dur / 2) - center);
    if (d < bestDist) { bestDist = d; best = cs; }
  }
  return best;
}
// End of the free segment containing `pos` — the cap for a downward resize.
function freeSegEnd(pos: number, free: number[], fallback: number): number {
  'worklet';
  for (let i = 0; i + 1 < free.length; i += 2) {
    if (pos >= free[i] && pos <= free[i + 1]) return free[i + 1];
  }
  return fallback;
}
// Start of the free segment containing `pos` — the cap for an upward resize.
function freeSegStart(pos: number, free: number[], fallback: number): number {
  'worklet';
  for (let i = 0; i + 1 < free.length; i += 2) {
    if (pos >= free[i] && pos <= free[i + 1]) return free[i];
  }
  return fallback;
}

// REG-671: il fantasma compare in dissolvenza e scivola dove si tocca (mai di botto, niente rimbalzo).
const GHOST_IN = FadeIn.duration(200).easing(SOFT).reduceMotion(ReduceMotion.Never);
const GHOST_GLIDE = { duration: 220, easing: SOFT, reduceMotion: ReduceMotion.Never } as const;

/**
 * Riga «Ora» (e «Durata») nei fogli aperti dalla bozza (Nicola, New Drive,
 * 23/12/2026): il foglio cambia l'orario e la bozza sulla griglia scivola lì
 * (220 ms sul thread UI, come il tocco su uno spazio libero). Risponde solo la
 * pagina che ha la bozza accesa.
 */
type GhostRetime = (startMin: number, durMin: number) => void;
const ghostRetimeListeners = new Set<GhostRetime>();
export function retimeGhost(startMin: number, durMin: number) {
  ghostRetimeListeners.forEach((fn) => fn(startMin, durMin));
}
// Uscita morbida (piano 006 punto 6): sfuma e si stringe appena (0,96) in 200 ms, mai di botto.
const GHOST_OUT = () => {
  'worklet';
  const cfg = { duration: 200, easing: SOFT, reduceMotion: ReduceMotion.Never };
  return {
    initialValues: { opacity: 1, transform: [{ scale: 1 }] },
    animations: { opacity: withTiming(0, cfg), transform: [{ scale: withTiming(0.96, cfg) }] },
  };
};
// Barra in basso (C-b): entra salendo di 14 pt in dissolvenza mentre la tab bar
// sfuma via (150 ms), così a metà le due si sovrappongono e non c'è mai un vuoto.
const BAR_IN = FadeInDown.duration(240).delay(60).easing(SOFT).reduceMotion(ReduceMotion.Never)
  .withInitialValues({ opacity: 0, transform: [{ translateY: 14 }] });
const BAR_OUT = FadeOutDown.duration(220).easing(SOFT).reduceMotion(ReduceMotion.Never);

/* ------------------------------------------------------------------ */
/*  Ghost label store — tiny pub/sub (same pattern as scrubOverlay)    */
/*  Updated per 15-min step from the gesture worklets via runOnJS so   */
/*  only the few <Text> that show them re-render, never the grid.      */
/* ------------------------------------------------------------------ */

const makeTextStore = () => {
  let value = '';
  const listeners = new Set<() => void>();
  return {
    set(v: string) { if (v === value) return; value = v; listeners.forEach((fn) => fn()); },
    get() { return value; },
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
  };
};
const ghostDurLabel = makeTextStore();
// Barra in basso e foglio dei tipi: giorno e fascia seguono il fantasma dal vivo.
const ghostDayLabel = makeTextStore();
const ghostShortDayLabel = makeTextStore();
const ghostRangeLabel = makeTextStore();
// Giorno della scuola: di chi è la colonna («Marta»), dopo la fascia nella barra.
const ghostWhoLabel = makeTextStore();
// Dentro la bozza: «13:00–14:00» (stretto, come gli altri blocchi) e il tipo scelto.
const ghostTightRangeLabel = makeTextStore();
const ghostKindStore = makeTextStore();
// A sinistra della griglia, all'altezza del bordo che si trascina (Calendario di Apple).
const ghostEdgeLabel = makeTextStore();
const useTextStore = (store: ReturnType<typeof makeTextStore>) =>
  useSyncExternalStore(store.subscribe, store.get);

const firstName = (name: string | null | undefined) => (name ?? '').trim().split(/\s+/)[0] ?? '';

/* ------------------------------------------------------------------ */
/*  Stato del fantasma in una pagina di griglia                        */
/* ------------------------------------------------------------------ */

export type GhostPage = {
  gCol: SharedValue<number>;
  gStart: SharedValue<number>;
  gDur: SharedValue<number>;
  gLive: SharedValue<number>;
  /** Free segments per column (flat [s0,e0,…]) — the ghost must stay inside one. */
  gFree: SharedValue<number[][]>;
  ghostOn: boolean;
  arm: (col: number, start: number, dur: number) => void;
  step: (start: number, dur: number) => void;
  lift: () => void;
  place: (col: number, start: number, dur: number) => void;
  tapCreate: (col: number, start: number, dur: number) => void;
  /** Chiude la bozza da questa pagina (tocco sulla bozza): bozza, barra e modalità, tutto insieme. */
  dismiss: () => void;
};

/**
 * Position/size live on shared values (UI-thread drag); React only knows
 * whether the ghost exists. Labels go through the ghost*Label stores.
 * `columnAt(col)` dice giorno e istruttore della colonna.
 */
export function useGhostPage({
  dayMin,
  defaultDur,
  columnAt,
  onGhostChange,
  ghostDismissTick,
  onDismiss,
}: {
  dayMin: number;
  defaultDur: number;
  columnAt: (col: number) => GhostColumn | undefined;
  onGhostChange: (info: GhostInfo | null) => void;
  ghostDismissTick: number;
  /** Tocco su uno spazio vuoto con la bozza già a schermo: la bozza si chiude (piano 006 punto 6). */
  onDismiss?: () => void;
}): GhostPage {
  const gCol = useSharedValue(0);
  const gStart = useSharedValue(dayMin);
  const gDur = useSharedValue(defaultDur);
  const gLive = useSharedValue(0);
  const gFree = useSharedValue<number[][]>([]);
  const [ghostOn, setGhostOn] = useState(false);
  const ghostOnRef = useRef(false);
  ghostOnRef.current = ghostOn;

  // Etichette del fantasma (inizio, durata) e della barra in basso (giorno, fascia, chi).
  const setLabels = useCallback((col: number, start: number, dur: number) => {
    ghostDurLabel.set(fmtDur(dur));
    ghostRangeLabel.set(`${fmtMin(start)} – ${fmtMin(start + dur)}`);
    ghostTightRangeLabel.set(`${fmtMin(start)}–${fmtMin(start + dur)}`);
    const c = columnAt(Math.round(col));
    if (c) {
      ghostDayLabel.set(fmtLongDay(c.date));
      ghostShortDayLabel.set(fmtShortDay(c.date));
      ghostWhoLabel.set(firstName(c.instructorName));
    }
  }, [columnAt]);

  const emit = useCallback((col: number, start: number, dur: number) => {
    const c = columnAt(Math.round(col));
    if (c) onGhostChange({ date: c.date, startMin: start, durMin: dur, instructorId: c.instructorId ?? null });
  }, [columnAt, onGhostChange]);

  const arm = useCallback((col: number, start: number, dur: number) => {
    setLabels(col, start, dur);
    setGhostOn(true);
    emit(col, start, dur);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, [setLabels, emit]);

  const step = useCallback((start: number, dur: number) => {
    setLabels(gCol.value, start, dur);
    Haptics.selectionAsync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setLabels]);

  const lift = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, []);

  const place = useCallback((col: number, start: number, dur: number) => {
    const c = Math.round(col);
    setLabels(c, start, dur);
    emit(c, start, dur);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [setLabels, emit]);

  // Ogni chiusura che parte dalla pagina (tocco sulla bozza, tocco sul vuoto) passa di qui: la bozza si spegne
  // SUBITO e il genitore toglie barra e modalità. Se l'effetto del «tick» arrivasse dopo un tocco che ha già
  // fatto nascere una bozza nuova, la spegnerebbe lasciando la barra accesa senza bozza (bug visto il 14/12).
  const selfDismiss = useRef(false);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  // Ora dell'ultima chiusura: lo stesso tocco arriva sia alla patina sia alla griglia sotto (tocco «crea»),
  // e senza questa guardia la bozza si chiuderebbe e si riaprirebbe subito.
  const lastDismissAt = useRef(0);
  const dismissHere = useCallback(() => {
    lastDismissAt.current = Date.now();
    ghostOnRef.current = false;
    selfDismiss.current = true;
    setGhostOn(false);
    onDismissRef.current?.();
  }, []);

  // Tocco su uno spazio libero: nasce il fantasma. Con la bozza già a schermo il tocco sul vuoto la CHIUDE
  // (piano 006 punto 6, come Airbnb: si esce toccando fuori); per spostarla la si trascina. Senza `onDismiss`
  // resta il comportamento di prima (la bozza scivola lì, 220 ms).
  const tapCreate = useCallback((col: number, start: number, dur: number) => {
    if (Date.now() - lastDismissAt.current < 350) return;
    if (ghostOnRef.current && onDismiss) {
      Haptics.selectionAsync();
      dismissHere();
      return;
    }
    if (ghostOnRef.current) {
      gCol.value = withTiming(col, GHOST_GLIDE);
      gStart.value = withTiming(start, GHOST_GLIDE);
      gDur.value = withTiming(dur, GHOST_GLIDE);
      Haptics.selectionAsync();
    } else {
      gCol.value = col; gStart.value = start; gDur.value = dur; gLive.value = 0;
      setGhostOn(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setLabels(col, start, dur);
    emit(col, start, dur);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setLabels, emit, onDismiss, dismissHere]);

  // Il foglio aperto dalla bozza ha cambiato ora o durata: la bozza scivola lì.
  useEffect(() => {
    if (!ghostOn) return undefined;
    const fn: GhostRetime = (start, dur) => {
      if (start === gStart.value && dur === gDur.value) return;
      gStart.value = withTiming(start, GHOST_GLIDE);
      gDur.value = withTiming(dur, GHOST_GLIDE);
      const col = Math.round(gCol.value);
      setLabels(col, start, dur);
      emit(col, start, dur);
      Haptics.selectionAsync();
    };
    ghostRetimeListeners.add(fn);
    return () => { ghostRetimeListeners.delete(fn); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ghostOn, setLabels, emit]);

  // Parent-driven dismiss (tocco sulla bozza, creazione riuscita, cambio pagina).
  useEffect(() => {
    // Chiusura partita da questa pagina: già spenta, e una bozza nata nel frattempo resta.
    if (selfDismiss.current) { selfDismiss.current = false; return; }
    if (ghostDismissTick > 0) setGhostOn(false);
  }, [ghostDismissTick]);

  return { gCol, gStart, gDur, gLive, gFree, ghostOn, arm, step, lift, place, tapCreate, dismiss: dismissHere };
}

/* ------------------------------------------------------------------ */
/*  Free time = hold-and-scrub bookable surface                        */
/* ------------------------------------------------------------------ */

// Any free time is bookable — free = the day minus guides/blocks, NOT the availability. Press-and-hold (220ms)
// births a GHOST BLOCK under the finger and drags it live — vertically in 15-min steps, horizontally across
// columns. Release places it (resize knobs + bottom CTA appear). A quick tap places a ghost at the tapped slot —
// or glides the current one there (REG-671). The surface itself stays invisible.
/**
 * Segmento libero che contiene `min` nelle fasce di una colonna (flat [s0,e0,…]): [inizio, fine] o null.
 * Senza fasce note per nessuna colonna (`known` falso, prima del primo calcolo) vale tutta la giornata.
 */
function freeSegAt(min: number, free: number[] | undefined, known: boolean, dayMin: number, dayMax: number): [number, number] | null {
  'worklet';
  if (!known) return [dayMin, dayMax];
  if (!free) return null;
  for (let i = 0; i + 1 < free.length; i += 2) {
    if (min >= free[i] && min < free[i + 1]) return [free[i], free[i + 1]];
  }
  return null;
}

type GridBookableSurfaceProps = {
  geo: GhostGeometry;
  page: GhostPage;
  /** Colonne coperte (dalla 0): nel giorno della scuola tutti gli istruttori, nella settimana i 6 giorni. */
  cols: number;
  /** Altezza della griglia (dal primo minuto `geo.dayMin`). */
  height: number;
  /** Durata di default (un valore consentito) con cui nasce la bozza. */
  defaultDur: number;
};

/**
 * UNA superficie di tocco per tutta la griglia (piano 021 fase 2, 19/12/2026). Prima c'era un `GridBookableWindow`
 * per ogni spazio libero di ogni colonna: 50-150 `GestureDetector`, ognuno coi suoi gesti ricreati a ogni disegno,
 * e il primo passaggio a «Tutti» teneva fermo il thread JS ~4 s (misurato in Release). Qui colonna e minuto si
 * ricavano dal punto toccato e lo spazio libero da `gFree` (già sul thread UI): stesso comportamento — pressione
 * (220 ms) = bozza sotto il dito da trascinare, tocco = bozza nello spazio toccato — con un solo gesto, creato una
 * volta. Le guide e i blocchi stanno sopra (zIndex 3) e prendono i loro tocchi; dove non c'è spazio libero il
 * gesto non fa niente.
 */
export const GridBookableSurface = React.memo(function GridBookableSurface({
  geo, page, cols, height, defaultDur,
}: GridBookableSurfaceProps) {
  const { gCol, gStart, gDur, gLive, gFree, ghostOn, arm, step, place, tapCreate } = page;
  const baseStart = useSharedValue(0);
  const baseCol = useSharedValue(0);
  const armed = useSharedValue(0);
  const { rowH, dayMin, dayMax, stride } = geo;
  const maxCol = Math.max(0, Math.min(geo.maxCol, cols - 1));

  const gesture = useMemo(() => {
    const pxPerStep = rowH / 4;
    const colAt = (x: number) => {
      'worklet';
      return Math.max(0, Math.min(maxCol, Math.floor(x / stride)));
    };
    const minAt = (y: number) => {
      'worklet';
      return dayMin + (Math.max(0, y) / rowH) * 60;
    };

    const pan = Gesture.Pan()
      .activateAfterLongPress(220)
      .onStart((e) => {
        const col = colAt(e.x);
        const at = minAt(e.y);
        const seg = freeSegAt(at, gFree.value[col], gFree.value.length > 0, dayMin, dayMax);
        if (!seg) { armed.value = 0; return; }
        const windowStart = seg[0];
        const windowEnd = seg[1];
        const centerMin = Math.round(at / STEP) * STEP;
        // La bozza nasce centrata sul dito, DENTRO lo spazio libero (mai sopra la guida accanto).
        let dur = defaultDur;
        let start = Math.round((centerMin - dur / 2) / STEP) * STEP;
        if (windowEnd - windowStart < dur) {
          start = windowStart; dur = windowEnd - windowStart;
        } else {
          start = Math.max(windowStart, Math.min(windowEnd - dur, start));
        }
        armed.value = 1;
        gCol.value = col; gStart.value = start; gDur.value = dur;
        gLive.value = withTiming(1, { duration: 140 });
        baseStart.value = start; baseCol.value = col;
        runOnJS(arm)(col, start, dur);
      })
      .onUpdate((e) => {
        if (!armed.value) return;
        const steps = Math.round(e.translationY / pxPerStep);
        const dc = Math.round(e.translationX / stride);
        const col = Math.max(0, Math.min(maxCol, baseCol.value + dc));
        let start = baseStart.value + steps * STEP;
        start = Math.max(dayMin, Math.min(dayMax - gDur.value, start));
        // La bozza resta in uno spazio libero: mai sopra una guida o un blocco.
        const free = gFree.value[col] ?? [];
        if (free.length) {
          const cs = clampStartToFree(start, gDur.value, free);
          if (cs < 0) return; // nessuno spazio di questa colonna la contiene: non ci va
          start = cs;
        }
        if (col !== gCol.value || start !== gStart.value) {
          gCol.value = col; gStart.value = start;
          runOnJS(step)(start, gDur.value);
        }
      })
      .onEnd(() => {
        if (!armed.value) return;
        armed.value = 0;
        gLive.value = withTiming(0, { duration: 180 });
        runOnJS(place)(gCol.value, gStart.value, gDur.value);
      })
      .onFinalize((_e, success) => {
        // Gesto interrotto a metà (sistema): la bozza si posa dov'è, mai a metà fra viva e posata.
        if (!success && armed.value && gLive.value > 0) {
          armed.value = 0;
          gLive.value = withTiming(0, { duration: 180 });
          runOnJS(place)(gCol.value, gStart.value, gDur.value);
        }
      });

    const tap = Gesture.Tap()
      .maxDuration(250)
      .onEnd((e) => {
        const col = colAt(e.x);
        const at = minAt(e.y);
        const seg = freeSegAt(at, gFree.value[col], gFree.value.length > 0, dayMin, dayMax);
        if (!seg) return;
        const windowStart = seg[0];
        const windowEnd = seg[1];
        const localMin = Math.floor(at / STEP) * STEP;
        // Dentro lo spazio libero; una bozza già a schermo tiene la sua durata e scivola qui.
        let dur = ghostOn ? gDur.value : defaultDur;
        let start = localMin;
        if (windowEnd - windowStart < dur) {
          start = windowStart; dur = windowEnd - windowStart;
        } else {
          start = Math.max(windowStart, Math.min(windowEnd - dur, localMin));
        }
        runOnJS(tapCreate)(col, start, dur);
      });

    return Gesture.Exclusive(pan, tap);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowH, dayMin, dayMax, stride, maxCol, defaultDur, ghostOn, arm, step, place, tapCreate]);

  return (
    <View style={{ position: 'absolute', top: 0, height, left: geo.x0, width: stride * (maxCol + 1), zIndex: 2 }}>
      <GestureDetector gesture={gesture}>
        <Animated.View style={s.bookSurface} />
      </GestureDetector>
    </View>
  );
});

/* ------------------------------------------------------------------ */
/*  Ghost block — draggable, resizable draft of the new lesson         */
/* ------------------------------------------------------------------ */


/**
 * Bozza (piano 006 punto 6, Tiziano 14/12/2026, terza versione): protagonista per presenza propria, restando
 * neutra. Card BIANCA piena, bordo sottile grigio chiaro, ombra da elemento flottante (più marcata di `fab`);
 * orario #222 semibold, tipo 400 grigio scuro. Niente lime, niente maniglie, niente velo sul resto: le guide
 * restano come sono. In mano l'ombra cresce (`ghostLift`). I bordi in alto e in basso restano trascinabili
 * per allungarla (zone di tocco invisibili).
 */
const DRAFT_FILL = '#FFFFFF';
const DRAFT_FILL_LIVE = '#FFFFFF';
const DRAFT_RING = 'rgba(17,17,17,0.12)';
/** Zona di tocco invisibile sui bordi (alta 16, a cavallo del bordo). */
const EDGE_HIT = 16;
const setGhostEdge = (min: number) => ghostEdgeLabel.set(fmtMin(min));

// The ghost lives entirely on shared values: position/size animate on the UI
// thread (zero React re-renders while dragging); the labels go through the
// tiny ghost*Label stores (re-render just a few <Text>).
//
// Aspetto (anteprima W1 approvata da Tiziano, 05/11/2026): bozza a contorno
// nella tinta del tipo scelto (Guida = giallo delle guide), due pallini bianchi
// bordati agli angoli opposti (in alto a destra, in basso a sinistra) come il
// blocco in creazione di Calendario. Preso in mano: velo più pieno, contorno
// più scuro, scala appena sopra 1, il pallino trascinato cresce e a sinistra
// della griglia compare l'orario del bordo che si muove.
export function GhostBlock({ geo, page, onDismiss }: { geo: GhostGeometry; page: GhostPage; onDismiss: () => void }) {
  const { gCol, gStart, gDur, gLive, gFree, lift, step, place } = page;
  const { rowH, dayMin, dayMax, x0, colW, stride, maxCol } = geo;
  const pxPerStep = rowH / 4;
  const baseStart = useSharedValue(0);
  const baseCol = useSharedValue(0);
  const baseEnd = useSharedValue(0);
  /** Bordo in mano: 0 nessuno (o tutto il blocco), 1 inizio, 2 fine. */
  const gEdge = useSharedValue(0);

  const kind = (useTextStore(ghostKindStore) || 'lesson') as AgendaCreateKind;
  const rangeText = useTextStore(ghostTightRangeLabel);
  const durText = useTextStore(ghostDurLabel);
  const edgeText = useTextStore(ghostEdgeLabel);

  /* — knobs: drag the edges to resize (15' steps) —
   * Generous hitSlop: the knobs must be the EASY target near the edges. */
  const makeKnobPan = (edge: 'top' | 'bottom') =>
    Gesture.Pan()
      .hitSlop({ top: 22, bottom: 22, left: 34, right: 34 })
      .activeOffsetY([-3, 3])
      .onStart(() => {
        baseStart.value = gStart.value;
        baseEnd.value = gStart.value + gDur.value;
        gEdge.value = edge === 'top' ? 1 : 2;
        gLive.value = withTiming(1, { duration: 140 });
        runOnJS(setGhostEdge)(edge === 'top' ? gStart.value : gStart.value + gDur.value);
        runOnJS(lift)();
      })
      .onUpdate((e) => {
        const delta = Math.round(e.translationY / pxPerStep) * STEP;
        const free = gFree.value[gCol.value] ?? [];
        if (edge === 'top') {
          // Can't grow up past the top of the current free segment.
          const minStart = free.length ? freeSegStart(baseEnd.value, free, dayMin) : dayMin;
          const rawDur = baseEnd.value - (baseStart.value + delta);
          const nd = snapDurFree(rawDur, baseEnd.value - minStart);
          const ns = baseEnd.value - nd;
          if (ns !== gStart.value) {
            gStart.value = ns; gDur.value = nd;
            runOnJS(setGhostEdge)(ns);
            runOnJS(step)(ns, nd);
          }
        } else {
          // Can't grow down past the end of the current free segment.
          const maxEnd = free.length ? freeSegEnd(baseStart.value, free, dayMax) : dayMax;
          const rawDur = (baseEnd.value + delta) - baseStart.value;
          const nd = snapDurFree(rawDur, maxEnd - baseStart.value);
          if (nd !== gDur.value) {
            gDur.value = nd;
            runOnJS(setGhostEdge)(baseStart.value + nd);
            runOnJS(step)(baseStart.value, nd);
          }
        }
      })
      .onEnd(() => {
        gLive.value = withTiming(0, { duration: 180 });
        gEdge.value = 0;
        runOnJS(place)(gCol.value, gStart.value, gDur.value);
      })
      .onFinalize((_e, success) => {
        if (!success && gLive.value > 0) {
          gLive.value = withTiming(0, { duration: 180 });
          gEdge.value = 0;
          runOnJS(place)(gCol.value, gStart.value, gDur.value);
        }
      });

  const topKnobPan = useMemo(() => makeKnobPan('top'), [rowH, dayMin, dayMax]); // eslint-disable-line react-hooks/exhaustive-deps
  const botKnobPan = useMemo(() => makeKnobPan('bottom'), [rowH, dayMin, dayMax]); // eslint-disable-line react-hooks/exhaustive-deps

  /* — body: hold (160ms) and drag the whole block, also across columns —
   * Defers to the knobs: a touch landing in their (large) hit area can NEVER
   * move the block, so a missed resize doesn't turn into an accidental move.
   * A quick tap on the body removes the draft. */
  const movePan = useMemo(() => Gesture.Pan()
    .activateAfterLongPress(160)
    .requireExternalGestureToFail(topKnobPan, botKnobPan)
    .onStart(() => {
      baseStart.value = gStart.value; baseCol.value = gCol.value;
      gEdge.value = 0;
      gLive.value = withTiming(1, { duration: 140 });
      runOnJS(lift)();
    })
    .onUpdate((e) => {
      const steps = Math.round(e.translationY / pxPerStep);
      const cols = Math.round(e.translationX / stride);
      const col = Math.max(0, Math.min(maxCol, baseCol.value + cols));
      let start = baseStart.value + steps * STEP;
      start = Math.max(dayMin, Math.min(dayMax - gDur.value, start));
      // Keep the ghost inside a free segment — never let it overlap a block.
      const free = gFree.value[col] ?? [];
      if (free.length) {
        const cs = clampStartToFree(start, gDur.value, free);
        if (cs < 0) return; // no free slot in this column fits → don't move there
        start = cs;
      }
      if (col !== gCol.value || start !== gStart.value) {
        gCol.value = col; gStart.value = start;
        runOnJS(step)(start, gDur.value);
      }
    })
    .onEnd(() => {
      gLive.value = withTiming(0, { duration: 180 });
      runOnJS(place)(gCol.value, gStart.value, gDur.value);
    })
    .onFinalize((_e, success) => {
      if (!success && gLive.value > 0) {
        gLive.value = withTiming(0, { duration: 180 });
        runOnJS(place)(gCol.value, gStart.value, gDur.value);
      }
    }), [topKnobPan, botKnobPan, stride, maxCol, rowH, dayMin, dayMax]); // eslint-disable-line react-hooks/exhaustive-deps

  const tapBody = useMemo(() => Gesture.Tap()
    .maxDuration(250)
    .requireExternalGestureToFail(topKnobPan, botKnobPan)
    .onEnd((_e, success) => {
      if (success) runOnJS(page.dismiss)();
    }), [topKnobPan, botKnobPan, page.dismiss]);
  const bodyGesture = useMemo(() => Gesture.Exclusive(movePan, tapBody), [movePan, tapBody]);

  const frameStyle = useAnimatedStyle(() => ({
    top: ((gStart.value - dayMin) / 60) * rowH,
    height: (gDur.value / 60) * rowH,
    left: x0 + gCol.value * stride + 2,
    width: colW - 4,
    transform: [{ scale: interpolate(gLive.value, [0, 1], [1, 1.02]) }],
  }));
  // Lime chiaro, un filo più pieno in mano; l'ombra (vista a parte, ferma) si accende solo in mano.
  const skinStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(gLive.value, [0, 1], [DRAFT_FILL, DRAFT_FILL_LIVE]),
  }));
  const liftStyle = useAnimatedStyle(() => ({ opacity: gLive.value }));
  // La durata compare solo mentre si allunga o si sposta.
  const durStyle = useAnimatedStyle(() => ({ opacity: gLive.value }));
  // Orario del bordo in mano, nella colonna delle ore.
  const edgeStyle = useAnimatedStyle(() => {
    const edgeMin = gEdge.value === 1 ? gStart.value : gStart.value + gDur.value;
    return {
      top: ((edgeMin - dayMin) / 60) * rowH - 7,
      opacity: gEdge.value > 0 ? gLive.value : 0,
    };
  });

  return (
    <>
      <GestureDetector gesture={bodyGesture}>
        <Animated.View
          entering={GHOST_IN}
          exiting={GHOST_OUT}
          style={[s.ghost, s.ghostRest, frameStyle]}
          testID="agenda-ghost"
          accessibilityRole="button"
          accessibilityLabel={`${CREATE_LABEL[kind]} ${rangeText}. Tocca per togliere.`}
        >
          <Animated.View pointerEvents="none" style={[s.ghostLift, liftStyle]} />
          <Animated.View style={[s.ghostSkin, skinStyle]}>
            <Text style={[s.ghostKind, colW >= 90 && s.ghostKindWide]} numberOfLines={1}>{CREATE_LABEL[kind]}</Text>
            {/* Colonna stretta (Settimana): solo l'inizio, come i blocchi veri («Costa 10:00»); la fascia intera è nella barra. */}
            <Text style={[s.ghostRange, colW >= 90 && s.ghostRangeWide]} numberOfLines={1}>{colW < 90 ? rangeText.split(/[–-]/)[0].trim() : rangeText}</Text>
            {colW < 90 ? null : <Animated.Text style={[s.ghostDur, s.ghostDurWide, durStyle]} numberOfLines={1}>{durText}</Animated.Text>}
          </Animated.View>
          <GestureDetector gesture={topKnobPan}>
            <View style={[s.edgeHit, { top: -EDGE_HIT / 2 }]} />
          </GestureDetector>
          <GestureDetector gesture={botKnobPan}>
            <View style={[s.edgeHit, { bottom: -EDGE_HIT / 2 }]} />
          </GestureDetector>
        </Animated.View>
      </GestureDetector>
      {geo.edgeLabel ? (
        <Animated.View pointerEvents="none" style={[s.ghostEdge, { width: x0 }, edgeStyle]}>
          <Text style={s.ghostEdgeText} numberOfLines={1}>{edgeText}</Text>
        </Animated.View>
      ) : null}
    </>
  );
}

/**
 * Patina sul resto dell'agenda mentre c'è la bozza (piano 006 punto 6, Tiziano 15/12/2026): bianca
 * semitrasparente, mai scura, su griglia, guide, pause, linea dell'ora, colonna delle ore e intestazioni dei
 * giorni; la bozza (card bianca sollevata) resta SOPRA e la barra in basso resta pulita. L'opacità segue lo
 * stesso valore della barra (`ghostBarShown`, 200 ms): entrano ed escono insieme. Il tocco sulla patina vale
 * come tocco su uno spazio vuoto (chiude tutto); dentro uno ScrollView il trascinamento scorre come prima.
 * Va messa in ogni pezzo dell'agenda, sotto la bozza (zIndex 11 nella griglia, bozza 12).
 */
export function GhostVeil({ shown, onPress, style }: { shown: boolean; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  const a = useAnimatedStyle(() => ({ opacity: ghostBarShown.value }));
  return (
    <Animated.View pointerEvents={shown ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, s.veil, style, a]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onPress} accessibilityLabel="Chiudi la bozza" testID="agenda-ghost-veil" />
    </Animated.View>
  );
}

/* ------------------------------------------------------------------ */
/*  Barra «crea» — tipo + giorno e fascia, una CTA (anteprima C-b)     */
/* ------------------------------------------------------------------ */

/**
 * Al posto della tab bar mentre c'è la bozza (anteprima C-b approvata da
 * Tiziano, 05/11/2026; come la barra di prenotazione di Airbnb): a sinistra il
 * tipo scelto «Guida ⌄» (il tocco apre «Cosa vuoi creare?») e sotto giorno e
 * fascia (e, nel giorno della scuola, di chi è la colonna), che seguono la
 * bozza dal vivo; a destra una sola CTA «Continua» che apre il foglio del tipo.
 */
const GhostBar = React.memo(function GhostBar({
  bottomPad,
  bottom,
  onChangeKind,
  onContinue,
  onCancel,
}: {
  bottomPad: number;
  /** Sempre 0: la barra prende il posto della tab bar. */
  bottom: number;
  onChangeKind: () => void;
  onContinue: () => void;
  onCancel: () => void;
}) {
  const kind = (useTextStore(ghostKindStore) || 'lesson') as AgendaCreateKind;
  const day = useTextStore(ghostShortDayLabel);
  const range = useTextStore(ghostRangeLabel);
  const who = useTextStore(ghostWhoLabel);
  return (
    <Animated.View entering={BAR_IN} exiting={BAR_OUT} style={[s.bar, { paddingBottom: bottomPad, bottom }]} testID="agenda-create-bar">
      {/* Barra v2 (piano 006 punto 6, come la barra di prenotazione di Airbnb): a sinistra l'orario della bozza,
          sotto il tipo (si cambia al tocco) e «Annulla», l'uscita chiara; a destra la sola CTA lime. */}
      <View style={s.barWhen}>
        <Text style={s.barRangeV2} numberOfLines={1} accessibilityLabel={`${CREATE_LABEL[kind]}, ${day} ${range}${who ? `, ${who}` : ''}`}>
          {range}<Text style={s.barDayV2}>{`  ${day}${who ? ` · ${who}` : ''}`}</Text>
        </Text>
        <View style={s.barActions}>
          <Pressable
            onPress={onChangeKind}
            style={({ pressed }) => [s.barKindRow, pressed && { opacity: 0.55 }]}
            hitSlop={{ top: 10, bottom: 10, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel={`${CREATE_LABEL[kind]}. Cambia tipo`}
            testID="agenda-create-kind"
          >
            <Text style={s.barKindV2} numberOfLines={1}>{CREATE_LABEL[kind]}</Text>
            <Ionicons name="chevron-down" size={13} color={V2.ink2} />
          </Pressable>
          <Text style={s.barDot}>·</Text>
          <Pressable
            onPress={onCancel}
            style={({ pressed }) => pressed && { opacity: 0.55 }}
            hitSlop={{ top: 10, bottom: 10, left: 6, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Annulla la bozza"
            testID="agenda-create-cancel"
          >
            <Text style={s.barCancel}>Annulla</Text>
          </Pressable>
        </View>
      </View>
      {/* Lime: CTA principale della barra fissa in fondo (criterio Airbnb, §1). */}
      <V2Button label="Continua" variant="brand" onPress={onContinue} testID="agenda-create-continue" />
    </Animated.View>
  );
});

/* ------------------------------------------------------------------ */
/*  Bozza + barra a livello di griglia                                 */
/* ------------------------------------------------------------------ */

/**
 * Stato della bozza per tutta la griglia (le pagine hanno il loro
 * `useGhostPage`): quale bozza c'è, il tipo scelto, la barra «Continua» che
 * prende il posto della tab bar, il «indietro» di Android che la toglie.
 * `isOutside(info)` dice se la fascia cade fuori dalla disponibilità.
 */
/**
 * 1 mentre la barra della bozza è a schermo, 0 altrimenti (dissolvenza 220 ms
 * sul thread UI). La legge «Nuovo» per sparire senza sovrapporsi alla barra.
 */
export const ghostBarShown = makeMutable(0);
function setGhostBarShown(on: boolean) {
  ghostBarShown.value = withTiming(on ? 1 : 0, { duration: 200, easing: Easing.bezier(0.25, 0.1, 0.25, 1), reduceMotion: ReduceMotion.Never });
}

export function useGhostDraft({
  createKinds,
  carColor,
  onCreateAt,
  isOutside,
  ghostResetKey,
  onGhostActiveChange,
  barOverlap,
}: {
  createKinds: AgendaCreateKind[];
  carColor?: string | null;
  onCreateAt?: (kind: AgendaCreateKind, slot: AgendaCreateSlot) => void;
  isOutside: (info: GhostInfo) => boolean;
  ghostResetKey: number;
  onGhostActiveChange?: (active: boolean) => void;
  barOverlap: number;
}) {
  const [ghostInfo, setGhostInfo] = useState<GhostInfo | null>(null);
  const [ghostDismissTick, setGhostDismissTick] = useState(0);
  const reportedRef = useRef(false);
  const handleGhostChange = useCallback((info: GhostInfo | null) => {
    // Subito, sul thread UI: «Nuovo» si dissolve mentre la barra entra, senza
    // aspettare che l'Agenda intera si ridisegni.
    setGhostBarShown(info != null);
    setGhostInfo(info);
  }, []);
  const dismissGhost = useCallback(() => {
    if (reportedRef.current) setGhostBarShown(false);
    setGhostInfo(null);
    setGhostDismissTick((t) => t + 1);
  }, []);
  const onGhostActiveChangeRef = useRef(onGhostActiveChange);
  onGhostActiveChangeRef.current = onGhostActiveChange;
  // Si avvisa il genitore solo ai cambi veri di QUESTA istanza: nella
  // settimana a pagine le settimane vicine montano e smontano anche con la
  // bozza aperta, e un loro «false» faceva ricomparire «Nuovo» sopra la barra.
  useEffect(() => {
    const active = ghostInfo != null;
    if (active === reportedRef.current) return;
    reportedRef.current = active;
    onGhostActiveChangeRef.current?.(active);
  }, [ghostInfo]);
  // Smontata con la bozza aperta (cambio vista): libera «Nuovo».
  useEffect(() => () => {
    if (!reportedRef.current) return;
    setGhostBarShown(false);
    onGhostActiveChangeRef.current?.(false);
  }, []);
  // Tipo della bozza: il primo offerto (Guida, se si può prenotare); si cambia
  // da «Cosa vuoi creare?» e torna al primo quando la bozza sparisce.
  const firstKind = createKinds[0] ?? 'block';
  const [draftKind, setDraftKind] = useState<AgendaCreateKind>(firstKind);
  useEffect(() => { ghostKindStore.set(draftKind); }, [draftKind]);
  useEffect(() => { if (!ghostInfo) setDraftKind(firstKind); }, [ghostInfo, firstKind]);

  const router = useRouter();
  const openKindSheet = useCallback(() => {
    if (!ghostInfo) return;
    const who = ghostWhoLabel.get();
    createKindSheetStore.set({
      kinds: createKinds,
      selected: draftKind,
      subtitle: `${ghostDayLabel.get()} · ${ghostRangeLabel.get()}${who ? ` · ${who}` : ''}`,
      carColor,
      onPick: setDraftKind,
    });
    router.push('/(tabs)/home/create-kind');
  }, [ghostInfo, createKinds, draftKind, carColor, router]);

  // «Continua»: apre il foglio del tipo con il giorno e la fascia della bozza,
  // che resta sulla griglia (sparisce a creazione riuscita).
  const continueCreate = useCallback(() => {
    if (!ghostInfo || !onCreateAt) return;
    const { date, startMin, durMin, instructorId } = ghostInfo;
    Haptics.selectionAsync();
    onCreateAt(draftKind, { date, startMin, durMin, outsideAvailability: isOutside(ghostInfo), instructorId: instructorId ?? null });
  }, [ghostInfo, onCreateAt, isOutside, draftKind]);

  // La barra PRENDE IL POSTO della tab bar (Tiziano 13/12, come «Ripristina /
  // Avanti» di Airbnb): la tab bar scende e sfuma (iOS nativa: `hidden` con la
  // patch animata di react-native-screens; Android: AppTabBar), la barra sta
  // in fondo a tutta larghezza con la safe area, niente buchi. Dove la griglia
  // non passa sotto la tab bar (titolare su Android) resta sopra di lei.
  const insets = useSafeAreaInsets();
  const nativeBar = useTabBarKind() === 'native';
  const barActive = !!ghostInfo && !!onCreateAt;
  const covers = barOverlap > 0 || nativeBar;
  useTabBarCover(barActive && covers);
  const barBottomPad = covers ? Math.max(insets.bottom, 12) : 12;
  const barBottom = 0;

  // Android: «indietro» toglie la bozza prima di uscire dalla schermata.
  useEffect(() => {
    if (!barActive) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { dismissGhost(); return true; });
    return () => sub.remove();
  }, [barActive, dismissGhost]);
  const firstReset = useRef(true);
  useEffect(() => {
    if (firstReset.current) { firstReset.current = false; return; }
    dismissGhost();
  }, [ghostResetKey, dismissGhost]);

  const bar = barActive ? (
    <GhostBar bottomPad={barBottomPad} bottom={barBottom} onChangeKind={openKindSheet} onContinue={continueCreate} onCancel={dismissGhost} />
  ) : null;

  return { ghostInfo, handleGhostChange, dismissGhost, ghostDismissTick, bar };
}

/* ------------------------------------------------------------------ */
/*  Styles                                                             */
/* ------------------------------------------------------------------ */

const s = StyleSheet.create({
  // Invisible bookable surface (the ghost block is the visual feedback).
  bookSurface: {
    flex: 1,
    borderRadius: 10,
  },
  /* ── Bozza (anteprima W1, 05/11/2026): contorno + velo nella tinta del tipo, pallini agli angoli ── */
  ghost: {
    position: 'absolute',
    zIndex: 12,
    borderRadius: 10,
    overflow: 'visible',
  },
  ghostSkin: {
    flex: 1,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: DRAFT_RING,
    paddingHorizontal: 6,
    paddingTop: 5,
    overflow: 'hidden',
  },
  // Ombra corta e morbida, solo in mano: vista ferma sotto la bozza, si accende in opacità.
  ghostLift: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    boxShadow: [
      { offsetX: 0, offsetY: 4, blurRadius: 10, spreadDistance: 0, color: 'rgba(17,17,17,0.10)' },
      { offsetX: 0, offsetY: 16, blurRadius: 32, spreadDistance: -2, color: 'rgba(17,17,17,0.22)' },
    ],
  },
  ghostKind: { fontFamily: V2_FONT.regular, fontSize: 12, lineHeight: 15, color: V2.ink2 },
  // L'orario è la cosa da leggere: #222 semibold.
  ghostRange: { fontFamily: V2_FONT.semibold, fontSize: 12.5, lineHeight: 16, marginTop: 1, color: '#222222', fontVariant: ['tabular-nums'] },
  ghostDur: { fontFamily: V2_FONT.regular, fontSize: 11, lineHeight: 14, marginTop: 1, color: V2.ink2, fontVariant: ['tabular-nums'] },
  // Colonna larga (Giorno): stesse misure del testo dei blocchi veri.
  // In Giorno sulla scala dei blocchi (nome 12/600, orario 11/400): Tiziano 14/12/2026.
  ghostKindWide: { fontSize: 11, lineHeight: 14 },
  ghostRangeWide: { fontSize: 12, lineHeight: 15 },
  // Durata (solo in mano) in alto a destra, sulla riga del tipo: in una guida da un'ora non c'è una terza riga.
  ghostDurWide: { position: 'absolute', top: 5, right: 8, marginTop: 0, fontSize: 11, lineHeight: 14 },
  // Bordo in alto / in basso: si trascina per allungare, nessun segno visibile.
  edgeHit: { position: 'absolute', left: 0, right: 0, height: EDGE_HIT, zIndex: 9 },
  // Patina: bianca semitrasparente, sopra blocchi, fasce e linea dell'ora (fino a 10), sotto la bozza (12).
  veil: { backgroundColor: 'rgba(255,255,255,0.62)', zIndex: 11 },
  // Card sollevata (stile Airbnb), più marcata del token `fab`: la bozza è la protagonista per presenza propria.
  ghostRest: {
    boxShadow: [
      { offsetX: 0, offsetY: 2, blurRadius: 6, spreadDistance: 0, color: 'rgba(17,17,17,0.10)' },
      { offsetX: 0, offsetY: 10, blurRadius: 24, spreadDistance: -2, color: 'rgba(17,17,17,0.20)' },
    ],
  },
  // Orario del bordo in mano, sopra l'etichetta dell'ora nella colonna a sinistra.
  // «14:15» è più largo delle etichette «14» della colonna: carattere un filo più
  // piccolo e stretto, su una riga sola, così non va mai a capo.
  ghostEdge: { position: 'absolute', left: 0, zIndex: 12, backgroundColor: '#FFFFFF', paddingLeft: 1 },
  ghostEdgeText: { fontSize: 9.5, fontWeight: '600', color: V2.ink, letterSpacing: -0.3, fontVariant: ['tabular-nums'] },
  /* ── Barra «Guida ⌄ · Continua» (anteprima C-b approvata, 05/11/2026) ── */
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingTop: 12,
    paddingHorizontal: 20,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 0.5,
    borderTopColor: 'rgba(17,17,17,0.10)',
  },
  barWhen: { flex: 1, minWidth: 0 },
  barKindRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  barKind: { fontSize: 17, fontWeight: '600', color: V2.ink, letterSpacing: -0.3, lineHeight: 22 },
  barDay: { fontSize: 13.5, fontWeight: '500', color: V2.ink2, marginTop: 1, lineHeight: 18 },
  barRange: { color: V2.ink, textDecorationLine: 'underline', fontVariant: ['tabular-nums'] },
  // Barra v2: orario semibold (la cosa da leggere), giorno e chi a 400; tipo e «Annulla» a 400, Annulla sottolineato.
  barRangeV2: { fontFamily: V2_FONT.semibold, fontSize: 17, lineHeight: 22, letterSpacing: -0.3, color: V2.ink, fontVariant: ['tabular-nums'] },
  barDayV2: { fontFamily: V2_FONT.regular, fontSize: 14, color: V2.ink2, letterSpacing: 0 },
  barActions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3 },
  barKindV2: { fontFamily: V2_FONT.regular, fontSize: 14, lineHeight: 18, color: V2.ink2 },
  barDot: { fontFamily: V2_FONT.regular, fontSize: 14, color: V2.ink3 },
  barCancel: { fontFamily: V2_FONT.medium, fontSize: 14, lineHeight: 18, color: V2.ink, textDecorationLine: 'underline' },
});
