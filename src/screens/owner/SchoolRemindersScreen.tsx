import React from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Cascade, CascadeItem, ListRow, PushPage, SkListSection } from '../../components/v2';
import { SettingsGroup } from '../../owner/SettingsGroup';
import { timeSteps, usePickMany, useSaveSchoolSettings, useSchoolSettings } from '../../owner/schoolSettings';
import { INSTRUCTOR_MESSAGES, STUDENT_NOTICES, STUDENT_REMINDERS, messageSummary, type SchoolMessage } from '../../owner/messages';

/**
 * Promemoria e notifiche (titolare) — Impostazioni › Promemoria e notifiche
 * del web (Allievi + Istruttori). Ogni riga apre il foglio del messaggio
 * (`school-message`): acceso/spento, quando, dove arriva; un «Salva».
 * «Posti liberi per domani» è un interruttore con gli orari sotto.
 */
export function SchoolRemindersScreen() {
  const router = useRouter();
  const { settings: s, pending } = useSchoolSettings();
  const save = useSaveSchoolSettings();
  const pickMany = usePickMany();

  const row = (m: SchoolMessage) => ({
    key: m.key,
    node: (
      <ListRow
        label={m.title}
        subtitle={messageSummary(s, m)}
        subtitleLines={2}
        onPress={() => router.push({ pathname: '/(tabs)/more/school-message', params: { key: m.key } } as never)}
        testID={`school-message-${m.key}`}
      />
    ),
  });

  const slotTimes = s?.emptySlotNotificationTimes?.length ? s.emptySlotNotificationTimes : ['18:00'];

  return (
    <PushPage title="Promemoria e notifiche" testID="school-reminders">
      <Cascade still pending={pending}>
        <CascadeItem index={0} bones={<SkListSection first rows={[2, 2, 2, 2]} />}>
          <SettingsGroup title="Promemoria agli allievi" first items={STUDENT_REMINDERS.map(row)} />
        </CascadeItem>
        <CascadeItem index={1} bones={<SkListSection rows={[2, 2, 2, 2, 2]} />}>
          <SettingsGroup title="Avvisi agli allievi" items={STUDENT_NOTICES.map(row)} />
        </CascadeItem>
        <CascadeItem index={2} bones={<SkListSection rows={[2, 2]} />}>
          <SettingsGroup
            title="Solo nell'app"
            items={[
              {
                key: 'slots',
                node: (
                  <ListRow
                    label="Posti liberi per domani"
                    subtitle="La sera prima, se ci sono guide libere."
                    toggle={{ value: !!s?.emptySlotNotificationEnabled, onChange: (v) => void save({ emptySlotNotificationEnabled: v }) }}
                    testID="school-empty-slots"
                  />
                ),
              },
              {
                key: 'slot-times',
                show: !!s?.emptySlotNotificationEnabled,
                node: (
                  <ListRow
                    label="Orari di invio"
                    value={slotTimes.join(' · ')}
                    onPress={() =>
                      pickMany({
                        title: 'Orari di invio',
                        hint: 'Uno o più orari, il giorno prima.',
                        options: timeSteps('08:00', '22:00', 30).map((t) => ({ value: t, label: t })),
                        selected: slotTimes,
                        onPick: (values) => {
                          if (!values.length) {
                            Alert.alert('Scegli almeno un orario');
                            return;
                          }
                          void save({ emptySlotNotificationTimes: [...values].sort() });
                        },
                      })
                    }
                  />
                ),
              },
            ]}
          />
        </CascadeItem>
        <CascadeItem index={3} bones={<SkListSection rows={[2, 2, 2, 2, 2]} />}>
          <SettingsGroup title="Agli istruttori" items={INSTRUCTOR_MESSAGES.map(row)} />
        </CascadeItem>
      </Cascade>
    </PushPage>
  );
}
