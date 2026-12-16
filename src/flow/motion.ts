/**
 * REG-819 — coreografia del percorso unico (prototipo approvato da Tiziano il
 * 28/11/2026). Il guscio resta fermo; si muove solo il contenuto, che scorre
 * di poco e dissolve. Una curva sola, niente molle e niente overshoot;
 * «Riduci movimento» non spegne niente (`ReduceMotion.Never`).
 *
 * È l'unica eccezione alla regola «solo dissolvenze» del design system §15,
 * e vale solo per i percorsi a passi.
 */
import { Easing, ReduceMotion, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';

/** Parte decisa, si posa morbida. */
export const FLOW_EASE = Easing.bezier(0.22, 1, 0.36, 1);

export const FLOW = {
  /** Uscita del contenuto. */
  outMs: 180,
  /** Entrata del contenuto, con un filo di ritardo sull'uscita. */
  inMs: 260,
  inDelayMs: 40,
  /** Quanto scorre il contenuto, in punti. */
  shift: 24,
  /** Linea di avanzamento. */
  barMs: 280,
  /** «Indietro», X e CTA che dissolvono (momento di pausa, cambio di testo). */
  chromeMs: 150,
  /** Icona del passo. */
  heroMs: 240,
  /** Momento di pausa: durata minima a schermo e tempi dell'entrata. */
  momentMinMs: 900,
  momentArtMs: 280,
} as const;

const never = ReduceMotion.Never;

/** Usabile anche dentro un worklet (gesti). */
export const flowTiming = (duration: number) => {
  'worklet';
  return { duration, easing: FLOW_EASE, reduceMotion: ReduceMotion.Never };
};

/**
 * Cambio passo come Airbnb (video della recensione, 16/12/2026): la pagina
 * intera scorre, la vecchia esce dall'altra parte mentre la nuova entra,
 * testata e piede fermi, senza dissolvenza. Curva lunga che decelera senza
 * rimbalzo (easeOutQuint): 90% della corsa in ~230 ms, assestata a 600 ms,
 * come il push nativo che imita.
 */
export const STEP_SLIDE_MS = 600;

/** Entrata del contenuto: da tutta la larghezza nel verso del movimento. */
export const stageEntering = (dir: SharedValue<number>) => (values: { targetWidth: number }) => {
  'worklet';
  const t = { duration: STEP_SLIDE_MS, easing: FLOW_EASE, reduceMotion: never };
  return {
    initialValues: { opacity: 1, transform: [{ translateX: values.targetWidth * dir.value }] },
    animations: { transform: [{ translateX: withTiming(0, t) }] },
  };
};

/** Uscita del contenuto: tutta la larghezza dall'altra parte, insieme all'entrata. */
export const stageExiting = (dir: SharedValue<number>) => (values: { currentWidth: number }) => {
  'worklet';
  const t = { duration: STEP_SLIDE_MS, easing: FLOW_EASE, reduceMotion: never };
  return {
    initialValues: { opacity: 1, transform: [{ translateX: 0 }] },
    animations: { transform: [{ translateX: withTiming(-values.currentWidth * dir.value, t) }] },
  };
};

/** Icona del passo: una scala appena accennata insieme al contenuto. */
export const heroEntering = () => {
  'worklet';
  const t = { duration: FLOW.heroMs, easing: FLOW_EASE, reduceMotion: never };
  return {
    initialValues: { transform: [{ scale: 0.96 }] },
    animations: { transform: [{ scale: withDelay(FLOW.inDelayMs, withTiming(1, t)) }] },
  };
};
