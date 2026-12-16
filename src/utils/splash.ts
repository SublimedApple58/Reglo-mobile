import * as SplashScreen from 'expo-splash-screen';

/**
 * Splash nativa → app senza tappe in mezzo (16/12/2026, prima piano 007).
 *
 * La splash nativa (app.json, `expo-splash-screen`) resta sopra finché l'app sotto non è pronta E disegnata: è
 * `AuthGate` (`app/_layout.tsx`) a toglierla, e la splash sfuma (250 ms) direttamente sull'Agenda o sulla Home. Prima
 * la splash si toglieva appena il logo grigio di `LoadingScreen` era disegnato e quel logo restava da solo un attimo
 * (la «rotella» prima dell'Agenda).
 *
 * Rete di sicurezza: se l'avvio va per le lunghe (rete lenta) la splash va comunque via dopo 3 s e `LoadingScreen`
 * mostra il logo in dissolvenza finché l'app non è pronta.
 */
SplashScreen.preventAutoHideAsync().catch(() => undefined);
SplashScreen.setOptions({ fade: true, duration: 250 });

let hidden = false;
const listeners = new Set<() => void>();

export function hideSplash() {
  if (hidden) return;
  hidden = true;
  SplashScreen.hideAsync().catch(() => undefined);
  listeners.forEach((l) => l());
  listeners.clear();
}

export const isSplashHidden = () => hidden;

/** Chiamata quando la splash va via (subito se è già andata). Restituisce la disiscrizione. */
export function onSplashHidden(cb: () => void): () => void {
  if (hidden) {
    cb();
    return () => undefined;
  }
  listeners.add(cb);
  return () => listeners.delete(cb);
}

setTimeout(hideSplash, 3000);
