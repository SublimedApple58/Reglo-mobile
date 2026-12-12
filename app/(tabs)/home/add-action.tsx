import React, { useSyncExternalStore } from 'react';
import { Platform, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { useRouter } from 'expo-router';

import { homeAddSheetStore } from '../../../src/stores/homeAddSheetStore';
import { ChoiceRow, FormSheet } from '../../../src/components/v2';
import { VITA_ART } from '../../../src/theme/vitaArt';

const PERSONE = require('../../../assets/icons3d-ai/persone.png') as ImageSourcePropType;

/**
 * Foglio «Nuovo» dell'Agenda (v2, 13/12/2026): form sheet di Airbnb 1:1 —
 * testata alta 60 col titolo centrato 16/600 e la X nel tondo grigio da 40
 * («Modifica profilo»), altezza che segue il contenuto, niente grabber; le
 * voci sono righe di scelta come in «Dove?» (`ChoiceRow`: miniatura 56 con
 * l'oggetto 3D, voce 16 regolare, dettaglio grigio, chevron). Guida col
 * volante: l'auto rossa con la «L» si usa solo per flotta e veicoli. Al tocco
 * chiude e lancia l'azione a foglio chiuso (iOS), mai due fogli in
 * animazione insieme.
 */
export default function AddActionScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(homeAddSheetStore.subscribe, homeAddSheetStore.get);

  const pick = (run: () => void) => {
    router.back();
    if (Platform.OS === 'ios') setTimeout(run, 380);
    else run();
  };

  if (!data) return <View style={s.empty} />;

  const vehicle = data.myVehicle ?? null;
  const rows = [
    {
      key: 'book',
      title: 'Guida',
      sub: vehicle ? `Sulla ${vehicle.name}` : null,
      art: VITA_ART.volante,
      run: data.onBook,
      show: data.canBook,
    },
    { key: 'group', title: 'Guida di gruppo', sub: null, art: PERSONE, run: data.onGroupLesson, show: data.canGroupLesson },
    { key: 'exam', title: 'Esame', sub: null, art: VITA_ART.esame, run: data.onExam, show: true },
    { key: 'theory', title: 'Lezione teorica', sub: null, art: VITA_ART.edificio, run: data.onTheory, show: true },
    { key: 'block', title: 'Blocca un orario', sub: null, art: VITA_ART.orologio, run: data.onBlock, show: true },
    { key: 'sick', title: 'Malattia', sub: null, art: VITA_ART.termometro, run: data.onSick, show: true },
  ].filter((r) => r.show);

  return (
    <FormSheet title="Nuovo" testID="add-action-sheet">
      <View style={s.rows}>
        {rows.map((r) => (
          <ChoiceRow key={r.key} art={r.art} title={r.title} subtitle={r.sub} onPress={() => pick(r.run)} testID={`add-${r.key}`} />
        ))}
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  // Prima riga 8 sotto la testata, l'ultima chiude a 8 dal fondo (passo 72 come Airbnb).
  rows: { paddingTop: 4 },
});
