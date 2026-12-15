import { useTabRoleGate } from '../../../src/components/TabRoleGate';
import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { useTabStackOptions } from '../../../src/components/tabBarSpace';
import { TabSceneInsets } from '../../../src/components/TabSceneInsets';
import { sheetScreenListeners } from '../../../src/utils/sheetHaptics';
import { FORM_SHEET } from '../../../src/utils/sheetPresentation';

/**
 * Tab «Guide» dell'allievo (tavola 90, 13/12/2026; zoom dalle tavole 91–92):
 * la guida fatta è una pagina che su iOS nasce con lo zoom dalla riga
 * (miniatura → copertina mappa, o riga intera senza percorso); «Come stai
 * andando», la guida in programma e il posto di gruppo sono fogli v2; la mappa
 * grande è a tutto schermo (si muove col dito).
 */
// REG-800: su iOS (barra nativa) le pagine a schermo pieno si tengono lo spazio della barra.
// Fondo della tab bianco come le pagine v2: lo spazio della barra (paddingBottom) non fa una fascia.
const STACK_OPTIONS = { headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' } };

export default function GuideLayout() {
  const stackOptions = useTabStackOptions('guide', STACK_OPTIONS);
  const gate = useTabRoleGate('guide');
  if (gate) return gate;
  return (
    <TabSceneInsets>
      <Stack screenListeners={sheetScreenListeners} screenOptions={stackOptions}>
        <Stack.Screen name="index" />
        {/* Guida fatta: su iOS zoom nativo dalla riga (fase 4, §4.1), altrove push da destra. */}
        <Stack.Screen name="lesson" />
        {/* «Come stai andando»: tutte le voci del pagellino. */}
        <Stack.Screen name="level" options={FORM_SHEET} />
        {/* Guida in arrivo e posto di gruppo: gli stessi fogli della home. */}
        <Stack.Screen name="lesson-detail" options={FORM_SHEET} />
        <Stack.Screen name="group-lesson-detail" options={FORM_SHEET} />
        {/* iOS: secondo zoom dalla copertina (push, tab bar coperta); Android: modale a tutto schermo. */}
        <Stack.Screen name="road-map" options={Platform.OS === 'ios' ? {} : { presentation: 'fullScreenModal', headerShown: false }} />
      </Stack>
    </TabSceneInsets>
  );
}
