import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Cascade, CascadeItem, ListRow, ListSection, PushPage, SkListSection } from '../../components/v2';
import type { LineIconName } from '../../components/v2/LineIcon';
import { useVehiclesEnabled } from '../../hooks/useVehiclesEnabled';
import { useRoadEnabled } from '../../hooks/useRoadEnabled';
import { useSalaQuiz, useVoiceOverview } from '../../hooks/queries/useOwnerStudents';
import { openWebSettings } from '../../owner/webSettings';

type GroupKey = 'autoscuola' | 'guide' | 'staff' | 'servizi' | 'piano';
type Item = { key: string; icon: LineIconName; label: string; route?: string; web?: 'business' | 'documenti' };

/** Gruppi di Impostazioni dell'account del web (`CONFIG_PANE_GROUPS` / `PANE_GROUP_TITLES`), stesso ordine e nomi. */
const GROUPS: { key: GroupKey; icon: LineIconName; label: string }[] = [
  { key: 'autoscuola', icon: 'home', label: 'Autoscuola' },
  { key: 'guide', icon: 'calendar', label: 'Guide e allievi' },
  { key: 'staff', icon: 'people', label: 'Staff e veicoli' },
  { key: 'servizi', icon: 'phone', label: 'Servizi' },
  { key: 'piano', icon: 'card', label: 'Piano' },
];

/** Voci di ogni gruppo, coi flag dell'autoscuola (Road, Veicoli, Segretaria, Teoria per la Sala quiz). */
function useGroupItems() {
  const vehicles = useVehiclesEnabled();
  const road = useRoadEnabled();
  // Precaricate dalla tab Tu: qui al primo disegno ci sono già.
  const voice = useVoiceOverview(true);
  const quiz = useSalaQuiz(true);
  const pending = vehicles.loading || road.loading || voice.isLoading || quiz.isLoading;
  const items: Record<GroupKey, (Item | false)[]> = {
    autoscuola: [
      { key: 'profile', icon: 'person', label: 'Il tuo profilo', route: 'profile' },
      { key: 'business', icon: 'info', label: 'Informazioni aziendali', web: 'business' },
      { key: 'locations', icon: 'pin', label: 'Sede e luoghi', route: 'locations' },
    ],
    guide: [
      { key: 'bookings', icon: 'calendar', label: 'Prenotazioni e allievi', route: 'school-students' },
      { key: 'policy', icon: 'sliders', label: 'Policy tipi guida', route: 'school-lesson-types' },
      { key: 'evaluation', icon: 'clipboard', label: 'Pagellino', route: 'evaluation-sheet' },
      road.enabled && { key: 'road', icon: 'flag', label: 'Reglo Road', route: 'school-road' },
      !!quiz.data?.available && { key: 'salaQuiz', icon: 'monitor', label: 'Sala quiz', route: 'sala-quiz' },
      { key: 'reminders', icon: 'bell', label: 'Promemoria e notifiche', route: 'school-reminders' },
    ],
    staff: [
      { key: 'instructors', icon: 'people', label: 'Istruttori', route: 'instructors' },
      vehicles.enabled && { key: 'vehicles', icon: 'car', label: 'Veicoli', route: 'vehicles' },
      { key: 'appearance', icon: 'palette', label: 'Aspetto', route: 'appearance' },
    ],
    servizi: [!!voice.data?.featureEnabled && { key: 'voice', icon: 'phone', label: 'Segretaria', route: 'voice' }],
    piano: [
      { key: 'subscription', icon: 'card', label: 'Abbonamento', route: 'subscription' },
      { key: 'documents', icon: 'document', label: 'Contratto e fattura', web: 'documenti' },
    ],
  };
  const get = (g: GroupKey) => items[g].filter((x): x is Item => !!x);
  return { get, pending };
}

/**
 * «Impostazioni dell'account» del titolare (Tiziano 23/12/2026, Airbnb «Impostazioni dell'account»): lista PIATTA
 * di voci con le righe standard (icona a linea, nome, chevron, filo fra le righe), senza titoli di sezione; ogni gruppo delle Impostazioni del web è
 * una voce che spinge la sua pagina (`AccountSettingsGroupScreen`). Un gruppo vuoto (Servizi senza Segretaria) non
 * c'è.
 */
export function AccountSettingsScreen() {
  const router = useRouter();
  const { get, pending } = useGroupItems();
  const shown = GROUPS.filter((g) => get(g.key).length);
  return (
    <PushPage title="Impostazioni dell'account" testID="owner-account-settings">
      {/* Ossi solo se i flag (Segretaria, Sala quiz…) non sono ancora in cache. */}
      <Cascade still={!pending} pending={pending}>
        <CascadeItem index={0} bones={<SkListSection first title={false} rows={[1, 1, 1, 1, 1]} />}>
          <ListSection first>
            {shown.map((g) => (
              <ListRow
                key={g.key}
                icon={g.icon}
                label={g.label}
                onPress={() => router.push({ pathname: '/(tabs)/more/settings-group', params: { g: g.key } } as never)}
                testID={`settings-${g.key}`}
              />
            ))}
          </ListSection>
        </CascadeItem>
      </Cascade>
    </PushPage>
  );
}

/** Pagina di un gruppo (secondo livello): le sue voci, stesse righe standard. */
export function AccountSettingsGroupScreen() {
  const router = useRouter();
  const { g } = useLocalSearchParams<{ g?: string }>();
  const group = GROUPS.find((x) => x.key === g) ?? GROUPS[0];
  const { get, pending } = useGroupItems();
  const rows = get(group.key);
  return (
    <PushPage title={group.label} testID={`owner-settings-${group.key}`}>
      <Cascade still={!pending} pending={pending}>
        <CascadeItem index={0} bones={<SkListSection first title={false} rows={rows.map(() => 1 as const)} />}>
          <ListSection first>
            {rows.map((it) => (
              <ListRow
                key={it.key}
                icon={it.icon}
                label={it.label}
                onPress={() => (it.web ? openWebSettings(it.web) : router.push(`/(tabs)/more/${it.route}` as never))}
                testID={`settings-${it.key}`}
              />
            ))}
          </ListSection>
        </CascadeItem>
      </Cascade>
    </PushPage>
  );
}
