import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter, useSegments } from 'expo-router';

import { FormSheet } from '../../../src/components/SheetScaffold';
import { ClayButton, ClaySurface, Icon3D } from '../../../src/components/clay';
import { CLAY } from '../../../src/theme';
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
      subtitle={'È l\'ora della guida di gruppo.'}
      testID="road-group-invite"
      cta={
        <View style={s.stack}>
          <ClayButton title="Entra in Road" onPress={onEnter} testID="road-group-invite-enter" />
          <ClayButton variant="secondary" title="Non ora" onPress={onLater} testID="road-group-invite-later" />
        </View>
      }
    >
      <ClaySurface padded={false} radius={24} style={s.hero}>
        <Icon3D source={moto ? lessonArtSource('A') : car34Art(group.carColor)} size={62} width={76} />
        <View style={s.heroTx}>
          <Text style={s.heroName} numberOfLines={1}>{groupTitle(group.kind)}</Text>
          <Text style={s.heroMeta} numberOfLines={1}>{groupMeta(group)}</Text>
          {names ? <Text style={s.heroMeta} numberOfLines={1}>{names}</Text> : null}
        </View>
      </ClaySurface>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  root: { backgroundColor: CLAY.bg },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 4, padding: 14 },
  heroTx: { flex: 1, minWidth: 0 },
  heroName: { fontSize: 17, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.3 },
  heroMeta: { fontSize: 14, fontWeight: '400', color: CLAY.ink3, marginTop: 3 },
  stack: { gap: 12 },
});
