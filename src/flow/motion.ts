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
  momentIntroMs: 1500,
  momentArtMs: 280,
} as const;

const never = ReduceMotion.Never;

/** Usabile anche dentro un worklet (gesti). */
export const flowTiming = (duration: number) => {
  'worklet';
  return { duration, easing: FLOW_EASE, reduceMotion: ReduceMotion.Never };
};

/** Entrata del contenuto: da 24 pt nel verso del movimento, in dissolvenza. */
export const stageEntering = (dir: SharedValue<number>) => () => {
  'worklet';
  const t = { duration: FLOW.inMs, easing: FLOW_EASE, reduceMotion: never };
  return {
    initialValues: { opacity: 0, transform: [{ translateX: FLOW.shift * dir.value }] },
    animations: {
      opacity: withDelay(FLOW.inDelayMs, withTiming(1, t)),
      transform: [{ translateX: withDelay(FLOW.inDelayMs, withTiming(0, t)) }],
    },
  };
};

/** Uscita del contenuto: 24 pt dall'altra parte, in dissolvenza. */
export const stageExiting = (dir: SharedValue<number>) => () => {
  'worklet';
  const t = { duration: FLOW.outMs, easing: FLOW_EASE, reduceMotion: never };
  return {
    initialValues: { opacity: 1, transform: [{ translateX: 0 }] },
    animations: {
      opacity: withTiming(0, t),
      transform: [{ translateX: withTiming(-FLOW.shift * dir.value, t) }],
    },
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
