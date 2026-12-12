import React, { useSyncExternalStore } from 'react';
import { Image, Platform, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { useRouter } from 'expo-router';

import { homeAddSheetStore } from '../../../src/stores/homeAddSheetStore';
import { FormSheet } from '../../../src/components/SheetScaffold';
import { ClayListRow } from '../../../src/components/clay';
import { VITA_ART } from '../../../src/theme/vitaArt';

const PERSONE = require('../../../assets/icons3d-ai/persone.png') as ImageSourcePropType;

/**
 * Foglio «Nuovo» dell'Agenda: una riga per voce, ciascuna col suo oggetto 3D
 * libero sul bianco (niente riquadri). Dal 13/12/2026 anche «Guida» è una riga
 * col volante: l'auto rossa con la «L» si usa solo per flotta e veicoli
 * (regola di Tiziano), quindi niente più card con la cartina. Al tocco chiude e lancia l'azione a foglio chiuso (iOS), mai due
 * fogli in animazione insieme.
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
      sub: vehicle ? `Con un allievo, sulla ${vehicle.name}` : 'Con un allievo, a un orario',
      art: VITA_ART.volante,
      run: data.onBook,
      show: data.canBook,
    },
    { key: 'group', title: 'Guida di gruppo', sub: 'Più allievi insieme', art: PERSONE, run: data.onGroupLesson, show: data.canGroupLesson },
    { key: 'exam', title: 'Esame', sub: 'Una sessione con i tuoi allievi', art: VITA_ART.esame, run: data.onExam, show: true },
    { key: 'theory', title: 'Lezione teorica', sub: 'In sede, occupa l’orario', art: VITA_ART.edificio, run: data.onTheory, show: true },
    { key: 'block', title: 'Blocca un orario', sub: 'Nessuno può prenotarlo', art: VITA_ART.orologio, run: data.onBlock, show: true },
    { key: 'sick', title: 'Malattia', sub: 'Uno o più giorni di assenza', art: VITA_ART.termometro, run: data.onSick, show: true },
  ].filter((r) => r.show);

  return (
    <FormSheet title="Nuovo" testID="add-action-sheet">
      <View style={s.rows}>
        {rows.map((r, i) => (
          <ClayListRow
            key={r.key}
            leading={<Image source={r.art} style={s.art} resizeMode="contain" />}
            title={r.title}
            subtitle={r.sub}
            divider={i > 0}
            onPress={() => pick(r.run)}
            testID={`add-${r.key}`}
          />
        ))}
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  rows: { marginHorizontal: -18 },
  art: { width: 50, height: 50 },
});
