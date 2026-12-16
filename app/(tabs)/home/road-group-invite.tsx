import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter, useSegments } from 'expo-router';

import { Button, FormSheet, SheetHero } from '../../../src/components/v2';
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
      testID="road-group-invite"
      cta={
        <View style={s.stack}>
          <Button label="Entra in Road" onPress={onEnter} testID="road-group-invite-enter" />
          <Button variant="secondary" label="Non ora" onPress={onLater} testID="road-group-invite-later" />
        </View>
      }
    >
      {/* Piano 011: stesso foglio protagonista di «Entri in modalità Road?» della guida singola. */}
      <SheetHero
        art={moto ? lessonArtSource('A') : car34Art(group.carColor)}
        artSize={{ width: ab(112), height: ab(91) }}
        title="Entri in modalità Road?"
        subtitle={`${groupTitle(group.kind)} · ${groupMeta(group)}`}
      />
      {names ? <Text style={s.names} numberOfLines={2}>{names}</Text> : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  root: { backgroundColor: V2.bg },
  names: { ...V2_TYPE.meta, textAlign: 'center', marginTop: ab(6), paddingHorizontal: ab(12) },
  stack: { gap: ab(12) },
});
