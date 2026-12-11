import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { regloApi } from '../services/regloApi';

/**
 * Le righe «Notifiche» ed «Elimina account», uguali nel Profilo allievo
 * (`SettingsScreen`) e in «Tu» di istruttore e titolare (`MoreScreen`).
 */
export function useNotificationsRow(onToast: (text: string, tone: 'success' | 'info') => void) {
  const [enabled, setEnabled] = useState(false);

  const check = useCallback(async () => {
    if (Platform.OS === 'web') return;
    const { granted } = await Notifications.getPermissionsAsync();
    setEnabled(granted);
  }, []);

  useEffect(() => {
    void check();
    // Rilegge al ritorno nell'app: il permesso si cambia dalle impostazioni del telefono.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => sub.remove();
  }, [check]);

  const tap = useCallback(async () => {
    if (Platform.OS === 'web') return;
    if (enabled) {
      await Linking.openSettings();
      return;
    }
    const { granted } = await Notifications.requestPermissionsAsync();
    if (granted) {
      setEnabled(true);
      onToast('Notifiche attivate!', 'success');
    } else {
      onToast('Abilita le notifiche dalle impostazioni del dispositivo', 'info');
      await Linking.openSettings();
    }
  }, [enabled, onToast]);

  return { enabled, tap };
}

export function useDeleteAccount({
  student,
  signOut,
  onError,
}: {
  student: boolean;
  signOut: () => Promise<void> | void;
  onError: (message: string | null) => void;
}) {
  const [deleting, setDeleting] = useState(false);

  const ask = () => {
    Alert.alert(
      'Elimina account',
      // REG-629: l'allievo deve sapere che l'autoscuola non lo perde di vista
      // del tutto. Nome, guide e pagamenti restano per gli obblighi contabili.
      student
        ? "Questa azione è definitiva: perderai l'accesso all'app e cancelleremo email, telefono, foto e firma.\n\nLa tua autoscuola conserverà il tuo nome, lo storico delle guide e dei pagamenti, come richiesto dagli obblighi contabili."
        : "Questa azione è definitiva: perderai accesso all'app e i tuoi dati profilo verranno rimossi.",
      [
        { text: 'Annulla', style: 'cancel' },
        {
          text: 'Elimina',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            onError(null);
            try {
              await regloApi.deleteAccount({ confirm: true });
              await signOut();
            } catch (err) {
              onError(err instanceof Error ? err.message : 'Errore durante eliminazione account');
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  };

  return { deleting, ask };
}
