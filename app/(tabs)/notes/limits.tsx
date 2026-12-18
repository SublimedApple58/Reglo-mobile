import React, { useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { Button, FormSheet, StepperRow, ToggleRow, ValueRow } from '../../../src/components/v2';
import { useCloseSheet } from '../../../src/components/SheetScaffold';
import { clusterSettingsStore } from '../../../src/stores/clusterSettingsStore';
import { V2_TYPE, ab } from '../../../src/theme/v2';
import {
  WEEKLY_LIMIT_HALF_HOURS_MAX,
  WEEKLY_LIMIT_HALF_HOURS_MIN,
  WEEKLY_LIMIT_MINUTES_DEFAULT,
  formatHalfHours,
} from '../../../src/utils/weeklyLimit';

const WEEKLY_MIN = 1;
const WEEKLY_MAX = 14;

/**
 * «Limiti e orari» del gruppo — v2 (12/12/2026): titolo a sinistra senza
 * sottotitolo; tre blocchi (cutoff, limite settimanale, fascia oraria), ognuno
 * un interruttore e, se acceso, le sue righe sotto: orari = riga con la
 * freccia che apre il foglio dell'orario, limite = contatore − n + di Airbnb.
 * REG-782/840: il limite si conta come l'autoscuola (guide o ore a mezz'ore).
 * Bozza locale: «Salva» alla prima modifica, la pagina cambia solo a
 * salvataggio riuscito.
 */
export default function LimitsScreen() {
  const [closing, close] = useCloseSheet();
  const data = useSyncExternalStore(clusterSettingsStore.subscribe, clusterSettingsStore.get);
  const cd = data?.companyDefaults;
  const initial = () => {
    if (!data || !cd) return null;
    return {
      cutoffOn: data.bookingCutoffEnabled ?? cd.bookingCutoffEnabled,
      cutoff: data.bookingCutoffTime ?? cd.bookingCutoffTime,
      limitOn: data.weeklyLimitEnabled ?? cd.weeklyBookingLimitEnabled,
      limit: data.weeklyLimit ?? cd.weeklyBookingLimit,
      halfHours: Math.max(
        WEEKLY_LIMIT_HALF_HOURS_MIN,
        Math.round((data.weeklyLimitMinutes ?? cd.weeklyBookingLimitMinutes ?? WEEKLY_LIMIT_MINUTES_DEFAULT) / 30),
      ),
      rangeOn: data.restrictedTimeEnabled ?? cd.restrictedTimeRangeEnabled,
      start: data.restrictedTimeStart ?? cd.restrictedTimeRangeStart,
      end: data.restrictedTimeEnd ?? cd.restrictedTimeRangeEnd,
    };
  };
  const [base] = useState(initial);
  const [d, setD] = useState(base);
  if (!data || !cd || !d || !base) return <View style={s.empty} />;

  const patch = (p: Partial<typeof d>) => setD((prev) => (prev ? { ...prev, ...p } : prev));
  const unit = cd.weeklyBookingLimitUnit ?? 'lessons';
  const changed = (Object.keys(d) as (keyof typeof d)[]).some((k) => d[k] !== base[k]);

  const save = async () => {
    const ok = await data.onSave({
      bookingCutoffEnabled: d.cutoffOn,
      bookingCutoffTime: d.cutoff,
      weeklyLimitEnabled: d.limitOn,
      weeklyLimit: d.limit,
      weeklyLimitMinutes: d.halfHours * 30,
      restrictedTimeEnabled: d.rangeOn,
      restrictedTimeStart: d.start,
      restrictedTimeEnd: d.end,
    });
    if (ok) close();
  };

  return (
    <FormSheet
      busy={data.saving}
      dirty={changed && !closing}
      testID="limits-sheet"
      cta={
        changed || data.saving ? (
          <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}>
            <Button label="Salva" busy={data.saving} onPress={save} testID="limits-save" />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">Limiti e orari</Text>

      <View style={s.block}>
        <ToggleRow
          title="Cutoff prenotazione"
          subtitle="Dopo quest’ora non si prenota per il giorno dopo."
          value={d.cutoffOn}
          onChange={(v) => patch({ cutoffOn: v })}
          testID="limits-cutoff"
        />
        {d.cutoffOn ? (
          <ValueRow title="Orario limite" value={d.cutoff} onPress={() => data.openTimePicker(d.cutoff, (v) => patch({ cutoff: v }))} testID="limits-cutoff-time" />
        ) : null}
      </View>

      <View style={s.block}>
        <ToggleRow
          title="Limite settimanale"
          subtitle="Quanto può prenotare ogni allievo."
          value={d.limitOn}
          onChange={(v) => patch({ limitOn: v })}
          testID="limits-weekly"
        />
        {d.limitOn && unit === 'minutes' ? (
          <StepperRow
            title="Ore a settimana"
            value={d.halfHours}
            min={WEEKLY_LIMIT_HALF_HOURS_MIN}
            max={WEEKLY_LIMIT_HALF_HOURS_MAX}
            onChange={(v) => patch({ halfHours: v })}
            format={formatHalfHours}
            testID="limits-weekly-hours-stepper"
          />
        ) : null}
        {d.limitOn && unit === 'lessons' ? (
          <StepperRow
            title="Guide a settimana"
            value={d.limit}
            min={WEEKLY_MIN}
            max={WEEKLY_MAX}
            onChange={(v) => patch({ limit: v })}
            testID="limits-weekly-stepper"
          />
        ) : null}
      </View>

      <View style={s.block}>
        <ToggleRow
          title="Fascia oraria ristretta"
          subtitle="Gli allievi prenotano solo in questa fascia."
          value={d.rangeOn}
          onChange={(v) => patch({ rangeOn: v })}
          testID="limits-range"
        />
        {d.rangeOn ? (
          <>
            <ValueRow title="Dalle" value={d.start} onPress={() => data.openTimePicker(d.start, (v) => patch({ start: v }))} testID="limits-range-start" />
            <ValueRow title="Alle" value={d.end} onPress={() => data.openTimePicker(d.end, (v) => patch({ end: v }))} testID="limits-range-end" />
          </>
        ) : null}
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  title: { ...V2_TYPE.title },
  block: { marginTop: ab(12) },
});
