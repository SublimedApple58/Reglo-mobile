import { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';

/**
 * Dissolvenza degli errori e dei testi che cambiano (§15: 150–200 ms, niente
 * entrate dal basso). Qui stava anche lo scheletro a passi del «Primo accesso»
 * e dell'onboarding: dal REG-819 tutti i percorsi usano `src/flow` (`FlowShell`).
 */
export const fadeIn = FadeIn.duration(180).reduceMotion(ReduceMotion.Never);
export const fadeOut = FadeOut.duration(150).reduceMotion(ReduceMotion.Never);
