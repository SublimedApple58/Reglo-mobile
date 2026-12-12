import React, { useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '../../../src/components/v2';
import { V2, V2_SHADOW, V2_TYPE } from '../../../src/theme/v2';
import { RoadRouteMap } from '../../../src/components/road/RoadMiniMap';
import { roadRouteMapStore } from '../../../src/road/routeMapStore';
import { formatKm, formatMinutes } from '../../../src/road/format';

/**
 * REG-638 — percorso di una guida a tutto schermo (dal dettaglio guida
 * dell'allievo): mappa interattiva con le segnalazioni etichettate.
 */
export default function RoadMapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const live = useSyncExternalStore(roadRouteMapStore.subscribe, roadRouteMapStore.get);
  const [detail] = useState(() => live);

  if (!detail) return <View style={s.root} />;

  return (
    <View style={s.root}>
      <RoadRouteMap
        track={detail.track}
        markers={detail.markers}
        stops={detail.stops}
        // REG-801: guida di gruppo vista dall'allievo = solo i suoi tratti, staccati.
        segments={detail.mode === 'group' ? detail.segments : undefined}
        ghost={false}
        under={detail.outing?.mine.length ? detail.outing.track : undefined}
        interactive
        labeled
        style={StyleSheet.absoluteFill}
        edgePadding={56}
      />
      <View style={[s.bar, { top: insets.top + 8 }]}>
        {/* Come la mappa a tutto schermo di Airbnb: chiudi a sinistra, i numeri a destra. */}
        <IconButton icon="close" onImage onPress={() => router.back()} label="Chiudi" testID="sheet-close" />
        <View style={[s.chip, V2_SHADOW.float]}>
          <Text style={s.chipTx}>
            {formatKm(detail.distanceMeters)} km · {formatMinutes(detail.durationSec)} min
          </Text>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  bar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  // Numeri della guida in una capsula bianca in rilievo sopra la mappa.
  chip: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  chipTx: { ...V2_TYPE.meta, fontFamily: V2_TYPE.rowTitle.fontFamily, color: V2.ink, fontVariant: ['tabular-nums'] },
});
