import React, { useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button, FormSheet, Segmented, TextLink } from '../../../src/components/v2';
import { V2_TYPE, ab } from '../../../src/theme/v2';
import {
  DEFAULT_PHASE_FILTER,
  studentsFilterStore,
  type StudentsPhaseFilter,
} from '../../../src/stores/studentsFilterStore';

const PHASES: Array<{ value: StudentsPhaseFilter; label: string }> = [
  { value: 'ALL', label: 'Tutte' },
  { value: 'PRATICA', label: 'In guida' },
  { value: 'TEORIA', label: 'Teoria' },
  { value: 'PATENTATO', label: 'Patentati' },
];

/**
 * «Filtri» della tab Allievi (piano 018 fase 5b, variante B «come Esplora», Tiziano 18/12/2026): il foglio
 * «Filtri» di Airbnb. Titolo centrato, X nuda, «Fase» a segmenti col bordo (trascinabili), in fondo
 * «Cancella tutto» (riporta a «In guida») e «Mostra N allievi», che applica e chiude. Chiudere con la X o
 * trascinando lascia il filtro com'era. «In attesa» c'è solo se almeno un allievo è in attesa.
 */
export default function StudentsFiltersSheet() {
  const router = useRouter();
  const seed = useSyncExternalStore(studentsFilterStore.subscribe, studentsFilterStore.getSeed);
  const [draft, setDraft] = useState<StudentsPhaseFilter>(studentsFilterStore.getPhase());

  const counts = seed?.counts;
  const options = counts?.AWAITING || draft === 'AWAITING' ? [...PHASES, { value: 'AWAITING' as const, label: 'In attesa' }] : PHASES;
  const n = counts?.[draft] ?? 0;

  const apply = () => {
    studentsFilterStore.setPhase(draft);
    router.back();
  };

  return (
    <FormSheet
      title="Filtri"
      testID="students-filters-sheet"
      cta={
        <View style={s.foot}>
          <TextLink
            action="Cancella tutto"
            align="left"
            onPress={() => setDraft(DEFAULT_PHASE_FILTER)}
            disabled={draft === DEFAULT_PHASE_FILTER}
            style={s.clear}
            testID="students-filters-clear"
          />
          <Button label={n === 1 ? 'Mostra 1 allievo' : `Mostra ${n} allievi`} onPress={apply} testID="students-filters-apply" />
        </View>
      }
    >
      <Text style={s.section} accessibilityRole="header">
        Fase
      </Text>
      <Segmented look="outline" options={options} value={draft} onChange={setDraft} testID="students-filters-phase" />
    </FormSheet>
  );
}

const s = StyleSheet.create({
  section: { ...V2_TYPE.sectionTitle, marginBottom: ab(16) },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  clear: { alignSelf: 'center' },
});
