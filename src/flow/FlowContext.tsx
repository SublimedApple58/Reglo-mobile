import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, type ImageSourcePropType, type TextInput } from 'react-native';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { FLOW } from './motion';
import { pairedWithNext, progressOf, type FlowStep, type FlowStepKey } from './steps';

/**
 * REG-819 — stato del percorso unico: UNA lista di passi (da `buildSteps`),
 * UNA bozza, UN avanzamento. Le schermate dei passi vivono dentro `FlowShell`
 * e parlano con il percorso solo da qui.
 */

/**
 * Momento di pausa («Rieccoti, Sara» · «Ti mancano tre passi.»), o il momento
 * vero di fine percorso («Eccoti, Sara!»): con `cta` diventa il momento v2 a
 * tutta pagina (`Moment`, piano 009) e resta finché l'allievo non tocca la CTA.
 */
export type FlowMoment = {
  title: string;
  subtitle?: string;
  /** L'icona 3D (assente = quella del guscio). */
  art?: ImageSourcePropType;
  /** La riga dell'autoscuola col logo accanto al nome. */
  school?: { name: string; logoUrl?: string | null; after?: string } | null;
  cta?: { label: string; onPress: () => void };
  /** La manciata di coriandoli (scelta B). */
  confetti?: boolean;
};

/** Quello che un passo chiede al guscio: la CTA, la X, cosa c'è sotto. */
export type FlowChrome = {
  cta: string;
  ctaDisabled?: boolean;
  loading?: boolean;
  onCta: () => void;
  /** X in alto a destra (passo rimandabile da solo). */
  onClose?: () => void;
  /** Sotto la CTA («Configura in seguito», «Esci»). */
  below?: React.ReactNode;
  /** Cambia quando cambia `below` (il guscio non confronta i nodi). */
  belowKey?: string;
  /**
   * CTA lime (design system §1.1.1): solo dove il percorso compie l'azione
   * chiave, cioè dove nasce o si attiva l'account («Crea account», «Conferma ed entra»).
   */
  ctaBrand?: boolean;
};

type MomentOptions = FlowMoment & {
  /** Lavoro da fare mentre il momento è a schermo (es. una chiamata). Se fallisce si torna al passo. */
  work?: () => Promise<void>;
  /** Durata minima a schermo. */
  minMs?: number;
  /** false = il momento si mostra sopra il passo corrente, senza avanzare (rientro). */
  advance?: boolean;
  /** true = il momento resta a schermo anche dopo (è l'ultima cosa del percorso: «Eccoti»). */
  hold?: boolean;
  /**
   * true = «Rieccoti» del rientro: momento a tutta pagina col timbro grigio e la
   * CTA «Continua»; resta finché l'allievo non la tocca (niente durata).
   */
  resume?: boolean;
};

/** «Rieccoti»: il timbro grigio, l'icona del percorso da completare (anteprima 009/02). */
const RESUME_ART = require('../../assets/icons3d-ai/timbro-grigio.png');
const RESUME_CTA = 'Continua';

export type FlowContextValue<D> = {
  steps: readonly FlowStep[];
  index: number;
  step: FlowStep;
  isFirst: boolean;
  isLast: boolean;
  /** 0–1, `null` = percorso di un passo solo (niente linea). */
  progress: number | null;
  /** +1 avanti, −1 indietro: lo leggono le transizioni. */
  direction: SharedValue<number>;
  draft: D;
  update: (patch: Partial<D>) => void;
  /** Ultima bozza, anche dentro una callback appena dopo `update`. */
  getDraft: () => D;
  /**
   * Va al passo dopo. `keyboard: 'dismiss'` = il passo dopo non ha campi: la
   * tastiera scende subito, insieme al contenuto.
   */
  next: (patch?: Partial<D>, options?: { keyboard?: 'keep' | 'dismiss' }) => void;
  back: () => void;
  /**
   * Rientro deciso a percorso già aperto (Primo accesso: prima va riverificato
   * il numero): va a `index` e, fatto quel passo, salta a `then`.
   */
  resumeTo: (index: number, then: number | null) => void;
  /** Il salvataggio dell'ultimo passo è in corso (`onFinish`). */
  finishing: boolean;
  /** Errore dell'ultimo salvataggio: lo mostra il passo che ha salvato. */
  finishError: string | null;
  clearFinishError: () => void;
  /** Va a un passo qualunque. */
  goTo: (key: FlowStepKey) => void;
  /**
   * Dal riepilogo: va a correggere un passo. «Continua» e «indietro» da lì
   * riportano dritti al riepilogo, senza ripassare da tutti gli altri.
   */
  edit: (key: FlowStepKey) => void;
  has: (key: FlowStepKey) => boolean;
  canGoBack: boolean;
  moment: FlowMoment | null;
  /** Mostra il momento di pausa; l'avanzamento continua dalla stessa linea. */
  runMoment: (options: MomentOptions) => Promise<void>;
  /** Tocco sul momento: lo accorcia (non interrompe il lavoro in corso). */
  skipMoment: () => void;
  /** Toglie un momento tenuto con `hold` (qualcosa è andato storto dopo). */
  clearMoment: () => void;
  // ── per il guscio ──
  chrome: FlowChrome | null;
  /** L'ultimo registrato, letto al tocco (le callback cambiano a ogni render). */
  getChrome: () => FlowChrome | null;
  chromeVersion: number;
  registerChrome: (chrome: FlowChrome) => void;
  /** Campo invisibile del guscio che tiene aperta la tastiera fra due passi. */
  keyboardHolder: React.RefObject<TextInput | null>;
};

const FlowContext = createContext<FlowContextValue<unknown> | null>(null);

const chromeSignature = (c: FlowChrome) =>
  [c.cta, c.ctaDisabled ? 1 : 0, c.loading ? 1 : 0, c.onClose ? 1 : 0, c.below ? 1 : 0, c.belowKey ?? '', c.ctaBrand ? 1 : 0].join('|');

export function FlowProvider<D>({
  steps,
  initialDraft,
  initialIndex = 0,
  initialThen = null,
  intro,
  onExit,
  onFinish,
  tailSteps = 0,
  children,
}: {
  steps: readonly FlowStep[];
  /**
   * Flusso unico (10/12): passi che aspettano DOPO questo percorso, nello
   * stesso flusso (i documenti del fascicolo, col modulo Gestionale). La linea
   * li conta: all'ultimo passo di qui non è piena.
   */
  tailSteps?: number;
  initialDraft: D;
  /** Rientro: il passo da cui riprendere (`resumeIndex`). */
  initialIndex?: number;
  /** Rientro: fatto il passo `initialIndex` si salta a questo (`resumePlan`). */
  initialThen?: number | null;
  /**
   * «Continua» sull'ULTIMO passo quando il passo non ha una sua CTA (percorsi
   * senza riepilogo: un passo solo, o patente e cambio): salva e chiude. Se
   * lancia, il messaggio finisce in `finishError`.
   */
  onFinish?: (draft: D) => Promise<void>;
  /** Rientro: momento mostrato all'apertura («Rieccoti, Sara» · «Ti mancano tre passi.»). */
  intro?: FlowMoment;
  /** «Indietro» sul primo passo: esce dal percorso. Assente = niente «indietro» (percorso bloccante). */
  onExit?: () => void;
  children: React.ReactNode;
}) {
  const last = Math.max(steps.length - 1, 0);
  const [index, setIndex] = useState(() => Math.min(Math.max(initialIndex, 0), last));
  const indexRef = useRef(index);
  indexRef.current = index;
  const direction = useSharedValue(1);

  const [draft, setDraft] = useState<D>(initialDraft);
  const draftRef = useRef(draft);
  const update = useCallback((patch: Partial<D>) => {
    draftRef.current = { ...draftRef.current, ...patch };
    setDraft(draftRef.current);
  }, []);
  const getDraft = useCallback(() => draftRef.current, []);

  // Fra due passi con un campo la tastiera non deve scendere e risalire: il
  // fuoco passa per un attimo a un campo invisibile del guscio, poi al campo
  // del passo nuovo (`useFlowFocus`). Se il passo nuovo non ha campi, a
  // transizione finita il campo invisibile lascia il fuoco e la tastiera scende.
  const keyboardHolder = useRef<TextInput | null>(null);
  const holdKeyboard = useCallback(() => {
    if (!Keyboard.isVisible()) return;
    keyboardHolder.current?.focus();
    setTimeout(() => {
      if (keyboardHolder.current?.isFocused()) keyboardHolder.current.blur();
    }, FLOW.inDelayMs + FLOW.inMs + 120);
  }, []);

  const move = useCallback(
    (to: number, keepKeyboard = true, dir?: 1 | -1) => {
      const from = indexRef.current;
      const target = Math.min(Math.max(to, 0), last);
      if (target === from) return;
      if (keepKeyboard) holdKeyboard();
      direction.value = dir ?? (target > from ? 1 : -1);
      indexRef.current = target;
      setIndex(target);
    },
    [direction, holdKeyboard, last],
  );

  // Correzione dal riepilogo: il passo da cui si è partiti (il riepilogo).
  const returnTo = useRef<number | null>(null);
  // Rientro: dopo il passo rifatto si salta qui (solo in avanti).
  const resumeThen = useRef<number | null>(initialThen);

  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const finishingRef = useRef(false);
  const finish = useCallback(async () => {
    const run = finishRef.current;
    if (!run || finishingRef.current) return;
    finishingRef.current = true;
    setFinishError(null);
    setFinishing(true);
    try {
      await run(draftRef.current);
    } catch (error) {
      setFinishError(error instanceof Error && error.message ? error.message : 'Non siamo riusciti a salvare. Riprova.');
    } finally {
      finishingRef.current = false;
      setFinishing(false);
    }
  }, []);
  const clearFinishError = useCallback(() => setFinishError(null), []);

  const next = useCallback(
    (patch?: Partial<D>, options?: { keyboard?: 'keep' | 'dismiss' }) => {
      if (patch) update(patch);
      const keep = options?.keyboard !== 'dismiss';
      if (!keep) Keyboard.dismiss();
      const from = indexRef.current;
      const home = returnTo.current;
      if (from >= last && home === null) {
        void finish();
        return;
      }
      const then = resumeThen.current;
      if (then !== null && home === null) {
        resumeThen.current = null;
        if (then > from + 1) {
          move(then, keep);
          return;
        }
      }
      // Patente e cambio sono una domanda sola: dalla patente si passa dal cambio.
      if (home !== null && pairedWithNext(steps, from) === false) {
        returnTo.current = null;
        move(home, false);
        return;
      }
      if (home !== null && from + 1 >= home) returnTo.current = null;
      move(from + 1, keep);
    },
    [finish, last, move, steps, update],
  );
  const resumeTo = useCallback(
    (index: number, then: number | null) => {
      resumeThen.current = then;
      move(index, false, 1);
    },
    [move],
  );
  const back = useCallback(() => {
    const home = returnTo.current;
    if (home !== null) {
      // Si torna da dove si era venuti, col verso dell'«indietro».
      returnTo.current = null;
      move(home, false, -1);
      return;
    }
    if (indexRef.current === 0) onExit?.();
    else move(indexRef.current - 1);
  }, [move, onExit]);
  const edit = useCallback(
    (key: FlowStepKey) => {
      const i = steps.findIndex((s) => s.key === key);
      if (i < 0 || i === indexRef.current) return;
      returnTo.current = indexRef.current;
      move(i, false, -1);
    },
    [move, steps],
  );
  const goTo = useCallback(
    (key: FlowStepKey) => {
      const i = steps.findIndex((s) => s.key === key);
      if (i >= 0) move(i);
    },
    [move, steps],
  );
  const has = useCallback((key: FlowStepKey) => steps.some((s) => s.key === key), [steps]);

  // ── Momento di pausa ──
  // Il momento d'apertura (rientro, «Rieccoti») resta finché non si tocca «Continua».
  const [moment, setMoment] = useState<FlowMoment | null>(() =>
    intro
      ? { art: RESUME_ART, ...intro, cta: intro.cta ?? { label: RESUME_CTA, onPress: () => setMoment(null) } }
      : null,
  );
  const skipRef = useRef<(() => void) | null>(null);
  const wait = (ms: number) =>
    new Promise<void>((resolve) => {
      const t = setTimeout(resolve, ms);
      skipRef.current = () => {
        clearTimeout(t);
        resolve();
      };
    });
  const skipMoment = useCallback(() => skipRef.current?.(), []);
  const clearMoment = useCallback(() => setMoment(null), []);

  const runMoment = useCallback(
    async ({ work, minMs = FLOW.momentMinMs, advance = true, hold = false, resume = false, ...content }: MomentOptions) => {
      const from = indexRef.current;
      direction.value = 1;
      // Il momento non ha campi: la tastiera scende subito, insieme al contenuto.
      Keyboard.dismiss();
      if (resume) {
        // «Rieccoti»: si va avanti solo dalla CTA.
        await new Promise<void>((resolve) => {
          setMoment({ art: RESUME_ART, ...content, cta: { label: RESUME_CTA, onPress: resolve } });
        });
        setMoment(null);
        return;
      }
      setMoment(content);
      // La linea avanza subito: il momento fa parte dello stesso percorso.
      if (advance) move(from + 1, false);
      try {
        await Promise.all([work?.(), wait(minMs)]);
      } catch (error) {
        // Si torna al passo di prima, che mostra l'errore.
        if (advance) move(from, false);
        setMoment(null);
        throw error;
      } finally {
        skipRef.current = null;
      }
      direction.value = 1;
      if (!hold) setMoment(null);
    },
    [direction, move],
  );


  // ── Guscio ──
  const chromeRef = useRef<FlowChrome | null>(null);
  const [chromeVersion, setChromeVersion] = useState(0);
  const signature = useRef('');
  const registerChrome = useCallback((chrome: FlowChrome) => {
    chromeRef.current = chrome;
    const sig = chromeSignature(chrome);
    if (sig !== signature.current) {
      signature.current = sig;
      setChromeVersion((v) => v + 1);
    }
  }, []);

  const getChrome = useCallback(() => chromeRef.current, []);

  const value = useMemo<FlowContextValue<D>>(
    () => ({
      steps,
      index,
      step: steps[index],
      isFirst: index === 0,
      isLast: index === last,
      progress: tailSteps > 0 ? (index + 1) / (steps.length + tailSteps) : progressOf(steps, index),
      direction,
      draft,
      update,
      getDraft,
      next,
      back,
      goTo,
      resumeTo,
      finishing,
      finishError,
      clearFinishError,
      edit,
      has,
      canGoBack: index > 0 || Boolean(onExit),
      moment,
      runMoment,
      skipMoment,
      clearMoment,
      chrome: chromeRef.current,
      getChrome,
      chromeVersion,
      registerChrome,
      keyboardHolder,
    }),
    // `chromeVersion` porta con sé il contenuto di `chromeRef`.
    [steps, index, last, tailSteps, direction, draft, update, getDraft, next, back, goTo, resumeTo, finishing, finishError, clearFinishError, edit, has, onExit, moment, runMoment, skipMoment, clearMoment, chromeVersion, registerChrome, getChrome],
  );

  return <FlowContext.Provider value={value as FlowContextValue<unknown>}>{children}</FlowContext.Provider>;
}

/** Il percorso in corso. `D` è la bozza dell'ingresso (registrazione, primo accesso, sessione). */
export function useFlow<D = Record<string, unknown>>() {
  const ctx = useContext(FlowContext);
  if (!ctx) throw new Error('useFlow fuori da FlowProvider');
  return ctx as FlowContextValue<D>;
}
