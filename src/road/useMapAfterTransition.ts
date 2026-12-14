import { useEffect, useState } from 'react';
import { useNavigation } from 'expo-router';

/**
 * Quando montare una mappa MapLibre in una pagina che si apre con lo zoom (piano 007, 14/12/2026).
 *
 * MapLibre disegna le tessere sul thread principale: finché la prima inquadratura non è completa tocchi e gesti
 * arrivano in ritardo (si poteva tornare indietro solo a mappa caricata). Quindi la mappa si MONTA solo a transizione
 * finita e a interfaccia ferma (`requestIdleCallback`; se `transitionEnd` non arriva, dopo 900 ms); fino ad allora
 * la pagina mostra il disegno del percorso, che non costa niente. All'inizio della chiusura `closing` diventa vero
 * (la mappa sfuma) e dopo 130 ms `mounted` torna falso: la mappa si smonta mentre l'animazione la fa il sistema, e a
 * zoom chiuso la lista sotto è libera subito. Se la chiusura col dito si annulla (`gestureCancel`) la mappa torna.
 */
export function useMapAfterTransition() {
  const navigation = useNavigation();
  const [mounted, setMounted] = useState(false);
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    let idle: number | null = null;
    let done = false;
    const mount = () => {
      if (done) return;
      done = true;
      clearTimeout(fallback);
      idle = requestIdleCallback(() => setMounted(true), { timeout: 400 });
    };
    const fallback = setTimeout(mount, 900);
    const nav = navigation as unknown as {
      addListener: (e: string, cb: (ev: { data?: { closing?: boolean } }) => void) => () => void;
    };
    const close = () => setClosing(true);
    const offs = [
      nav.addListener('transitionEnd', (ev) => {
        if (!ev.data?.closing) mount();
      }),
      nav.addListener('transitionStart', (ev) => {
        if (ev.data?.closing) close();
      }),
      nav.addListener('beforeRemove', close),
      // Chiusura col dito annullata (la pagina resta): la mappa torna.
      nav.addListener('gestureCancel', () => {
        setClosing(false);
        setMounted(true);
      }),
    ];
    return () => {
      done = true;
      clearTimeout(fallback);
      if (idle != null) cancelIdleCallback(idle);
      offs.forEach((off) => off());
    };
  }, [navigation]);
  useEffect(() => {
    if (!closing) return;
    const t = setTimeout(() => setMounted(false), 130);
    return () => clearTimeout(t);
  }, [closing]);
  return { mounted, closing };
}
