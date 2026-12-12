import { LogBox } from 'react-native';
import { Stack } from 'expo-router';
import { FORM_SHEET } from '../../src/utils/sheetPresentation';
import { V2_NATIVE_HEADER } from '../../src/components/v2';

/**
 * Schermate dimostrative del design system v2 (plans/design-system/001).
 * Solo in sviluppo: l'AuthGate le lascia aprire solo con `__DEV__`.
 * Apri: `xcrun simctl openurl booted "com.tiziano.developer.reglo-mobile:///dev/ui-v2"`.
 *
 * Grammatica di movimento: dettaglio = zoom dalla card (rotta trasparente
 * senza animazione di sistema, lo zoom lo fa il dettaglio); azione rapida =
 * form sheet nativo.
 */
// Demo da provare a mano: niente banner di LogBox sopra (gli avvisi restano nel
// terminale di Metro). Questo file esiste solo in sviluppo.
LogBox.ignoreAllLogs();

export default function DevLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="ui-v2"
        options={{ ...V2_NATIVE_HEADER, title: 'Guide' }}
      />
      <Stack.Screen
        name="ui-v2-guida"
        options={{
          presentation: 'transparentModal',
          animation: 'none',
          gestureEnabled: false,
          contentStyle: { backgroundColor: 'transparent' },
        }}
      />
      <Stack.Screen name="ui-v2-sposta" options={FORM_SHEET} />
    </Stack>
  );
}
