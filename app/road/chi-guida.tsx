import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { LoadingDots } from "../../src/components/v2/LoadingDots";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { FormSheet } from "../../src/components/v2";
import { GroupRowV2 } from "../../src/components/road/GroupParts";
import { V2, V2_TYPE, ab } from "../../src/theme/v2";
import { SHEET_NIGHT, useSheetNight } from "../../src/theme/night";
import * as Haptics from "../../src/utils/haptics";
import { useRoadSelector } from "../../src/road/roadStore";
import { setRoadGroupDriver } from "../../src/road/roadActions";
import { currentDriverId, driverLine, presentOf } from "../../src/road/group";
import type { RoadParticipant } from "../../src/types/regloApi";

/** Chiave della riga «Nessuno alla guida». */
const NOBODY = "-";

/**
 * REG-801 — «Chi guida adesso?» (gruppi auto). Un tocco segna il cambio turno
 * all'ora del tocco e chiude: da lì il percorso è di chi si è scelto. «Nessuno
 * alla guida» per i cambi in corso e le soste. Niente aggiornamento
 * ottimistico: la spunta arriva con la risposta del server.
 *
 * v2 (13/12/2026): titolo centrato, righe-persona senza card, spunta a destra;
 * «Nessuno alla guida» in fondo alla stessa lista, col cerchio grigio.
 */
export default function ChiGuidaSheet() {
  const router = useRouter();
  const night = useSheetNight();
  const participants = useRoadSelector((s) => s.participants);
  const turns = useRoadSelector((s) => s.turns);
  const [busy, setBusy] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const driver = currentDriverId(turns);
  const pick = useCallback(
    async (studentId: string | null) => {
      if (busy) return;
      if (studentId === driver) {
        router.back();
        return;
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
        () => undefined,
      );
      setBusy(studentId ?? NOBODY);
      const ok = await setRoadGroupDriver(studentId);
      if (ok) {
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        ).catch(() => undefined);
        router.back();
      } else setBusy(null);
    },
    [busy, driver, router],
  );

  const ink = night ? SHEET_NIGHT.ink : V2.ink;
  const mark = (key: string, on: boolean) =>
    busy === key ? (
      <LoadingDots color={ink} />
    ) : on ? (
      <Ionicons
        name="checkmark"
        size={22}
        color={ink}
        accessibilityLabel="Alla guida"
      />
    ) : null;

  return (
    <FormSheet
      title="Chi guida adesso?"
      testID="road-driver-sheet"
      busy={!!busy}
    >
      {presentOf(participants).map((p) => (
        <DriverRow
          key={p.studentId}
          p={p}
          line={driverLine(turns, p.studentId, now)}
          trailing={mark(p.studentId, driver === p.studentId)}
          on={driver === p.studentId}
          onPick={pick}
        />
      ))}
      <GroupRowV2
        title="Nessuno alla guida"
        subtitle="Cambio in corso o sosta"
        trailing={mark(NOBODY, false)}
        onPress={() => void pick(null)}
        testID="road-driver-nobody"
      />
      {/* v2 (piano 006): niente sottotitolo nella testata; la spiegazione sta in fondo, grigia. */}
      <Text style={[s.note, night && { color: SHEET_NIGHT.ink3 }]}>Il percorso da qui in poi è di chi scegli.</Text>
    </FormSheet>
  );
}

const DriverRow = React.memo(function DriverRow({
  p,
  line,
  trailing,
  on,
  onPick,
}: {
  p: RoadParticipant;
  line: string | null;
  trailing: React.ReactNode;
  on: boolean;
  onPick: (studentId: string) => void;
}) {
  return (
    <GroupRowV2
      person={p}
      title={p.name}
      subtitle={line}
      trailing={trailing}
      selected={on}
      onPress={() => onPick(p.studentId)}
      testID={`road-driver-${p.studentId}`}
    />
  );
});

const s = StyleSheet.create({
  note: { ...V2_TYPE.meta, marginTop: ab(16) },
});
