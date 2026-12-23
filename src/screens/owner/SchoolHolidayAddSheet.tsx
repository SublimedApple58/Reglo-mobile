import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Button, FormSheet, ListRow, TextField } from '../../components/v2';
import { SheetToggle } from '../../owner/SettingsGroup';
import { useCloseSheet } from '../../components/SheetScaffold';
import { dayPickerStore } from '../../stores/dayPickerStore';
import { regloApi } from '../../services/regloApi';
import { errorText, fromIso } from '../../owner/schoolSettings';
import { V2_TYPE, ab } from '../../theme/v2';

const short = (iso: string) => fromIso(iso).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });

/**
 * «Chiudi l'autoscuola» (titolare): un giorno o un periodo (ferie) in cui gli
 * allievi non prenotano. Come «Segna festivo» del web: facoltativo un nome e
 * l'annullamento delle guide già fissate in quei giorni (spento di default:
 * annullare è una scelta esplicita).
 */
export function SchoolHolidayAddSheet() {
  const router = useRouter();
  const qc = useQueryClient();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [label, setLabel] = useState('');
  const [cancel, setCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [closing, close] = useCloseSheet();

  const pick = (which: 'from' | 'to') => {
    dayPickerStore.set({
      selectedDate: (which === 'from' ? from : to || from) || null,
      markedDates: new Set(),
      monthsBack: 0,
      monthsCount: 14,
      allowPast: false,
      title: which === 'from' ? 'Dal giorno' : 'Fino al giorno',
      onSelect: (d) => {
        if (which === 'from') {
          setFrom(d);
          if (to && to < d) setTo('');
        } else setTo(d < from ? from : d);
      },
    });
    router.push('/(tabs)/more/select-date' as never);
  };

  const onSave = async () => {
    if (!from) return;
    setBusy(true);
    try {
      const name = label.trim() || undefined;
      const res = to && to !== from
        ? await regloApi.createHoliday({ from, to, label: name, cancelAppointments: cancel })
        : await regloApi.createHoliday({ date: from, label: name, cancelAppointments: cancel });
      await qc.invalidateQueries({ queryKey: ['holidays'] });
      const n = (res as { cancelledCount?: number } | null)?.cancelledCount ?? 0;
      setBusy(false);
      if (cancel && n > 0) Alert.alert('Chiusura salvata', n === 1 ? '1 guida annullata.' : `${n} guide annullate.`);
      close();
    } catch (err) {
      setBusy(false);
      Alert.alert('Non salvato', errorText(err));
    }
  };

  const dirty = !!from || !!label.trim();

  return (
    <FormSheet
      title="Chiudi l'autoscuola"
      busy={busy}
      dirty={dirty && !closing}
      // Come gli altri fogli di stanotte: la CTA arriva solo quando si può usare (niente bottone spento).
      cta={
        from || busy ? (
          <Animated.View entering={FadeIn.duration(200).reduceMotion(ReduceMotion.Never)}>
            <Button label="Chiudi questi giorni" onPress={() => void onSave()} busy={busy} testID="school-holiday-save" />
          </Animated.View>
        ) : undefined
      }
    >
      <View style={s.rows}>
        <ListRow label="Dal" value={from ? short(from) : 'Scegli'} valueEmpty={!from} onPress={() => pick('from')} />
        <ListRow label="Al" value={to ? short(to) : from ? 'Solo quel giorno' : 'Scegli'} valueEmpty={!to} onPress={() => (from ? pick('to') : pick('from'))} />
      </View>
      <View style={s.field}>
        <TextField label="Nome (facoltativo)" value={label} onChangeText={setLabel} placeholder="Ferie, Patrono…" maxLength={60} />
      </View>
      <SheetToggle
        title="Annulla le guide già fissate"
        subtitle={cancel ? 'Le guide di quei giorni si annullano e gli allievi ricevono l\'avviso.' : 'Le guide già fissate restano: le sposti tu.'}
        value={cancel}
        onChange={setCancel}
      />
    </FormSheet>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.meta, marginTop: ab(6) },
  rows: { marginTop: ab(8) },
  field: { marginTop: ab(8), marginBottom: ab(8) },
});
