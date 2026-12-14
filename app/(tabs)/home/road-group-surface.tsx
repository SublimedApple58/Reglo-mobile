import React, { useState, useSyncExternalStore } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useRouter, useSegments } from 'expo-router';

import { Button, FormSheet, PickRow } from '../../../src/components/v2';
import { V2, ab } from '../../../src/theme/v2';
import * as Haptics from '../../../src/utils/haptics';
import { YARD_SYMBOL } from '../../../src/road/markerArt';
import { SHEET_HANDOFF_MS, roadGroupEntryStore, roadSheetBase, roadSheetRoute } from '../../../src/road/entryFlow';
import type { RoadSurface } from '../../../src/types/regloApi';

const ROAD_ART = require('../../../assets/web/nav/road-3d.png');

/**
 * REG-801 — «Dove guidate oggi?»: gruppo moto senza tipo. Su strada = mappa e
 * percorso; in piazzale = Birilli, niente mappa. La scelta si salva sulla guida
 * all'avvio (lo fa il server). Nessuna nota sotto (Tiziano 29/11).
 * v2 (piano 006): due righe di scelta col cerchio a destra (Airbnb), l'icona
 * 3D a sinistra con due righe accanto. Niente sottotitolo: il contesto è nell'invito.
 */
export default function RoadGroupSurfaceSheet() {
  const router = useRouter();
  const sheetBase = roadSheetBase(useSegments() as string[]);
  const live = useSyncExternalStore(roadGroupEntryStore.subscribe, roadGroupEntryStore.get);
  const [seed] = useState(() => live);
  const [surface, setSurface] = useState<RoadSurface>('road');

  if (!seed) return <View style={s.root} />;
  const { group } = seed;

  const pick = (v: RoadSurface) => {
    if (v === surface) return;
    Haptics.selectionAsync().catch(() => undefined);
    setSurface(v);
  };
  const onContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    roadGroupEntryStore.set({ group, surface });
    router.back();
    setTimeout(() => router.push(roadSheetRoute(sheetBase, 'road-group-roster') as never), SHEET_HANDOFF_MS);
  };

  return (
    <FormSheet
      title="Dove guidate oggi?"
      testID="road-group-surface"
      cta={<Button label="Continua" onPress={onContinue} testID="road-group-surface-continue" />}
    >
      <PickRow
        leading={<Image source={ROAD_ART} style={s.art} resizeMode="contain" fadeDuration={0} />}
        label="Su strada"
        sub="Mappa e percorso, come sempre"
        on={surface === 'road'}
        onPress={() => pick('road')}
        testID="road-group-surface-road"
      />
      <PickRow
        leading={<Image source={YARD_SYMBOL} style={s.art} resizeMode="contain" fadeDuration={0} />}
        label="In piazzale"
        sub="Birilli: niente mappa, esercizi e pagellino"
        on={surface === 'yard'}
        onPress={() => pick('yard')}
        testID="road-group-surface-yard"
      />
    </FormSheet>
  );
}

const s = StyleSheet.create({
  root: { backgroundColor: V2.bg },
  art: { width: ab(48), height: ab(48) },
});
