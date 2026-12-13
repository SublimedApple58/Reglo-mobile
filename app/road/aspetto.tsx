import React from 'react';
import { Ionicons } from '@expo/vector-icons';

import { View } from 'react-native';
import { FormSheet, ListRow, ListSection } from '../../src/components/v2';
import { roadNightMode, useRoadNightMode, type RoadNightMode } from '../../src/road/nightMode';
import { useSheetNight, SHEET_NIGHT } from '../../src/theme/night';
import { V2 } from '../../src/theme/v2';
import * as Haptics from '../../src/utils/haptics';

const OPTIONS: Array<{ value: RoadNightMode; title: string; subtitle: string }> = [
  { value: 'auto', title: 'Automatico', subtitle: 'Scuro dal tramonto all’alba' },
  { value: 'day', title: 'Giorno', subtitle: 'Sempre chiaro' },
  { value: 'night', title: 'Notte', subtitle: 'Sempre scuro' },
];

/**
 * Ricca 7 — «Aspetto» di Road: Automatico / Giorno / Notte. La scelta vale
 * subito (mappa, pannello e fogli) e resta salvata sul telefono. Il foglio
 * resta aperto: si vede il cambio e si chiude con la X.
 */
export default function RoadAspettoSheet() {
  const mode = useRoadNightMode();
  const night = useSheetNight();
  // v2 (13/12/2026): titolo centrato accanto alla X, righe v2 con la spunta
  // a destra sulla scelta; scuro sopra Road di notte.
  const check = <Ionicons name="checkmark" size={22} color={night ? SHEET_NIGHT.ink : V2.ink} accessibilityLabel="Selezionato" />;
  return (
    <FormSheet title="Aspetto" testID="road-aspetto-sheet">
      <ListSection flush first detail>
        {OPTIONS.map((o) => (
          <ListRow
            key={o.value}
            label={o.title}
            subtitle={o.subtitle}
            trailing={mode === o.value ? check : <View style={{ width: 22 }} />}
            onPress={() => {
              if (o.value === mode) return;
              Haptics.selectionAsync().catch(() => undefined);
              roadNightMode.set(o.value);
            }}
            testID={`road-aspetto-${o.value}`}
          />
        ))}
      </ListSection>
    </FormSheet>
  );
}
