import { useTabRoleGate } from '../../../src/components/TabRoleGate';
import { Stack } from 'expo-router';
import { useTabStackOptions } from '../../../src/components/tabBarSpace';
import { TabSceneInsets } from '../../../src/components/TabSceneInsets';
import { sheetScreenListeners } from '../../../src/utils/sheetHaptics';
import { FORM_SHEET } from '../../../src/utils/sheetPresentation';

// REG-800: su iOS (barra nativa) le pagine a schermo pieno si tengono lo spazio della barra.
const STACK_OPTIONS = { headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' } };

export default function MoreLayout() {
  const stackOptions = useTabStackOptions('more', STACK_OPTIONS);
  const gate = useTabRoleGate('more');
  if (gate) return gate;
  return (
    <TabSceneInsets>
      {/* REG-639 clay: fondo bianco puro sotto le schermate della tab «Tu». */}
      <Stack screenListeners={sheetScreenListeners} screenOptions={stackOptions}>
        <Stack.Screen name="index" />
        <Stack.Screen name="appearance" />
        <Stack.Screen name="instructor-hours" />
        <Stack.Screen name="locations" />
        <Stack.Screen name="vehicles" />
        <Stack.Screen name="evaluation-sheet" />
        {/* Impostazioni dell'account del titolare (una riga nella tab Tu, come il Profilo di Airbnb). */}
        <Stack.Screen name="account-settings" />
        <Stack.Screen name="settings-group" />
        <Stack.Screen name="sala-quiz" />
        <Stack.Screen name="sala-quiz-pair" options={FORM_SHEET} />
        <Stack.Screen name="profile" />
        <Stack.Screen name="school-students" />
        {/* Piano titolare/001: impostazioni dell'autoscuola (pagine spinte, liste lunghe senza elemento che cresce). */}
        <Stack.Screen name="school-bookings" />
        <Stack.Screen name="school-limits" />
        <Stack.Screen name="school-lessons" />
        <Stack.Screen name="school-credits" />
        <Stack.Screen name="school-holidays" />
        <Stack.Screen name="school-reminders" />
        <Stack.Screen name="school-lesson-types" />
        <Stack.Screen name="school-road" />
        {/* Piano titolare/001 fase 2: istruttori, scheda, ore del team (push) e i fogli di disponibilità e assenze
            (gli stessi di Agenda e Oggi). */}
        <Stack.Screen name="instructors" />
        <Stack.Screen name="instructor" />
        <Stack.Screen name="instructor-add" options={FORM_SHEET} />
        <Stack.Screen name="late-cancellations" />
        <Stack.Screen name="broadcast" options={FORM_SHEET} />
        {/* Fase 7: Utenti e inviti, Abbonamento, Segretaria. */}
        <Stack.Screen name="staff" />
        <Stack.Screen name="staff-invite" options={FORM_SHEET} />
        <Stack.Screen name="subscription" />
        <Stack.Screen name="voice" />
        <Stack.Screen name="team-hours" />
        <Stack.Screen name="availability" />
        <Stack.Screen name="availability-exception" options={FORM_SHEET} />
        <Stack.Screen name="publish-day" options={FORM_SHEET} />
        <Stack.Screen name="sick-leave" options={FORM_SHEET} />
        <Stack.Screen name="select-date-range" options={FORM_SHEET} />
        <Stack.Screen name="school-booking-app" options={FORM_SHEET} />
        <Stack.Screen name="school-booking-start" options={FORM_SHEET} />
        <Stack.Screen name="school-holiday-add" options={FORM_SHEET} />
        <Stack.Screen name="school-message" options={FORM_SHEET} />
        <Stack.Screen name="school-lesson-type" options={FORM_SHEET} />
        <Stack.Screen name="select-date" options={FORM_SHEET} />
        {/* Fogli: IL form sheet (FORM_SHEET + <FormSheet>, design-system §13.2). */}
        <Stack.Screen name="profile-edit" options={FORM_SHEET} />
        <Stack.Screen name="availability-mode" options={FORM_SHEET} />
        <Stack.Screen name="agenda-settings" options={FORM_SHEET} />
        <Stack.Screen name="location-form" options={FORM_SHEET} />
        {/* Era un modal a tutta pagina con footer pinnato: ora form sheet che scorre da sé. */}
        <Stack.Screen name="vehicle-form" options={FORM_SHEET} />
        <Stack.Screen name="evaluation-item" options={FORM_SHEET} />
        <Stack.Screen name="time-picker" options={FORM_SHEET} />
        {/* REG-705c: «Luogo della fascia» da «Disponibilità di X» (INSTRUCTOR_OWNER). */}
        <Stack.Screen name="select-options" options={FORM_SHEET} />
        <Stack.Screen name="select-options-long" options={FORM_SHEET} />
        <Stack.Screen name="color-picker" options={FORM_SHEET} />
        <Stack.Screen name="hours-period" options={FORM_SHEET} />
        {/* REG-773: conferma della modalità manutenzione (titolare). */}
        <Stack.Screen name="maintenance" options={FORM_SHEET} />
        {/* Piano 002 fase 5: versione dell'app e attribuzione delle mappe. */}
        <Stack.Screen name="about" options={FORM_SHEET} />
      </Stack>
    </TabSceneInsets>
  );
}
