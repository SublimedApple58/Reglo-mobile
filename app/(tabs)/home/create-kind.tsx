import React, { useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { createKindSheetStore } from '../../../src/stores/createKindSheetStore';
import { ChoiceRow, FormSheet } from '../../../src/components/v2';
import { CREATE_TITLE, createArt } from '../../../src/components/agenda/createKinds';
import type { AgendaCreateKind } from '../../../src/components/WeeklyAgendaView';
import * as Haptics from '../../../src/utils/haptics';

/**
 * «Cosa vuoi creare?» dalla barra del blocco fantasma (v2, fase Agenda-L,
 * 13/12/2026): come «Nuovo» — titolo centrato accanto alla X, sotto il giorno
 * e l'orario della bozza; righe di scelta di «Dove?» (miniatura 56 con
 * l'oggetto 3D, nome 16), spunta nera sul tipo scelto. Niente righe di
 * spiegazione. Il tocco applica e chiude.
 */
export default function CreateKindScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(createKindSheetStore.subscribe, createKindSheetStore.get);

  if (!data) return <View style={s.empty} />;

  const pick = (kind: AgendaCreateKind) => {
    Haptics.selectionAsync();
    data.onPick(kind);
    router.back();
  };

  return (
    <FormSheet title="Cosa vuoi creare?" subtitle={data.subtitle} testID="create-kind-sheet">
      <View style={s.rows}>
        {data.kinds.map((k) => (
          <ChoiceRow
            key={k}
            art={createArt(k, data.carColor)}
            title={CREATE_TITLE[k]}
            selected={k === data.selected}
            onPress={() => pick(k)}
            testID={`create-kind-${k}`}
          />
        ))}
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  rows: { paddingTop: 4 },
});
