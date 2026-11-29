import React, { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter, useSegments } from 'expo-router';

import { FormSheet } from '../../../src/components/SheetScaffold';
import { Avatar, ClayButton, ClayList } from '../../../src/components/clay';
import { GroupCheck, GroupRow } from '../../../src/components/road/GroupParts';
import { CLAY } from '../../../src/theme';
import * as Haptics from '../../../src/utils/haptics';
import { groupTitle, startLabel, startableSeats } from '../../../src/road/group';
import { formatRange } from '../../../src/road/format';
import { roadGroupEntryStore, roadSheetBase, startRoadGroupEntry } from '../../../src/road/entryFlow';
import type { RoadGroupSeat } from '../../../src/types/regloApi';

/**
 * REG-801 — «Chi c'è?»: le presenze prima di partire. Tutti presenti di
 * default; un tocco toglie la spunta. Chi è già segnato assente resta assente
 * (si rimette in guida con «È qui»). Nessuna nota sotto (Tiziano 29/11).
 */
export default function RoadGroupRosterSheet() {
  const router = useRouter();
  const sheetBase = roadSheetBase(useSegments() as string[]);
  const live = useSyncExternalStore(roadGroupEntryStore.subscribe, roadGroupEntryStore.get);
  const [seed] = useState(() => live);
  const [absent, setAbsent] = useState<string[]>([]);
  const [starting, setStarting] = useState(false);

  const seats = seed?.group.seats;
  const startable = useMemo(() => new Set(startableSeats(seats ?? []).map((x) => x.appointmentId)), [seats]);
  const toggle = useCallback((id: string) => {
    Haptics.selectionAsync().catch(() => undefined);
    setAbsent((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  }, []);

  if (!seed) return <View style={s.root} />;
  const { group, surface } = seed;
  const present = (seats ?? []).filter((x) => startable.has(x.appointmentId) && !absent.includes(x.appointmentId)).length;

  const onStart = async () => {
    if (starting || !present) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    setStarting(true);
    const ok = await startRoadGroupEntry(router, group, surface, absent, sheetBase);
    // Partita: il velo di RoadController porta in Road e il foglio se ne va con lo stack.
    if (!ok) setStarting(false);
  };

  return (
    <FormSheet
      title={'Chi c\'è?'}
      subtitle={`${groupTitle(group.kind)} · ${formatRange(group.startsAt, group.endsAt)}`}
      testID="road-group-roster"
      busy={starting}
      cta={
        <ClayButton
          title={startLabel(present)}
          onPress={() => void onStart()}
          loading={starting}
          disabled={!present}
          testID="road-group-roster-start"
        />
      }
    >
      <ClayList>
        {(seats ?? []).map((seat) => (
          <SeatRow
            key={seat.appointmentId}
            seat={seat}
            here={startable.has(seat.appointmentId) && !absent.includes(seat.appointmentId)}
            locked={!startable.has(seat.appointmentId) || starting}
            onToggle={toggle}
          />
        ))}
      </ClayList>
    </FormSheet>
  );
}

const SeatRow = React.memo(function SeatRow({
  seat,
  here,
  locked,
  onToggle,
  ...pos
}: {
  seat: RoadGroupSeat;
  here: boolean;
  locked: boolean;
  onToggle: (appointmentId: string) => void;
  divider?: boolean;
  first?: boolean;
  last?: boolean;
}) {
  return (
    <GroupRow
      {...pos}
      leading={<Avatar userId={seat.studentId} name={seat.name} size={42} />}
      title={seat.name}
      subtitle={here ? null : 'Assente'}
      muted={!here}
      trailing={<GroupCheck on={here} />}
      onPress={locked ? undefined : () => onToggle(seat.appointmentId)}
      selected={here}
      accessibilityLabel={`${seat.name}, ${here ? 'presente' : 'assente'}`}
      testID={`road-group-seat-${seat.appointmentId}`}
    />
  );
});

const s = StyleSheet.create({
  root: { backgroundColor: CLAY.bg },
});
