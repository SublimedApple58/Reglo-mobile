import * as SplashScreen from 'expo-splash-screen';

/**
 * Splash nativa → caricamento senza stacco (piano 007, 14/12/2026).
 *
 * La splash nativa (app.json, `expo-splash-screen`) e `LoadingScreen` sono la stessa immagine (logo Reglo grigio
 * 70 pt centrato, come l'avvio di Airbnb). `LoadingScreen` è sempre montata all'avvio e toglie la splash quando il suo
 * logo è disegnato (`hideSplash` sull'`onLoad`), così fra le due non passa un lampo bianco. Rete di sicurezza: comunque
 * via dopo 2,5 s.
 */
SplashScreen.preventAutoHideAsync().catch(() => undefined);
SplashScreen.setOptions({ fade: true, duration: 150 });

let hidden = false;
export function hideSplash() {
  if (hidden) return;
  hidden = true;
  SplashScreen.hideAsync().catch(() => undefined);
}
setTimeout(hideSplash, 2500);
