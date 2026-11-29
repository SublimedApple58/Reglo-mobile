import React, { useState, useSyncExternalStore } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useRouter, useSegments } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { FormSheet } from '../../../src/components/SheetScaffold';
import { ClayButton, ClayList } from '../../../src/components/clay';
import { GroupRow } from '../../../src/components/road/GroupParts';
import { CLAY } from '../../../src/theme';
import * as Haptics from '../../../src/utils/haptics';
import { YARD_SYMBOL } from '../../../src/road/markerArt';
import { groupTitle } from '../../../src/road/group';
import { formatRange } from '../../../src/road/format';
import { SHEET_HANDOFF_MS, roadGroupEntryStore, roadSheetBase, roadSheetRoute } from '../../../src/road/entryFlow';
import type { RoadSurface } from '../../../src/types/regloApi';

const ROAD_ART = require('../../../assets/web/nav/road-3d.png');

/**
 * REG-801 — «Dove guidate oggi?»: gruppo moto senza tipo. Su strada = mappa e
 * percorso; in piazzale = Birilli, niente mappa. La scelta si salva sulla guida
 * all'avvio (lo fa il server). Nessuna nota sotto (Tiziano 29/11).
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
  const tick = <Ionicons name="checkmark" size={22} color={CLAY.ink} accessibilityLabel="Selezionato" />;

  return (
    <FormSheet
      title="Dove guidate oggi?"
      subtitle={`${groupTitle(group.kind)} · ${formatRange(group.startsAt, group.endsAt)}`}
      testID="road-group-surface"
      cta={<ClayButton title="Continua" onPress={onContinue} testID="road-group-surface-continue" />}
    >
      <ClayList>
        <GroupRow
          leading={<Image source={ROAD_ART} style={s.art} resizeMode="contain" fadeDuration={0} />}
          title="Su strada"
          subtitle="Mappa e percorso, come sempre"
          trailing={surface === 'road' ? tick : null}
          selected={surface === 'road'}
          onPress={() => pick('road')}
          testID="road-group-surface-road"
        />
        <GroupRow
          leading={<Image source={YARD_SYMBOL} style={s.art} resizeMode="contain" fadeDuration={0} />}
          title="In piazzale"
          subtitle="Birilli: niente mappa, esercizi e pagellino"
          trailing={surface === 'yard' ? tick : null}
          selected={surface === 'yard'}
          onPress={() => pick('yard')}
          testID="road-group-surface-yard"
        />
      </ClayList>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  root: { backgroundColor: CLAY.bg },
  art: { width: 40, height: 40 },
});
