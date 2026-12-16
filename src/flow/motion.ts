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
 * testata e piede fermi, senza dissolvenza. Curva misurata sui fotogrammi del
 * video (60 fps, piano 011, terzo giro): 14% della corsa a 17 ms, 50% a 117 ms,
 * 85% a 250 ms, 98% a 450 ms, ferma a ~600 ms; decelerazione esponenziale
 * senza rimbalzo. La curva che la segue meglio è 700 ms `STEP_EASE`
 * (scarto quadratico 0,009; la precedente 600 ms `FLOW_EASE` andava avanti del
 * 15% a metà corsa).
 */
export const STEP_SLIDE_MS = 700;
export const STEP_EASE = Easing.bezier(0.25, 1, 0.5, 1);

/**
 * Linea di avanzamento: parte insieme alla pagina e cresce con la sua stessa
 * curva (video di Airbnb: 50% a ~110 ms, 90% a ~270 ms, ferma a ~470 ms).
 * Prima correva da sola in 280 ms `FLOW_EASE` (metà già a ~40 ms).
 */
export const STEP_TIMING = { duration: STEP_SLIDE_MS, easing: STEP_EASE, reduceMotion: ReduceMotion.Never };
export const FLOW_BAR = STEP_TIMING;

/** Entrata del contenuto: da tutta la larghezza nel verso del movimento. */
export const stageEntering = (dir: SharedValue<number>) => (values: { targetWidth: number }) => {
  'worklet';
  const t = { duration: STEP_SLIDE_MS, easing: STEP_EASE, reduceMotion: never };
  return {
    initialValues: { opacity: 1, transform: [{ translateX: values.targetWidth * dir.value }] },
    animations: { transform: [{ translateX: withTiming(0, t) }] },
  };
};

/** Uscita del contenuto: tutta la larghezza dall'altra parte, insieme all'entrata. */
export const stageExiting = (dir: SharedValue<number>) => (values: { currentWidth: number }) => {
  'worklet';
  const t = { duration: STEP_SLIDE_MS, easing: STEP_EASE, reduceMotion: never };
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
