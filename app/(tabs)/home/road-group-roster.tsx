import React, { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter, useSegments } from 'expo-router';

import { Button, Checkbox, Face, FormSheet, PickRow } from '../../../src/components/v2';
import { V2, ab } from '../../../src/theme/v2';
import * as Haptics from '../../../src/utils/haptics';
import { startLabel, startableSeats } from '../../../src/road/group';
import { roadGroupEntryStore, roadSheetBase, startRoadGroupEntry } from '../../../src/road/entryFlow';
import type { RoadGroupSeat } from '../../../src/types/regloApi';

/**
 * REG-801 — «Chi c'è?»: le presenze prima di partire. Tutti presenti di
 * default; un tocco toglie la spunta. Chi è già segnato assente resta assente
 * (si rimette in guida con «È qui»). Nessuna nota sotto (Tiziano 29/11).
 * v2 (piano 006): righe di scelta come i filtri di Airbnb (volto 48, nome,
 * casella a destra), niente lista a card.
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
      testID="road-group-roster"
      busy={starting}
      cta={
        <Button
          label={startLabel(present)}
          onPress={() => void onStart()}
          busy={starting}
          disabled={!present}
          testID="road-group-roster-start"
        />
      }
    >
      <View>
        {(seats ?? []).map((seat) => (
          <SeatRow
            key={seat.appointmentId}
            seat={seat}
            here={startable.has(seat.appointmentId) && !absent.includes(seat.appointmentId)}
            locked={!startable.has(seat.appointmentId) || starting}
            onToggle={toggle}
          />
        ))}
      </View>
    </FormSheet>
  );
}

const SeatRow = React.memo(function SeatRow({
  seat,
  here,
  locked,
  onToggle,
}: {
  seat: RoadGroupSeat;
  here: boolean;
  locked: boolean;
  onToggle: (appointmentId: string) => void;
}) {
  return (
    <View style={!here && s.muted} accessibilityLabel={`${seat.name}, ${here ? 'presente' : 'assente'}`}>
      <PickRow
        leading={<Face userId={seat.studentId} name={seat.name} size={ab(48)} />}
        label={seat.name}
        sub={here ? null : 'Assente'}
        trailing={<Checkbox on={here} />}
        onPress={() => { if (!locked) onToggle(seat.appointmentId); }}
        testID={`road-group-seat-${seat.appointmentId}`}
      />
    </View>
  );
});

const s = StyleSheet.create({
  root: { backgroundColor: V2.bg },
  muted: { opacity: 0.55 },
});
