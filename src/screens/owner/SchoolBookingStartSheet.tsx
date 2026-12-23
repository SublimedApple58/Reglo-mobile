import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { Button, FormSheet, GrowIn, ListRow, PickRow } from '../../components/v2';
import { useCloseSheet } from '../../components/SheetScaffold';
import { dayPickerStore } from '../../stores/dayPickerStore';
import { fromIso, useSaveSchoolSettings, useSchoolSettings } from '../../owner/schoolSettings';
import { V2_TYPE, ab } from '../../theme/v2';

/** «Prenotazioni aperte dal» (titolare): sempre, o da una data scelta nel calendario. */
export function SchoolBookingStartSheet() {
  const router = useRouter();
  const { settings } = useSchoolSettings();
  const save = useSaveSchoolSettings();
  const initial = settings?.bookingMinStartDate ?? '';
  const [kind, setKind] = useState<'always' | 'date'>(initial ? 'date' : 'always');
  const [date, setDate] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [closing, close] = useCloseSheet();

  const next = kind === 'always' ? '' : date;
  const changed = next !== initial;
  const invalid = kind === 'date' && !date;

  const openCalendar = () => {
    dayPickerStore.set({
      selectedDate: date || null,
      markedDates: new Set(),
      monthsBack: 0,
      monthsCount: 12,
      allowPast: false,
      title: 'Data di apertura',
      onSelect: setDate,
    });
    router.push('/(tabs)/more/select-date' as never);
  };

  const onSave = async () => {
    setBusy(true);
    const ok = await save({ bookingMinStartDate: next || null });
    setBusy(false);
    if (ok) close();
  };

  return (
    <FormSheet
      busy={busy}
      dirty={changed && !closing}
      cta={
        changed || busy ? (
          <Animated.View entering={FadeIn.duration(200).reduceMotion(ReduceMotion.Never)}>
            <Button label="Salva" onPress={() => void onSave()} busy={busy} disabled={invalid} />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">Prenotazioni aperte dal</Text>
      <Text style={s.lead}>Prima di questa data il calendario resta chiuso.</Text>
      <View style={s.list}>
        <PickRow label="Sempre aperte" sub="Gli allievi prenotano da subito." on={kind === 'always'} onPress={() => setKind('always')} />
        <PickRow label="Da una data" sub="Il calendario apre il giorno che scegli." on={kind === 'date'} onPress={() => setKind('date')} />
      </View>
      <GrowIn show={kind === 'date'}>
        <ListRow
          label="Data di apertura"
          value={date ? fromIso(date).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Scegli'}
          valueEmpty={!date}
          onPress={openCalendar}
        />
      </GrowIn>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.meta, marginTop: ab(6) },
  list: { marginTop: ab(12), marginBottom: ab(8) },
});
