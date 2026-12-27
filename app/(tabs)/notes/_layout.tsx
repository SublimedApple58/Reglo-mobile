import { useTabRoleGate } from '../../../src/components/TabRoleGate';
import { Stack } from 'expo-router';
import { useTabStackOptions } from '../../../src/components/tabBarSpace';
import { TabSceneInsets } from '../../../src/components/TabSceneInsets';
import { sheetScreenListeners } from '../../../src/utils/sheetHaptics';
import { TALL_SHEET, PAGE_SHEET, SCROLL_SHEET, FORM_SHEET } from '../../../src/utils/sheetPresentation';

// REG-800: su iOS (barra nativa) le pagine a schermo pieno si tengono lo spazio della barra.
// Fondo della tab bianco come le pagine v2: lo spazio della barra (paddingBottom) non fa una fascia.
const STACK_OPTIONS = { headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' } };


/**
 * Un link diretto a un foglio dello stack (es. `notes/<id>`, una notifica)
 * deve aprirlo SOPRA la lista: senza la radice sotto, il form sheet diventa la
 * prima schermata e si apre a tutto schermo, con la X sotto la status bar
 * (Tiziano 12/12/2026).
 */
export const unstable_settings = { initialRouteName: 'index' };
export default function NotesLayout() {
  const stackOptions = useTabStackOptions('notes', STACK_OPTIONS);
  const gate = useTabRoleGate('notes');
  if (gate) return gate;
  return (
    <TabSceneInsets>
      <Stack screenListeners={sheetScreenListeners} screenOptions={stackOptions}>
        <Stack.Screen name="index" />
        {/* REG-639: dettaglio allievo = form sheet alto quanto il contenuto (Tiziano 28/10). */}
        <Stack.Screen name="[studentId]" options={FORM_SHEET} />
        <Stack.Screen name="cluster-settings" />
        {/* Titolare: menu «…» della lista (cancellazioni tardive e comunicato, fuori dalle Impostazioni dell'account). */}
        <Stack.Screen name="late-cancellations" />
        <Stack.Screen name="broadcast" options={FORM_SHEET} />
        <Stack.Screen name="time-picker" options={FORM_SHEET} />
        <Stack.Screen name="select-options" options={FORM_SHEET} />
        <Stack.Screen name="student-locations" options={FORM_SHEET} />
        {/* Impostazioni allievo: lista corta e statica → hug del contenuto. */}
        <Stack.Screen name="student-settings" options={FORM_SHEET} />
        <Stack.Screen name="student-credits" options={FORM_SHEET} />
        <Stack.Screen name="student-phone" options={FORM_SHEET} />
        <Stack.Screen name="student-add" options={FORM_SHEET} />
        {/* Pagamenti guide (REG-450): form sheet alto quanto il contenuto, scorre da sé (REG-639). */}
        {/* REG-802: disponibilità dell'allievo, sola lettura per lo staff. */}
        <Stack.Screen name="student-availability" options={FORM_SHEET} />
        <Stack.Screen name="lesson-history" options={FORM_SHEET} />
        {/* Piano allievi/005: «Tappe di …» e, sopra, il foglio dell'esame. */}
        <Stack.Screen name="percorso" options={FORM_SHEET} />
        <Stack.Screen name="exam-detail" options={FORM_SHEET} />
        <Stack.Screen name="theory-lessons" options={FORM_SHEET} />
        <Stack.Screen name="student-pagellino" options={FORM_SHEET} />
        {/* REG-637: storico corto e già pronto dal seed → hug nativo, niente scroll. */}
        <Stack.Screen name="select-options-long" options={FORM_SHEET} />
        <Stack.Screen name="group-students" options={FORM_SHEET} />
        {/* Pagellino (REG-443): con più voci il foglio supera l'altezza dello
            schermo. Un formSheet a detent (TALL_SHEET/SCROLL_SHEET) NON basta: il
            pan nativo della sheet ruba il gesto allo scroll e il "Salva" resta
            irraggiungibile — stesso muro di REG-426 (booking-rules). Qui resta
            PAGE_SHEET (storico); la variante Road del pagellino segue già la
            regola §13.2.1: form sheet la cui radice è lo scroll. */}
        <Stack.Screen name="manage-lesson-details" options={FORM_SHEET} />
        <Stack.Screen name="lesson-pagellino" options={FORM_SHEET} />
        <Stack.Screen name="lesson-payment-history" options={FORM_SHEET} />
        <Stack.Screen name="lesson-types" options={FORM_SHEET} />
        <Stack.Screen name="lesson-note" options={FORM_SHEET} />
        <Stack.Screen name="lesson-actions" options={FORM_SHEET} />
        <Stack.Screen name="reschedule-lesson" options={FORM_SHEET} />
        <Stack.Screen name="cancel-fault" options={FORM_SHEET} />
        {/* REG-426: il pannello «per percorso» allunga il form: form sheet la cui radice è lo scroll (REG-639, §13.2.1). */}
        <Stack.Screen name="booking-rules" options={FORM_SHEET} />
        {/* Prenotazione «solo eccezioni»: i casi in cui gli allievi prenotano da soli. */}
        <Stack.Screen name="booking-exceptions" options={FORM_SHEET} />
        {/* REG-638: percorso Road di una guida dallo storico allievo. */}
        <Stack.Screen name="road-percorso" options={FORM_SHEET} />
        <Stack.Screen name="road-segnalazioni" options={FORM_SHEET} />
        {/* REG-832: a guida finita le segnalazioni si correggono e si aggiungono dal «Percorso». */}
        <Stack.Screen name="road-segnalazione" options={FORM_SHEET} />
        <Stack.Screen name="road-tipo" options={FORM_SHEET} />
        <Stack.Screen name="road-sposta" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="road-aggiungi" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="road-aggiungi-tipo" options={FORM_SHEET} />
        {/* REG-663: «Road di <allievo>» dal dettaglio allievo. */}
        <Stack.Screen name="road-allievo" options={FORM_SHEET} />
        <Stack.Screen name="road-map" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        <Stack.Screen name="limits" options={FORM_SHEET} />
        <Stack.Screen name="extras" options={FORM_SHEET} />
      </Stack>
    </TabSceneInsets>
  );
}
