import { useTabRoleGate } from '../../../src/components/TabRoleGate';
import { Stack } from 'expo-router';
import { useTabStackOptions } from '../../../src/components/tabBarSpace';
import { TabSceneInsets } from '../../../src/components/TabSceneInsets';
import { colors } from '../../../src/theme/colors';
import { sheetScreenListeners } from '../../../src/utils/sheetHaptics';
import { FORM_SHEET, TALL_SHEET } from '../../../src/utils/sheetPresentation';

/** Tab «Guide» dell'allievo: una pagina sola, i dettagli sono fogli. */
// REG-800: su iOS (barra nativa) le pagine a schermo pieno si tengono lo spazio della barra.
const STACK_OPTIONS = { headerShown: false, contentStyle: { backgroundColor: colors.background } };

export default function GuideLayout() {
  const stackOptions = useTabStackOptions('guide', STACK_OPTIONS);
  const gate = useTabRoleGate('guide');
  if (gate) return gate;
  return (
    <TabSceneInsets>
      <Stack screenListeners={sheetScreenListeners} screenOptions={stackOptions}>
        <Stack.Screen name="index" />
        {/* Guida fatta (D1/D2): form sheet alto quanto il contenuto, senza grabber. */}
        <Stack.Screen name="lesson" options={FORM_SHEET} />
        {/* «Come stai andando»: tutte le voci del pagellino. */}
        <Stack.Screen name="level" options={FORM_SHEET} />
        {/* Guida in arrivo e posto di gruppo: gli stessi fogli della home. */}
        <Stack.Screen name="lesson-detail" options={FORM_SHEET} />
        <Stack.Screen name="group-lesson-detail" options={TALL_SHEET} />
        <Stack.Screen name="road-map" options={{ presentation: 'fullScreenModal', headerShown: false }} />
      </Stack>
    </TabSceneInsets>
  );
}
