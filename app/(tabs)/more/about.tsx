import React from 'react';
import { Linking, StyleSheet } from 'react-native';
import Constants from 'expo-constants';

import { FormSheet, ListRow, ListSection } from '../../../src/components/v2';
import { currentAppVersion } from '../../../src/config/forceUpdate';
import { ab } from '../../../src/theme/v2';

/** Pagina di OpenStreetMap con licenza e attribuzione (ODbL). */
const OSM_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';

/**
 * «Informazioni» della tab «Tu» (piano 002, fase 5; anteprima approvata da
 * Tiziano 13/12/2026): form sheet v2 col titolo centrato, due righe voce +
 * valore a 16/400 (`detail="value"`): la versione dell'app (prima era la
 * scritta grigia in fondo alla tab) e l'attribuzione delle mappe di Road,
 * obbligatoria per OpenStreetMap/OpenFreeMap e tenuta fuori dalla mappa.
 * «Mappe» apre la pagina del copyright di OpenStreetMap.
 */
export default function AboutSheet() {
  const version = currentAppVersion() ?? Constants.expoConfig?.version ?? null;
  return (
    <FormSheet title="Informazioni" testID="more-about-sheet">
      <ListSection flush first detail="value" style={s.rows}>
        {version ? <ListRow key="versione" label="Versione" value={`Reglo ${version}`} testID="more-about-version" /> : null}
        <ListRow
          key="mappe"
          label="Mappe"
          value="© OpenStreetMap contributors · OpenFreeMap"
          onPress={() => {
            void Linking.openURL(OSM_COPYRIGHT_URL);
          }}
          testID="more-about-maps"
        />
      </ListSection>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  // Anteprima: prima voce a 12 dalla testata (la riga ne dà 16).
  rows: { marginTop: -ab(4) },
});
