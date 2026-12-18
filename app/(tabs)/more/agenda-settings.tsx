import React, { useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { Button, FormSheet, Segmented } from '../../../src/components/v2';
import { useCloseSheet } from '../../../src/components/SheetScaffold';
import { instructorSettingsStore } from '../../../src/stores/instructorSettingsStore';
import { V2_TYPE, ab } from '../../../src/theme/v2';

const weekPresets = [2, 4, 6, 8, 12] as const;
const reminderOptions = [120, 60, 30, 20, 15] as const;
const toReminderLabel = (m: number) => (m === 120 ? '2h' : `${m}m`);

/**
 * Opzioni del segmentato: i valori pronti più, se diverso, quello salvato
 * (es. 3 settimane impostate dal web), così il cursore non mente mai.
 */
const withCurrent = (presets: readonly number[], current: string) => {
  const n = Number(current);
  const values = Number.isFinite(n) && n > 0 && !presets.includes(n) ? [...presets, n] : [...presets];
  return values.sort((a, b) => a - b);
};

/**
 * Agenda (titolare) — v2 (12/12/2026): titolo a sinistra, tre scelte col
 * selettore v2 sotto il loro titolo di sezione, «Salva» alla prima modifica.
 */
export default function AgendaSettingsScreen() {
  const data = useSyncExternalStore(instructorSettingsStore.subscribe, instructorSettingsStore.get);
  // Bozza del foglio: la pagina Tu cambia solo a «Salva» riuscito, uscire
  // senza salvare non lascia niente (prima la riga mostrava il valore scelto).
  const [availabilityWeeks, setAvailabilityWeeks] = useState(() => data?.availabilityWeeks ?? '');
  const [studentReminderMinutes, setStudentReminderMinutes] = useState(() => data?.studentReminderMinutes ?? '');
  const [instructorReminderMinutes, setInstructorReminderMinutes] = useState(() => data?.instructorReminderMinutes ?? '');
  const [closing, close] = useCloseSheet();
  if (!data) return <View style={s.empty} />;

  const { savingSettings, onSaveOwnerSettings } = data;
  const draft = { availabilityWeeks, studentReminderMinutes, instructorReminderMinutes };
  const changed =
    availabilityWeeks !== data.availabilityWeeks ||
    studentReminderMinutes !== data.studentReminderMinutes ||
    instructorReminderMinutes !== data.instructorReminderMinutes;

  return (
    <FormSheet
      testID="agenda-settings-sheet"
      dirty={changed && !savingSettings && !closing}
      cta={
        changed || savingSettings ? (
          <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}>
            <Button
              label="Salva"
              onPress={() => { onSaveOwnerSettings(draft); close(); }}
              busy={savingSettings}
              testID="agenda-settings-save"
            />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">Agenda</Text>
      <Text style={[s.label, s.first]}>Settimane prenotabili</Text>
      <Segmented
        options={withCurrent(weekPresets, availabilityWeeks).map((w) => ({ value: String(w), label: String(w) }))}
        value={availabilityWeeks}
        onChange={setAvailabilityWeeks}
        testID="agenda-settings-weeks"
      />

      <Text style={[s.label, s.gap]}>Promemoria allievo</Text>
      <Segmented
        options={withCurrent(reminderOptions, studentReminderMinutes)
          .sort((a, b) => b - a)
          .map((m) => ({ value: String(m), label: toReminderLabel(m) }))}
        value={studentReminderMinutes}
        onChange={setStudentReminderMinutes}
        testID="agenda-settings-student-reminder"
      />

      <Text style={[s.label, s.gap]}>Promemoria istruttore</Text>
      <Segmented
        options={withCurrent(reminderOptions, instructorReminderMinutes)
          .sort((a, b) => b - a)
          .map((m) => ({ value: String(m), label: toReminderLabel(m) }))}
        value={instructorReminderMinutes}
        onChange={setInstructorReminderMinutes}
        testID="agenda-settings-instructor-reminder"
      />
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  title: { ...V2_TYPE.title },
  label: { ...V2_TYPE.sectionTitle, marginBottom: ab(12) },
  first: { marginTop: ab(24) },
  gap: { marginTop: ab(28) },
});
