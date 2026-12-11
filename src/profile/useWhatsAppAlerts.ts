import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking } from 'react-native';
import { regloApi } from '../services/regloApi';

/**
 * «Avvisi su WhatsApp» (REG-500) come interruttore di una riga del Profilo
 * (REG-966). Stessa logica di `WhatsAppAlertsRow`: niente aggiornamento
 * ottimistico, l'interruttore si muove quando il server ha risposto; per
 * riaccendere dopo uno STOP si apre WhatsApp con «START» già scritto e lo
 * stato si rilegge al ritorno nell'app.
 */
export function useWhatsAppAlerts(active = true) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [startUrl, setStartUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const pref = await regloApi.getWhatsAppPreference();
      setEnabled(pref.enabled);
      setStartUrl(pref.startUrl ?? null);
    } catch {
      setEnabled(null);
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    void load();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void load();
    });
    return () => sub.remove();
  }, [active, load]);

  const change = useCallback(
    async (next: boolean) => {
      if (busy) return;
      setBusy(true);
      try {
        const res = await regloApi.setWhatsAppPreference(next);
        if (next && res.needsStart) {
          const url = res.startUrl ?? startUrl;
          if (url) await Linking.openURL(url);
          else Alert.alert('WhatsApp non è attivo', 'La tua autoscuola non manda avvisi su WhatsApp.');
        }
        await load();
      } catch {
        Alert.alert('Non siamo riusciti a salvare', 'Riprova tra poco.');
      } finally {
        setBusy(false);
      }
    },
    [busy, startUrl, load],
  );

  return { enabled, busy, change };
}
