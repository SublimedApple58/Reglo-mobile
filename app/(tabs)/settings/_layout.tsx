import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { useTabStackOptions } from '../../../src/components/tabBarSpace';
import { TabSceneInsets } from '../../../src/components/TabSceneInsets';
import { sheetScreenListeners } from '../../../src/utils/sheetHaptics';
import { FORM_SHEET, SCROLL_SHEET } from '../../../src/utils/sheetPresentation';

// REG-800: su iOS (barra nativa) le pagine a schermo pieno si tengono lo spazio della barra.
// Fondo della tab bianco come le pagine v2: lo spazio della barra (paddingBottom) non fa una fascia.
const STACK_OPTIONS = { headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' } };

/** Visore dei documenti: iOS push con lo zoom nativo dalla miniatura (piano 004), Android dissolvenza. */
const DOC_VIEWER = Platform.OS === 'ios'
  ? { headerShown: false, gestureEnabled: false, contentStyle: { backgroundColor: '#000000' } }
  : { presentation: 'transparentModal' as const, animation: 'fade' as const, animationDuration: 200, headerShown: false };

export default function SettingsLayout() {
  const stackOptions = useTabStackOptions('settings', STACK_OPTIONS);
  return (
    <TabSceneInsets>
      <Stack screenListeners={sheetScreenListeners} screenOptions={stackOptions}>
        <Stack.Screen name="index" />
        {/* REG-966: il form sheet unico, come more/profile-edit. */}
        <Stack.Screen name="profile-edit" options={FORM_SHEET} />
        <Stack.Screen name="about" options={FORM_SHEET} />
        {/* REG-966: «I tuoi dati» e «Documenti» del Profilo allievo, pagine piene col titolo grande. */}
        <Stack.Screen name="profilo-dati" />
        <Stack.Screen name="profilo-documenti" />
        {/* REG-1004: lezioni di teoria seguite, pagina spinta come «I tuoi dati». */}
        <Stack.Screen name="lezioni-teoria" />
        <Stack.Screen name="fascicolo-contratto-testo" options={FORM_SHEET} />
        {/* Firma: fullscreen vero (UI ruotata in landscape), niente sheet/card */}
        {/* REG-966: visore a tutto schermo dei documenti del profilo (fondo nero, in dissolvenza). */}
        <Stack.Screen name="documento-visore" options={DOC_VIEWER} />
        <Stack.Screen name="signature" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        {/* REG-451: associazione all'istruttore (QR / codice a mano), a tutto schermo come il prototipo */}
        <Stack.Screen name="associa-istruttore" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        {/* REG-802: pagina piena col titolo grande (era un foglio alto). */}
        <Stack.Screen name="availability" />
        <Stack.Screen name="student-day" options={FORM_SHEET} />
        <Stack.Screen name="le-tue-guide" options={SCROLL_SHEET} />
        <Stack.Screen name="time-picker" options={FORM_SHEET} />
        {/* Piano allievi/005: «Il tuo percorso» dal Profilo e, sopra, esame e prima guida. */}
        <Stack.Screen name="percorso" options={FORM_SHEET} />
        <Stack.Screen name="exam-detail" options={FORM_SHEET} />
        <Stack.Screen name="lesson-detail" options={FORM_SHEET} />
      </Stack>
    </TabSceneInsets>
  );
}
