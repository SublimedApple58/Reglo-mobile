import React from 'react';
import { useRouter } from 'expo-router';
import { ListRow, ListSection, PushPage } from '../../components/v2';

/**
 * «Prenotazioni e allievi» delle Impostazioni dell'account (titolare). Sul web è una pagina sola e lunga; nell'app
 * le sue parti sono pagine spinte (le stesse di prima): prenotazioni, limiti, guide e app allievi, crediti e
 * annullamenti, festività e chiusure. Nessun dato da caricare qui: niente skeleton.
 */
export function SchoolStudentsSettingsScreen() {
  const router = useRouter();
  const go = (route: string) => router.push(`/(tabs)/more/${route}` as never);
  return (
    <PushPage title="Prenotazioni e allievi" testID="owner-school-students">
      <ListSection menu first>
        <ListRow icon="calendar" label="Prenotazioni" onPress={() => go('school-bookings')} testID="more-school-bookings" />
        <ListRow icon="sliders" label="Limiti" onPress={() => go('school-limits')} testID="more-school-limits" />
        <ListRow icon="license" label="Guide e app allievi" onPress={() => go('school-lessons')} testID="more-school-lessons" />
        <ListRow icon="wallet" label="Crediti e annullamenti" onPress={() => go('school-credits')} testID="more-school-credits" />
        <ListRow icon="home" label="Festività e chiusure" onPress={() => go('school-holidays')} testID="more-school-holidays" />
      </ListSection>
    </PushPage>
  );
}
