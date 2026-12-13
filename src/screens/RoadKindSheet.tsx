import React, { useSyncExternalStore } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';

import { FormSheet } from '../components/v2';
import { RoadKindGrid, type RoadKindItem } from '../components/road/RoadKindGrid';
import { roadKindStore } from '../stores/roadKindStore';
import { useRoadSelector } from '../road/roadStore';
import { CUSTOM_KIND_PREFIX, shortMarkerLabel } from '../road/markerArt';
import { V2_TYPE, ab } from '../theme/v2';
import { SHEET_NIGHT, useSheetNight } from '../theme/night';

/** Base e tipi dell'autoscuola, nell'ordine di «Segnala». */
export function useRoadKindItems() {
  const catalog = useRoadSelector((s) => s.catalog);
  const base: RoadKindItem[] = catalog.base.map((b) => ({ kind: b.key, label: shortMarkerLabel(b.key, b.label) }));
  const custom: RoadKindItem[] = catalog.custom.map((c) => ({ kind: `${CUSTOM_KIND_PREFIX}${c.id}`, label: c.label }));
  return { base, custom };
}

/**
 * Foglio «Tipo» di una segnalazione (v2, 12/12/2026): la griglia di Airbnb, un
 * tocco sceglie e chiude; chi l'ha aperto salva.
 */
export function RoadKindSheet() {
  const night = useSheetNight();
  const router = useRouter();
  const data = useSyncExternalStore(roadKindStore.subscribe, roadKindStore.get);
  const { base, custom } = useRoadKindItems();
  const pick = (kind: string) => {
    router.back();
    if (data && kind !== data.value) setTimeout(() => data.onPick(kind), 300);
  };
  return (
    <FormSheet testID="road-kind-sheet">
      <Text style={[s.title, night && sn.ink]} accessibilityRole="header">Tipo</Text>
      <RoadKindGrid items={base} value={data?.value} onPick={pick} />
      {custom.length ? (
        <>
          <Text style={[s.section, night && sn.ink]}>Della tua autoscuola</Text>
          <RoadKindGrid items={custom} value={data?.value} onPick={pick} />
        </>
      ) : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title, marginBottom: ab(20) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(28), marginBottom: ab(12) },
});

// Sopra Road di notte (`SheetNightContext`).
const sn = StyleSheet.create({ ink: { color: SHEET_NIGHT.ink } });
