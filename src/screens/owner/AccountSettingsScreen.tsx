import React from 'react';
import { useRouter } from 'expo-router';
import { Cascade, CascadeItem, ListRow, ListSection, PushPage, SkListSection } from '../../components/v2';
import { useVehiclesEnabled } from '../../hooks/useVehiclesEnabled';
import { useRoadEnabled } from '../../hooks/useRoadEnabled';
import { useVoiceOverview } from '../../hooks/queries/useOwnerStudents';
import { openWebSettings } from '../../owner/webSettings';

/**
 * «Impostazioni dell'account» del titolare (Tiziano 23/12/2026: «organizziamole come Airbnb»). Una riga nella tab
 * Tu apre questa pagina; qui le voci delle Impostazioni dell'account del web con gli STESSI gruppi, nomi e ordine
 * (`CONFIG_PANE_GROUPS` e `PANE_GROUP_TITLES` di `reglo/components/pages/Autoscuole/AutoscuoleResourcesPage.tsx`).
 * Righe stile Profilo di Airbnb: icona a linea, testo regolare, chevron, niente sottotitoli; ogni riga spinge la
 * sua pagina. Le voci che l'app non ha (Informazioni aziendali, Contratto e fattura) aprono la voce del web;
 * «Sala quiz» resta solo sul web (l'app non sa se il modulo Teoria è acceso).
 */
export function AccountSettingsScreen() {
  const router = useRouter();
  const go = (route: string) => router.push(`/(tabs)/more/${route}` as never);
  const vehicles = useVehiclesEnabled();
  const road = useRoadEnabled();
  // Precaricata dalla tab Tu: qui al primo disegno c'è già.
  const voice = useVoiceOverview(true);
  const pending = vehicles.loading || road.loading || voice.isLoading;

  const groups: { title: string; rows: (React.ReactElement | null)[] }[] = [
    {
      title: 'Autoscuola',
      rows: [
        <ListRow key="profilo" icon="person" label="Il tuo profilo" onPress={() => go('profile')} testID="settings-profile" />,
        <ListRow key="business" icon="info" label="Informazioni aziendali" onPress={() => openWebSettings('business')} testID="settings-business" />,
        <ListRow key="locations" icon="pin" label="Sede e luoghi" onPress={() => go('locations')} testID="settings-locations" />,
      ],
    },
    {
      title: 'Guide e allievi',
      rows: [
        <ListRow key="bookings" icon="calendar" label="Prenotazioni e allievi" onPress={() => go('school-students')} testID="settings-bookings" />,
        <ListRow key="policy" icon="sliders" label="Policy tipi guida" onPress={() => go('school-lesson-types')} testID="settings-policy" />,
        <ListRow key="evaluation" icon="clipboard" label="Pagellino" onPress={() => go('evaluation-sheet')} testID="settings-evaluation" />,
        road.enabled ? <ListRow key="road" icon="flag" label="Reglo Road" onPress={() => go('school-road')} testID="settings-road" /> : null,
        <ListRow key="reminders" icon="bell" label="Promemoria e notifiche" onPress={() => go('school-reminders')} testID="settings-reminders" />,
      ],
    },
    {
      title: 'Staff e veicoli',
      rows: [
        <ListRow key="instructors" icon="people" label="Istruttori" onPress={() => go('instructors')} testID="settings-instructors" />,
        vehicles.enabled ? <ListRow key="vehicles" icon="car" label="Veicoli" onPress={() => go('vehicles')} testID="settings-vehicles" /> : null,
        <ListRow key="aspetto" icon="palette" label="Aspetto" onPress={() => go('appearance')} testID="settings-appearance" />,
      ],
    },
    {
      title: 'Servizi',
      rows: [
        voice.data?.featureEnabled ? (
          <ListRow key="voice" icon="phone" label="Segretaria" onPress={() => go('voice')} testID="settings-voice" />
        ) : null,
      ],
    },
    {
      title: 'Piano',
      rows: [
        <ListRow key="abbonamento" icon="card" label="Abbonamento" onPress={() => go('subscription')} testID="settings-subscription" />,
        <ListRow key="documenti" icon="document" label="Contratto e fattura" onPress={() => openWebSettings('documenti')} testID="settings-documents" />,
      ],
    },
  ];
  const shown = groups.map((g) => ({ ...g, rows: g.rows.filter(Boolean) })).filter((g) => g.rows.length);

  return (
    <PushPage title="Impostazioni dell'account" testID="owner-account-settings">
      {/* Un solo blocco: ossi solo se i flag (Road, Veicoli, Segretaria) non sono ancora in cache. */}
      <Cascade still={!pending} pending={pending}>
        <CascadeItem
          index={0}
          bones={
            <>
              <SkListSection first title rows={[1, 1, 1]} />
              <SkListSection title rows={[1, 1, 1, 1]} />
            </>
          }
        >
          {shown.map((g, i) => (
            <ListSection key={g.title} title={g.title} first={i === 0}>
              {g.rows}
            </ListSection>
          ))}
        </CascadeItem>
      </Cascade>
    </PushPage>
  );
}
