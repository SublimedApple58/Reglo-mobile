import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking } from 'react-native';
import * as Haptics from 'expo-haptics';
import { regloApi } from '../services/regloApi';

/** Dopo «START» il webhook di WhatsApp arriva qualche secondo dopo: si rilegge così spesso, per così tanto. */
const POLL_MS = 2_000;
const WAIT_MS = 45_000;

/**
 * Attesa della conferma condivisa fra le schermate (Profilo allievo, «Tu» di
 * istruttore e titolare): se la schermata si smonta mentre si è su WhatsApp,
 * al ritorno l'attesa riprende.
 */
let waitingSince: number | null = null;

export type WhatsAppPhase = 'idle' | 'waiting' | 'timeout';

/**
 * «Avvisi su WhatsApp» (REG-500) come interruttore di una riga del Profilo
 * (REG-966). Niente aggiornamento ottimistico: l'interruttore si muove quando
 * il server ha risposto. Riaccendere dopo uno STOP apre WhatsApp con «START»
 * già scritto; la revoca la toglie il webhook quando il messaggio arriva, cioè
 * qualche secondo DOPO il ritorno nell'app. Per questo (piano 020 fase 10) al
 * ritorno l'app resta «In attesa della conferma» e rilegge ogni 2 s fino a 45 s;
 * se la conferma non arriva lo dice (`timeout`) e un nuovo tocco riapre la chat.
 */
export function useWhatsAppAlerts(active = true) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [startUrl, setStartUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<WhatsAppPhase>(waitingSince ? 'waiting' : 'idle');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mounted = useRef(true);

  const load = useCallback(async (): Promise<boolean | null> => {
    try {
      const pref = await regloApi.getWhatsAppPreference();
      if (!mounted.current) return pref.enabled;
      setEnabled(pref.enabled);
      setStartUrl(pref.startUrl ?? null);
      return pref.enabled;
    } catch {
      if (mounted.current) setEnabled(null);
      return null;
    }
  }, []);

  /** Rilegge finché la revoca non sparisce o il tempo non scade. */
  const poll = useCallback(async () => {
    clearTimeout(timer.current);
    if (!waitingSince || AppState.currentState !== 'active') return;
    const on = await load();
    if (!mounted.current || !waitingSince) return;
    if (on) {
      waitingSince = null;
      setPhase('idle');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      return;
    }
    if (Date.now() - waitingSince > WAIT_MS) {
      waitingSince = null;
      setPhase('timeout');
      return;
    }
    setPhase('waiting');
    timer.current = setTimeout(() => void poll(), POLL_MS);
  }, [load]);

  useEffect(() => {
    mounted.current = true;
    if (!active) return;
    void load();
    if (waitingSince) void poll();
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      // Di ritorno da WhatsApp: il conto dei 45 s parte da qui, non dal tocco.
      if (waitingSince) {
        waitingSince = Date.now();
        void poll();
      } else void load();
    });
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
      sub.remove();
    };
  }, [active, load, poll]);

  const change = useCallback(
    async (next: boolean) => {
      if (busy) return;
      setBusy(true);
      try {
        const res = await regloApi.setWhatsAppPreference(next);
        if (next && res.needsStart) {
          const url = res.startUrl ?? startUrl;
          if (url) {
            waitingSince = Date.now();
            setPhase('waiting');
            await Linking.openURL(url);
          } else Alert.alert('WhatsApp non è attivo', 'La tua autoscuola non manda avvisi su WhatsApp.');
        } else {
          waitingSince = null;
          setPhase('idle');
        }
        await load();
      } catch {
        waitingSince = null;
        setPhase('idle');
        Alert.alert('Non siamo riusciti a salvare', 'Riprova tra poco.');
      } finally {
        setBusy(false);
      }
    },
    [busy, startUrl, load],
  );

  return { enabled, busy, phase, change };
}
