import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LoadingDots } from '../../src/components/v2/LoadingDots';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { FormSheet } from '../../src/components/v2';
import { GroupRowV2 } from '../../src/components/road/GroupParts';
import { V2, V2_TYPE } from '../../src/theme/v2';
import { SHEET_NIGHT, useSheetNight } from '../../src/theme/night';
import * as Haptics from '../../src/utils/haptics';
import { roadStore, useRoadSelector, type RoadLocalMarker } from '../../src/road/roadStore';
import { prefetchRoadNotes } from '../../src/road/roadNotes';
import { participantLesson } from '../../src/road/pagellino';
import { setRoadGroupParticipant } from '../../src/road/roadActions';
import { openParticipantMenu, participantMenuSpec } from '../../src/road/groupMenu';
import { pagellinoRosterLine, presentLine, rosterLine } from '../../src/road/group';
import { InstructorMenuTrigger } from '../../src/components/schoolDay/InstructorMenu';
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
  // Piano 020 fase 7c: la nota di ognuno si legge ora, non al tocco di «Nota» (niente fetch prima del foglio).
  useEffect(() => {
    const st = roadStore.get();
    const lesson = st.session?.lesson;
    if (!lesson) return;
    for (const p of st.participants) if (p.attendance !== 'absent') prefetchRoadNotes(participantLesson(lesson, p));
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
  // Android (e binari senza SwiftUI): il tocco apre il menu di sistema di prima.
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
        <PersonRow
          key={p.appointmentId}
          p={p}
          turns={turns}
          markers={markers}
          now={now}
          busy={busy === p.appointmentId}
          evaluationOn={evaluationOn}
          onHere={onHere}
          onMore={onMore}
        />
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
  evaluationOn,
  onHere,
  onMore,
}: {
  p: RoadParticipant;
  turns: RoadTurn[];
  markers: RoadLocalMarker[];
  now: number;
  busy: boolean;
  evaluationOn: boolean;
  onHere: (p: RoadParticipant) => void;
  onMore: (p: RoadParticipant) => void;
}) {
  const router = useRouter();
  const night = useSheetNight();
  const ink = night ? SHEET_NIGHT.ink : V2.ink;
  const present = p.attendance === 'present';
  // Piano 020 fase 7c: menu nativo di iOS sulla riga (Pagellino, Nota, Ha finito), come il menu degli istruttori.
  const menu = useMemo(() => participantMenuSpec(router, p, { pagellino: evaluationOn }), [router, p, evaluationOn]);
  const pag = pagellinoRosterLine(p, evaluationOn);
  const subtitle = rosterLine(p, turns, markers, now);
  const trailing = busy ? (
    <LoadingDots color={ink} />
  ) : present ? (
    // Tavola 7c: il menu nativo si aggancia ai «•••» (a destra), non a tutta la riga.
    <InstructorMenuTrigger
      menu={menu}
      onPress={() => onMore(p)}
      style={s.menuBox}
      accessibilityLabel={`${p.name}, azioni`}
      testID={`road-group-menu-${p.studentId}`}
    >
      <Ionicons name="ellipsis-horizontal" size={20} color={ink} />
    </InstructorMenuTrigger>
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
      subtitle={subtitle}
      second={pag?.text ?? null}
      secondStrong={pag?.strong}
      muted={!present}
      trailing={trailing}
      onPress={undefined}
      accessibilityLabel={[p.name, subtitle, pag?.text].filter(Boolean).join(', ')}
      testID={`road-group-person-${p.studentId}`}
    />
  );
});

const s = StyleSheet.create({
  // Bersaglio 44 attorno ai puntini; -12 a destra tiene il glifo al margine come prima.
  menuBox: { width: 44, height: 44, marginRight: -12, alignItems: 'center', justifyContent: 'center' },
  note: { ...V2_TYPE.meta, marginTop: 16 },
  act: { ...V2_TYPE.rowTitle, textDecorationLine: 'underline' },
});
