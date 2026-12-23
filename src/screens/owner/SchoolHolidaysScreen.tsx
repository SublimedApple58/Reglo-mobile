import React, { useMemo } from 'react';
import { ActionSheetIOS, Alert, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Cascade, CascadeItem, IconButton, ListRow, PushPage, SkListSection } from '../../components/v2';
import { SettingsGroup, SettingsNote } from '../../owner/SettingsGroup';
import { useHolidays } from '../../hooks/queries/useHolidays';
import { regloApi } from '../../services/regloApi';
import {
  NATIONAL_HOLIDAYS,
  dayLong,
  errorText,
  fromIso,
  holidayDate,
  isoOf,
  useSaveSchoolSettings,
  useSchoolSettings,
} from '../../owner/schoolSettings';

/** Da oggi a un anno: i giorni di chiusura che contano ancora. */
const rangeFromToday = () => {
  const from = new Date();
  const to = new Date();
  to.setFullYear(to.getFullYear() + 1);
  return { from: isoOf(from), to: isoOf(to) };
};

/**
 * Festività e chiusure (titolare) — «Festività» di Impostazioni › Prenotazioni
 * del web, più i giorni di chiusura dell'autoscuola (i «festivi segnati a
 * mano» che prima l'app mostrava solo come puntini in agenda).
 *
 * Aperture: «+» (in alto a destra) → foglio `school-holiday-add`; tocco su una
 * chiusura → foglio d'azione nativo «Riapri questo giorno».
 */
export function SchoolHolidaysScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { settings: s, pending } = useSchoolSettings();
  const save = useSaveSchoolSettings();
  const range = useMemo(rangeFromToday, []);
  const closures = useHolidays(range);
  const enabled = s?.nationalHolidaysEnabled ?? true;
  const disabled = s?.nationalHolidaysDisabled ?? [];
  const year = new Date().getFullYear();

  const reopen = (date: string, label: string) => {
    const run = async () => {
      try {
        await regloApi.deleteHoliday({ date: date.slice(0, 10) });
        await qc.invalidateQueries({ queryKey: ['holidays'] });
      } catch (err) {
        Alert.alert('Non riaperto', errorText(err));
      }
    };
    const title = `${label}`;
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { title, message: 'Gli allievi potranno di nuovo prenotare. Le guide annullate non tornano da sole.', options: ['Riapri questo giorno', 'Annulla'], cancelButtonIndex: 1 },
        (i) => i === 0 && void run(),
      );
    } else {
      Alert.alert(title, 'Gli allievi potranno di nuovo prenotare.', [
        { text: 'Annulla', style: 'cancel' },
        { text: 'Riapri', onPress: () => void run() },
      ]);
    }
  };

  const list = closures.data ?? [];

  return (
    <PushPage
      title="Festività e chiusure"
      right={<IconButton icon="add" onPress={() => router.push('/(tabs)/more/school-holiday-add' as never)} label="Aggiungi chiusura" testID="school-holidays-add" />}
      testID="school-holidays"
    >
      <Cascade still pending={pending || closures.isLoading}>
        <CascadeItem index={0} bones={<SkListSection first rows={[2, 1]} />}>
          <SettingsGroup
            title="Giorni di chiusura"
            first
            items={
              list.length
                ? list.map((h) => {
                    const d = fromIso(h.date);
                    const day = dayLong(d);
                    return {
                      key: h.id,
                      node: (
                        <ListRow
                          label={day.charAt(0).toUpperCase() + day.slice(1)}
                          subtitle={h.label || 'Autoscuola chiusa'}
                          onPress={() => reopen(h.date, h.label || day)}
                        />
                      ),
                    };
                  })
                : [
                    {
                      key: 'empty',
                      node: (
                        <ListRow
                          label="Nessuna chiusura in programma"
                          subtitle="Con «+» chiudi un giorno o un periodo, per esempio le ferie."
                          subtitleLines={2}
                        />
                      ),
                    },
                  ]
            }
          />
        </CascadeItem>

        <CascadeItem index={1} bones={<SkListSection rows={[2, 2, 2, 2]} />}>
          <SettingsGroup
            title="Festività nazionali"
            items={[
              {
                key: 'enabled',
                node: (
                  <ListRow
                    label="Festività non prenotabili"
                    subtitle="Nei giorni accesi gli allievi non prenotano."
                    toggle={{ value: enabled, onChange: (v) => void save({ nationalHolidaysEnabled: v }) }}
                    testID="school-holidays-enabled"
                  />
                ),
              },
              ...NATIONAL_HOLIDAYS.map((h) => {
                const on = !disabled.includes(h.id);
                return {
                  key: h.id,
                  show: enabled,
                  node: (
                    <ListRow
                      label={h.label}
                      subtitle={holidayDate(h, year).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}
                      toggle={{
                        value: on,
                        onChange: (v) =>
                          void save({ nationalHolidaysDisabled: v ? disabled.filter((id) => id !== h.id) : [...disabled, h.id] }),
                      }}
                    />
                  ),
                };
              }),
            ]}
          />
          <SettingsNote>Le date di Pasqua e Pasquetta si calcolano ogni anno.</SettingsNote>
        </CascadeItem>
      </Cascade>
    </PushPage>
  );
}
