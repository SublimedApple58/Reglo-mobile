import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter, useSegments } from 'expo-router';

import { Button, FormSheet } from '../../../src/components/v2';
import { Icon3D } from '../../../src/components/clay/Icon3D';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import * as Haptics from '../../../src/utils/haptics';
import { car34Art } from '../../../src/road/markerArt';
import { lessonArtSource } from '../../../src/utils/lessonArt';
import { dismissInvite } from '../../../src/road/roadActions';
import { groupMeta, groupTitle, namesLine } from '../../../src/road/group';
import {
  SHEET_HANDOFF_MS,
  beginRoadGroupEntry,
  roadGroupEntryStore,
  roadInviteOpen,
  roadSheetBase,
} from '../../../src/road/entryFlow';

/**
 * REG-801 — «Entri in modalità Road?» per la guida di gruppo. Solo titolo, card
 * della guida e le due CTA (Tiziano 29/11: nessuna riga esplicativa).
 * v2 (piano 006): titolo centrato, niente card; icona 3D con due righe
 * accanto, i nomi sotto in grigio; «Entra in Road» nera, «Non ora» grigia.
 */
export default function RoadGroupInviteSheet() {
  const router = useRouter();
  const sheetBase = roadSheetBase(useSegments() as string[]);
  const live = useSyncExternalStore(roadGroupEntryStore.subscribe, roadGroupEntryStore.get);
  // Snapshot al mount: il seed può essere riscritto mentre il foglio si chiude.
  const [seed] = useState(() => live);

  useEffect(() => {
    roadInviteOpen.current = true;
    return () => {
      roadInviteOpen.current = false;
    };
  }, []);

  if (!seed) return <View style={s.root} />;
  const { group } = seed;
  const moto = group.kind === 'moto';
  const names = namesLine(group.seats.map((x) => x.name));

  const onEnter = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    router.back();
    setTimeout(() => void beginRoadGroupEntry(router, group, sheetBase), SHEET_HANDOFF_MS);
  };
  const onLater = () => {
    void dismissInvite(group.groupLessonId);
    router.back();
  };

  return (
    <FormSheet
      title="Entri in modalità Road?"
      testID="road-group-invite"
      cta={
        <View style={s.stack}>
          <Button label="Entra in Road" onPress={onEnter} testID="road-group-invite-enter" />
          <Button variant="secondary" label="Non ora" onPress={onLater} testID="road-group-invite-later" />
        </View>
      }
    >
      <View style={s.hero}>
        <Icon3D source={moto ? lessonArtSource('A') : car34Art(group.carColor)} size={ab(56)} width={ab(68)} />
        <View style={s.heroTx}>
          <Text style={s.heroName} numberOfLines={1}>{groupTitle(group.kind)}</Text>
          <Text style={s.heroMeta} numberOfLines={1}>{groupMeta(group)}</Text>
        </View>
      </View>
      {names ? <Text style={s.names} numberOfLines={2}>{names}</Text> : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  root: { backgroundColor: V2.bg },
  hero: { flexDirection: 'row', alignItems: 'center', gap: ab(16), marginTop: ab(4) },
  heroTx: { flex: 1, minWidth: 0 },
  heroName: { ...V2_TYPE.rowTitle },
  heroMeta: { ...V2_TYPE.rowDetail, marginTop: ab(3.5) },
  names: { ...V2_TYPE.meta, marginTop: ab(16) },
  stack: { gap: ab(12) },
});
