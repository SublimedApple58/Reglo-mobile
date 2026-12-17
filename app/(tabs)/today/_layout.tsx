import { useTabRoleGate } from '../../../src/components/TabRoleGate';
import { Stack } from 'expo-router';
import { useTabStackOptions } from '../../../src/components/tabBarSpace';
import { TabSceneInsets } from '../../../src/components/TabSceneInsets';
import { sheetScreenListeners } from '../../../src/utils/sheetHaptics';
import { FORM_SHEET } from '../../../src/utils/sheetPresentation';

/**
 * Ex tab «Oggi» del titolare (REG-794). Dal piano 018 (17/12/2026) non è più
 * nella barra di nessuno: la radice rimanda all'Agenda; lo stack resta per i
 * fogli (Road, disponibilità) che qualche percorso apre ancora da qui.
 */
export const unstable_settings = { initialRouteName: 'index' };

// REG-800: su iOS (barra nativa) le pagine a schermo pieno si tengono lo spazio della barra.
const STACK_OPTIONS = { headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' } };

export default function TodayLayout() {
  const stackOptions = useTabStackOptions('today', STACK_OPTIONS);
  const gate = useTabRoleGate('today');
  if (gate) return gate;
  return (
    <TabSceneInsets>
      <Stack screenListeners={sheetScreenListeners} screenOptions={stackOptions}>
        <Stack.Screen name="index" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="availability" />
        <Stack.Screen name="availability-exception" options={FORM_SHEET} />
        <Stack.Screen name="publish-day" options={FORM_SHEET} />
        <Stack.Screen name="sick-leave" options={FORM_SHEET} />
        <Stack.Screen name="select-date" options={FORM_SHEET} />
        <Stack.Screen name="select-date-range" options={FORM_SHEET} />
        <Stack.Screen name="time-picker" options={FORM_SHEET} />
        <Stack.Screen name="select-options" options={FORM_SHEET} />
        <Stack.Screen name="select-options-long" options={FORM_SHEET} />
        <Stack.Screen name="out-of-availability" options={FORM_SHEET} />
        <Stack.Screen name="road-invite" options={FORM_SHEET} />
        <Stack.Screen name="road-privacy" options={FORM_SHEET} />
        <Stack.Screen name="road-group-invite" options={FORM_SHEET} />
        <Stack.Screen name="road-group-surface" options={FORM_SHEET} />
        <Stack.Screen name="road-group-roster" options={FORM_SHEET} />
        <Stack.Screen name="giro" options={FORM_SHEET} />
      </Stack>
    </TabSceneInsets>
  );
}
