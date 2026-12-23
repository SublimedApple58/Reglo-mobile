import React from 'react';
import { Cascade, CascadeItem, ListRow, PushPage, SkListSection } from '../../components/v2';
import { SettingsGroup } from '../../owner/SettingsGroup';
import { useSaveSchoolSettings, useSchoolSettings } from '../../owner/schoolSettings';

/**
 * Guide e app allievi (titolare) — Impostazioni › Prenotazioni e allievi ›
 * Guide + App allievi del web: solo interruttori, salvati al tocco.
 */
export function SchoolLessonsScreen() {
  const { settings: s, pending } = useSchoolSettings();
  const save = useSaveSchoolSettings();
  const cancel = s?.studentCancellationEnabled ?? true;

  return (
    <PushPage title="Guide e app allievi" testID="school-lessons">
      <Cascade still pending={pending}>
        <CascadeItem index={0} bones={<SkListSection first rows={[2, 2, 2, 2]} />}>
          <SettingsGroup
            title="Guide"
            first
            items={[
              {
                key: 'swap',
                node: (
                  <ListRow
                    label="Scambi tra allievi"
                    subtitle="Un allievo può proporre a un altro di prendere il suo posto."
                    subtitleLines={2}
                    toggle={{ value: !!s?.swapEnabled, onChange: (v) => void save({ swapEnabled: v }) }}
                    testID="school-swap"
                  />
                ),
              },
              {
                key: 'cancel',
                node: (
                  <ListRow
                    label="Annullamento dall'app"
                    subtitle={cancel ? 'Gli allievi annullano da soli le loro guide.' : "Spento: per annullare, gli allievi contattano l'autoscuola."}
                    subtitleLines={2}
                    toggle={{ value: cancel, onChange: (v) => void save({ studentCancellationEnabled: v }) }}
                  />
                ),
              },
              {
                key: 'checkin',
                node: (
                  <ListRow
                    label="Presenza automatica"
                    subtitle={
                      s?.autoCheckinEnabled
                        ? 'Le guide si segnano «Presente» da sole all\'orario di inizio.'
                        : "L'istruttore segna «Presente» a fine guida."
                    }
                    subtitleLines={2}
                    toggle={{ value: !!s?.autoCheckinEnabled, onChange: (v) => void save({ autoCheckinEnabled: v }) }}
                  />
                ),
              },
              {
                key: 'groups',
                node: (
                  <ListRow
                    label="Guide di gruppo"
                    subtitle="Le programmi dall'agenda e inviti gli allievi abilitati."
                    subtitleLines={2}
                    toggle={{ value: !!s?.groupLessonsEnabled, onChange: (v) => void save({ groupLessonsEnabled: v }) }}
                  />
                ),
              },
              {
                key: 'groups-discovery',
                show: !!s?.groupLessonsEnabled,
                node: (
                  <ListRow
                    label="Gruppi visibili agli allievi"
                    subtitle={
                      (s?.groupLessonsDiscoveryEnabled ?? true)
                        ? 'Gli allievi abilitati vedono i posti liberi e si iscrivono da soli.'
                        : 'Gli allievi vedono solo i gruppi in cui li inserisci tu.'
                    }
                    subtitleLines={2}
                    toggle={{
                      value: s?.groupLessonsDiscoveryEnabled ?? true,
                      onChange: (v) => void save({ groupLessonsDiscoveryEnabled: v }),
                    }}
                  />
                ),
              },
              {
                key: 'groups-moto',
                show: !!s?.groupLessonsEnabled,
                node: (
                  <ListRow
                    label="Gruppi moto: solo la categoria esatta"
                    subtitle={
                      s?.motoGroupExactCategoryOnly
                        ? "L'allievo si iscrive solo se è libera una moto della sua categoria."
                        : "L'allievo si iscrive anche se resta solo una moto di categoria inferiore."
                    }
                    subtitleLines={2}
                    toggle={{ value: !!s?.motoGroupExactCategoryOnly, onChange: (v) => void save({ motoGroupExactCategoryOnly: v }) }}
                  />
                ),
              },
            ]}
          />
        </CascadeItem>

        <CascadeItem index={1} bones={<SkListSection rows={[2, 2]} />}>
          <SettingsGroup
            title="App allievi"
            items={[
              {
                key: 'notes',
                node: (
                  <ListRow
                    label="Note e percorsi nell'app"
                    subtitle="Dopo ogni guida l'allievo vede le note dell'istruttore e, con Reglo Road, il percorso."
                    subtitleLines={3}
                    toggle={{ value: !!s?.studentNotesEnabled, onChange: (v) => void save({ studentNotesEnabled: v }) }}
                  />
                ),
              },
              {
                key: 'pref',
                node: (
                  <ListRow
                    label="Scelta dell'istruttore"
                    subtitle="L'allievo può scegliere con chi prenotare; se non sceglie vede tutti."
                    subtitleLines={2}
                    toggle={{ value: !!s?.instructorPreferenceEnabled, onChange: (v) => void save({ instructorPreferenceEnabled: v }) }}
                  />
                ),
              },
            ]}
          />
        </CascadeItem>
      </Cascade>
    </PushPage>
  );
}
