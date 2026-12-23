import { Alert, Linking } from 'react-native';
import { WEB_BASE_URL } from '../services/apiClient';

/** Voci delle Impostazioni dell'account del web che l'app non ha (si aprono nel browser). */
export type WebSettingsPane = 'business' | 'abbonamento' | 'documenti';

const TITLES: Record<WebSettingsPane, string> = {
  business: 'Informazioni aziendali',
  abbonamento: 'Abbonamento',
  documenti: 'Contratto e fattura',
};

/**
 * Apre nel browser la voce `pane` delle Impostazioni dell'account del web (stesso ambiente dell'app).
 * Senza sessione web il login riporta alle Impostazioni, non alla voce: limite del middleware web.
 */
export function openWebSettings(pane: WebSettingsPane) {
  void Linking.openURL(`${WEB_BASE_URL}/it/user/autoscuole?tab=settings&pane=${pane}`).catch(() =>
    Alert.alert('Non si apre', `Apri app.reglo.it dal browser: Impostazioni › ${TITLES[pane]}.`),
  );
}
