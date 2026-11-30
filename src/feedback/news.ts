import type { Href, Router } from 'expo-router';
import * as Haptics from '../utils/haptics';

/**
 * Il Foglio di notizia (design-system §5.7): la brutta notizia che chiude il
 * flusso. Si chiude tutta la pila di fogli del flusso e sulla schermata di
 * partenza si apre un form sheet con titolo, una o due righe (perché, e cosa
 * fare) e UN bottone. È il foglio «Crediti finiti» (REG-784) reso generico.
 *
 * Seed-and-callback: l'azione del bottone è una closure, quindi passa dallo
 * store e non dai parametri della rotta.
 */
export type News = {
  title: string;
  line: string;
  /** Default «Ho capito»: chiude e basta. */
  cta?: string;
  /** Eseguita DOPO la chiusura del foglio (es. riaprire il calendario). */
  onCta?: () => void;
};

let _news: News | null = null;
const _listeners = new Set<() => void>();

export const newsStore = {
  get: () => _news,
  set(news: News | null) {
    _news = news;
    _listeners.forEach((fn) => fn());
  },
  subscribe(fn: () => void) {
    _listeners.add(fn);
    return () => {
      _listeners.delete(fn);
    };
  },
};

/** Il tempo che un form sheet nativo impiega a chiudersi prima di aprirne un altro. */
export const SHEET_SETTLE_MS = 380;

/**
 * Chiude la pila fino a `home` (la schermata da cui è partito il flusso) e
 * apre il Foglio di notizia. `sheet` è la rotta del foglio nello stack di
 * quella tab (ogni stack registra la sua, come per `credits-needed`).
 */
export function openNews(router: Router, news: News, { home, sheet }: { home?: Href; sheet: Href }) {
  newsStore.set(news);
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
  if (!home) {
    router.push(sheet);
    return;
  }
  router.dismissTo(home);
  setTimeout(() => router.push(sheet), SHEET_SETTLE_MS);
}

/**
 * Il Foglio di notizia AL POSTO del foglio aperto (posto liberato, ultimo
 * minuto): stessa mossa di `credits-needed`, un `replace` nello stesso stack.
 */
export function replaceWithNews(router: Router, news: News, sheet: Href) {
  newsStore.set(news);
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
  router.replace(sheet);
}
