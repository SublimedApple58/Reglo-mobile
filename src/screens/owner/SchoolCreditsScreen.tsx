import React from 'react';
import { Cascade, CascadeItem, ListRow, PushPage, SkListSection } from '../../components/v2';
import { SettingsGroup } from '../../owner/SettingsGroup';
import { PAYMENT_CUTOFF_HOURS, usePickOne, useSaveSchoolSettings, useSchoolSettings } from '../../owner/schoolSettings';

const hoursText = (h: number) => (h === 1 ? '1 ora prima' : `${h} ore prima`);

/** Crediti e annullamenti (titolare) — Impostazioni › Prenotazioni e allievi › Crediti del web. */
export function SchoolCreditsScreen() {
  const { settings: s, pending } = useSchoolSettings();
  const save = useSaveSchoolSettings();
  const pickOne = usePickOne();
  const credits = !!s?.lessonCreditFlowEnabled;
  const cutoff = s?.penaltyCutoffHoursPreset ?? 24;

  return (
    <PushPage title="Crediti e annullamenti" testID="school-credits">
      <Cascade still pending={pending}>
        <CascadeItem index={0} bones={<SkListSection first title={false} rows={[2, 2, 2]} />}>
          <SettingsGroup
            first
            items={[
              {
                key: 'credits',
                node: (
                  <ListRow
                    label="Crediti guida"
                    subtitle="Le guide si pagano con i crediti che carichi all'allievo."
                    subtitleLines={2}
                    toggle={{ value: credits, onChange: (v) => void save({ lessonCreditFlowEnabled: v }) }}
                    testID="school-credits-toggle"
                  />
                ),
              },
              {
                key: 'required',
                show: credits,
                node: (
                  <ListRow
                    label="Servono crediti per prenotare"
                    subtitle="Senza crediti l'allievo non prenota. Se lo spegni, la guida resta da pagare."
                    subtitleLines={2}
                    toggle={{ value: s?.lessonCreditsRequired ?? true, onChange: (v) => void save({ lessonCreditsRequired: v }) }}
                  />
                ),
              },
              {
                key: 'unit',
                show: credits,
                node: (
                  <ListRow
                    label={s?.lessonCreditUnit === 'minutes' ? 'I crediti si contano a ore' : 'I crediti si contano a guide'}
                    subtitle={
                      s?.lessonCreditUnit === 'minutes'
                        ? "Ogni guida scala la sua durata: una da 30 minuti scala mezz'ora."
                        : 'Ogni guida scala un credito, qualunque sia la durata.'
                    }
                    subtitleLines={2}
                  />
                ),
              },
              {
                key: 'cutoff',
                node: (
                  <ListRow
                    label="Preavviso per annullare"
                    subtitle="Chi annulla più tardi paga la guida."
                    subtitleLines={2}
                    value={hoursText(cutoff)}
                    onPress={() =>
                      pickOne({
                        title: 'Preavviso per annullare',
                        hint: 'Chi annulla più tardi paga la guida.',
                        options: PAYMENT_CUTOFF_HOURS.map((h) => ({ value: String(h), label: hoursText(h) })),
                        selected: String(cutoff),
                        onPick: (v) => void save({ penaltyCutoffHoursPreset: Number(v) as (typeof PAYMENT_CUTOFF_HOURS)[number] }),
                      })
                    }
                    testID="school-cutoff"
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
