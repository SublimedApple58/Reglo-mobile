import { useTabRoleGate } from '../../../src/components/TabRoleGate';
import { Stack } from 'expo-router';
import { useTabStackOptions } from '../../../src/components/tabBarSpace';
import { TabSceneInsets } from '../../../src/components/TabSceneInsets';
import { FORM_SHEET } from '../../../src/utils/sheetPresentation';

/**
 * REG-638 Road libero — tab «Road»: mappa con la posizione e «Avvia guida».
 * Il foglio «Avvia guida» è un form sheet alto quanto il contenuto che scorre
 * da sé (design-system §13.2.1); informativa come in home.
 */
// Deep link a un foglio della tab Road: sotto c'è sempre la tab (il foglio si
// presenta sopra, non al posto della schermata).
export const unstable_settings = { initialRouteName: 'index' };

// REG-800: su iOS (barra nativa) le pagine a schermo pieno si tengono lo spazio della barra.
const STACK_OPTIONS = { headerShown: false };

export default function DriveLayout() {
  const stackOptions = useTabStackOptions('drive', STACK_OPTIONS);
  const gate = useTabRoleGate('drive');
  if (gate) return gate;
  return (
    <TabSceneInsets>
      <Stack screenOptions={stackOptions}>
        <Stack.Screen name="index" />
        {/* Campanella: notifiche come push di questo stack (swipe indietro nativo). */}
        <Stack.Screen name="notifications" />
        {/* REG-662: avvio in tre fogli spinti uno sopra l'altro (giù = passo prima, X = chiude tutto). */}
        <Stack.Screen name="avvia" options={FORM_SHEET} />
        <Stack.Screen name="avvia-allievo" options={FORM_SHEET} />
        <Stack.Screen name="avvia-parti" options={FORM_SHEET} />
        <Stack.Screen name="road-privacy" options={FORM_SHEET} />
        {/* Guida appena finita col pagellino da compilare: si apre da sola (una volta per avvio). */}
        <Stack.Screen name="appena-finita" options={FORM_SHEET} />
        {/* «Compila il pagellino» dalla tab: lo stack /road esiste solo in guida. */}
        <Stack.Screen name="pagellino" options={FORM_SHEET} />
        <Stack.Screen name="note" options={FORM_SHEET} />
        {/* REG-658: la sede non ha l'indirizzo (avviso, una volta per avvio). */}
        <Stack.Screen name="sede-mancante" options={FORM_SHEET} />
        {/* «Ultime guide»: percorso della guida e mappa a tutto schermo, come in home. */}
        <Stack.Screen name="road-percorso" options={FORM_SHEET} />
        <Stack.Screen name="road-segnalazioni" options={FORM_SHEET} />
        {/* REG-832: a guida finita le segnalazioni si correggono e si aggiungono dal «Percorso». */}
        <Stack.Screen name="road-segnalazione" options={FORM_SHEET} />
        <Stack.Screen name="road-tipo" options={FORM_SHEET} />
        <Stack.Screen name="lesson-note" options={FORM_SHEET} />
        <Stack.Screen name="road-sposta" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="road-aggiungi" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="road-aggiungi-tipo" options={FORM_SHEET} />
        {/* REG-646: punti critici dell'autoscuola (schermata intera) e dettaglio di un punto. */}
        <Stack.Screen name="punti-critici" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        <Stack.Screen name="punto-critico" options={FORM_SHEET} />
        <Stack.Screen name="road-map" options={{ presentation: 'fullScreenModal', headerShown: false }} />
      </Stack>
    </TabSceneInsets>
  );
}
