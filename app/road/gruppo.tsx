import React, { useCallback, useEffect, useState } from 'react';
import { LoadingDots } from '../../src/components/v2/LoadingDots';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { FormSheet } from '../../src/components/v2';
import { GroupRowV2 } from '../../src/components/road/GroupParts';
import { V2, V2_TYPE } from '../../src/theme/v2';
import { SHEET_NIGHT, useSheetNight } from '../../src/theme/night';
import * as Haptics from '../../src/utils/haptics';
import { useRoadSelector, type RoadLocalMarker } from '../../src/road/roadStore';
import { setRoadGroupParticipant } from '../../src/road/roadActions';
import { openParticipantMenu } from '../../src/road/groupMenu';
import { presentLine, rosterLine } from '../../src/road/group';
import type { RoadParticipant, RoadTurn } from '../../src/types/regloApi';

/**
 * REG-801 — «Il gruppo» (dalla testata in guida): chi c'è, chi guida, le
 * segnalazioni di ognuno. «⋯» = menu di sistema (Pagellino, Nota, Ha finito);
 * chi era assente o arriva dopo si rimette con «È qui».
 *
 * v2 (13/12/2026): titolo centrato, righe-persona senza card (volto 48),
 * «È qui» sottolineato come i link di Airbnb.
 */
export default function GruppoSheet() {
  const router = useRouter();
  const participants = useRoadSelector((s) => s.participants);
  const turns = useRoadSelector((s) => s.turns);
  const markers = useRoadSelector((s) => s.markers);
  const evaluationOn = useRoadSelector((s) => s.evaluationEnabled);
  const night = useSheetNight();
  const [busy, setBusy] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const onHere = useCallback(
    async (p: RoadParticipant) => {
      if (busy) return;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      setBusy(p.appointmentId);
      const ok = await setRoadGroupParticipant(p.appointmentId, 'present');
      if (ok) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      setBusy(null);
    },
    [busy],
  );
  const onMore = useCallback(
    (p: RoadParticipant) => {
      Haptics.selectionAsync().catch(() => undefined);
      openParticipantMenu(router, p, { pagellino: evaluationOn });
    },
    [router, evaluationOn],
  );

  return (
    <FormSheet title="Il gruppo" testID="road-group-sheet">
      {participants.map((p) => (
        <PersonRow key={p.appointmentId} p={p} turns={turns} markers={markers} now={now} busy={busy === p.appointmentId} onHere={onHere} onMore={onMore} />
      ))}
      {/* v2 (piano 006): il conto dei presenti non sta in testata: chiude l'elenco, grigio. */}
      <Text style={[s.note, night && { color: SHEET_NIGHT.ink3 }]}>{presentLine(participants)}</Text>
    </FormSheet>
  );
}

const PersonRow = React.memo(function PersonRow({
  p,
  turns,
  markers,
  now,
  busy,
  onHere,
  onMore,
}: {
  p: RoadParticipant;
  turns: RoadTurn[];
  markers: RoadLocalMarker[];
  now: number;
  busy: boolean;
  onHere: (p: RoadParticipant) => void;
  onMore: (p: RoadParticipant) => void;
}) {
  const night = useSheetNight();
  const ink = night ? SHEET_NIGHT.ink : V2.ink;
  const present = p.attendance === 'present';
  const trailing = busy ? (
    <LoadingDots color={ink} />
  ) : present ? (
    <Ionicons name="ellipsis-horizontal" size={20} color={ink} />
  ) : (
    <Pressable
      onPress={() => onHere(p)}
      hitSlop={12}
      style={({ pressed }) => pressed && { opacity: 0.6 }}
      accessibilityRole="button"
      accessibilityLabel={`${p.name} è qui`}
      testID={`road-group-here-${p.studentId}`}
    >
      <Text style={[s.act, { color: ink }]}>È qui</Text>
    </Pressable>
  );
  return (
    <GroupRowV2
      person={p}
      title={p.name}
      subtitle={rosterLine(p, turns, markers, now)}
      muted={!present}
      trailing={trailing}
      onPress={present && !busy ? () => onMore(p) : undefined}
      accessibilityLabel={`${p.name}, ${rosterLine(p, turns, markers, now)}`}
      testID={`road-group-person-${p.studentId}`}
    />
  );
});

const s = StyleSheet.create({
  note: { ...V2_TYPE.meta, marginTop: 16 },
  act: { ...V2_TYPE.rowTitle, textDecorationLine: 'underline' },
});
