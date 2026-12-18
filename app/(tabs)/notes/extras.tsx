import React, { useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { Button, FormSheet, ToggleRow } from '../../../src/components/v2';
import { useCloseSheet } from '../../../src/components/SheetScaffold';
import { clusterSettingsStore } from '../../../src/stores/clusterSettingsStore';
import { V2_TYPE, ab } from '../../../src/theme/v2';

/**
 * «Funzionalità extra» del gruppo — v2 (12/12/2026): titolo a sinistra senza
 * sottotitolo, tre righe con l'interruttore. Bozza locale: «Salva» compare
 * alla prima modifica e solo il salvataggio riuscito cambia «Il mio gruppo».
 */
export default function ExtrasScreen() {
  const [closing, close] = useCloseSheet();
  const data = useSyncExternalStore(clusterSettingsStore.subscribe, clusterSettingsStore.get);
  const cd = data?.companyDefaults;
  const [swap, setSwap] = useState(() => data?.swapEnabled ?? cd?.swapEnabled ?? false);
  const [cancel, setCancel] = useState(() => data?.studentCancellationEnabled ?? cd?.studentCancellationEnabled ?? false);
  const [absence, setAbsence] = useState(() => data?.weeklyAbsenceEnabled ?? cd?.weeklyAbsenceEnabled ?? false);
  if (!data || !cd) return <View style={s.empty} />;

  const base = {
    swap: data.swapEnabled ?? cd.swapEnabled,
    cancel: data.studentCancellationEnabled ?? cd.studentCancellationEnabled,
    absence: data.weeklyAbsenceEnabled ?? cd.weeklyAbsenceEnabled,
  };
  const changed = swap !== base.swap || cancel !== base.cancel || absence !== base.absence;
  const save = async () => {
    const ok = await data.onSave({ swapEnabled: swap, studentCancellationEnabled: cancel, weeklyAbsenceEnabled: absence });
    if (ok) close();
  };

  return (
    <FormSheet
      busy={data.saving}
      dirty={changed && !closing}
      testID="extras-sheet"
      cta={
        changed || data.saving ? (
          <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}>
            <Button label="Salva" busy={data.saving} onPress={save} testID="extras-save" />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">Funzionalità extra</Text>
      <View style={s.rows}>
        <ToggleRow title="Scambio guide" subtitle="Gli allievi si propongono scambi di orario." value={swap} onChange={setSwap} testID="extras-swap" />
        <ToggleRow title="Annullamento guide" subtitle="Gli allievi annullano da soli le loro guide." value={cancel} onChange={setCancel} testID="extras-cancel" />
        <ToggleRow title="Assenza settimanale" subtitle="Gli allievi segnalano una settimana in cui non ci sono." value={absence} onChange={setAbsence} testID="extras-absence" />
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  title: { ...V2_TYPE.title },
  rows: { marginTop: ab(12) },
});
