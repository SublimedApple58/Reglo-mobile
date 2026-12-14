import * as SplashScreen from 'expo-splash-screen';

/**
 * Splash nativa → caricamento senza stacco (piano 007 fase 5, 14/12/2026).
 *
 * La splash nativa (app.json, `expo-splash-screen`) è il primo fotogramma del video di caricamento. Resta su finché
 * il fotogramma fermo di `LoadingScreen` non è disegnato (`hideSplash` sull'`onLoad`), altrimenti fra le due passava
 * un lampo bianco. Se il caricamento non serve (sessione già pronta) la toglie il layout al primo disegno; rete di
 * sicurezza: comunque via dopo 2,5 s.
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
