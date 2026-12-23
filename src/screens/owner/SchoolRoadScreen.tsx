import React from 'react';
import { Cascade, CascadeItem, ListRow, PushPage, SkListSection } from '../../components/v2';
import { SettingsGroup } from '../../owner/SettingsGroup';
import { usePickOne, useSaveSchoolSettings, useSchoolSettings } from '../../owner/schoolSettings';

/** Reglo Road (titolare, solo col modulo acceso) — «Il giro» e «Guide partite in anticipo» del web. */
export function SchoolRoadScreen() {
  const { settings: s, pending } = useSchoolSettings();
  const save = useSaveSchoolSettings();
  const pickOne = usePickOne();
  const plan = !!s?.roadPlanEnabled;
  const keep = !!s?.roadEarlyKeepDuration;

  return (
    <PushPage title="Reglo Road" testID="school-road">
      <Cascade still pending={pending}>
        <CascadeItem index={0} bones={<SkListSection first rows={[2, 2]} />}>
          <SettingsGroup
            title="Il giro"
            first
            items={[
              {
                key: 'plan',
                node: (
                  <ListRow
                    label="Proponi il giro della prossima guida"
                    subtitle="Prima di partire l'istruttore vede le tappe consigliate; in guida una linea le collega e torna in sede."
                    subtitleLines={3}
                    toggle={{ value: plan, onChange: (v) => void save({ roadPlanEnabled: v }) }}
                  />
                ),
              },
              {
                key: 'alerts',
                show: plan,
                node: (
                  <ListRow
                    label="Avvisi delle tappe"
                    subtitle="Poco prima di ogni tappa un avviso sullo schermo, senza voce."
                    subtitleLines={2}
                    toggle={{ value: !!s?.roadPlanAlertsEnabled, onChange: (v) => void save({ roadPlanAlertsEnabled: v }) }}
                  />
                ),
              },
            ]}
          />
        </CascadeItem>
        <CascadeItem index={1} bones={<SkListSection rows={[2]} />}>
          <SettingsGroup
            title="Guide partite in anticipo"
            items={[
              {
                key: 'early',
                node: (
                  <ListRow
                    label="Quando finiscono"
                    subtitle={keep ? 'Alla durata prenotata, da quando parte.' : "Orari reali: dalla partenza alla fine della guida."}
                    subtitleLines={2}
                    onPress={() =>
                      pickOne({
                        title: 'Guide partite in anticipo',
                        options: [
                          { value: 'real', label: 'Orari reali', subtitle: "Partita alle 8:45 e terminata alle 9:50: in agenda 8:45–9:50." },
                          { value: 'keep', label: 'Alla durata prenotata', subtitle: 'Una guida da 60 minuti partita alle 8:45 finisce alle 9:45.' },
                        ],
                        selected: keep ? 'keep' : 'real',
                        onPick: (v) => void save({ roadEarlyKeepDuration: v === 'keep' }),
                      })
                    }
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
