import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '../../../src/components/v2';
import { V2, V2_SHADOW, V2_TYPE } from '../../../src/theme/v2';
import { RoadRouteMap } from '../../../src/components/road/RoadMiniMap';
import { coverCamera, RouteCoverArt } from '../../../src/components/road/RouteCoverArt';
import { useMapAfterTransition } from '../../../src/road/useMapAfterTransition';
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
  const { width, height } = useWindowDimensions();
  // Piano 007: durante lo zoom c'è il disegno del percorso (nessun costo); la mappa interattiva si monta a zoom
  // finito, entra in dissolvenza a tessere pronte e si smonta all'inizio della chiusura (`useMapAfterTransition`).
  const { mounted, closing } = useMapAfterTransition();
  const [rendered, setRendered] = useState(false);
  const under = detail?.outing?.mine.length ? detail.outing.track : undefined;
  const segments = detail?.mode === 'group' ? detail.segments : undefined;
  const camera = useMemo(() => {
    if (!detail) return null;
    const pts = [
      ...detail.track.map(([latitude, longitude]) => ({ latitude, longitude })),
      ...(under ?? []).map(([latitude, longitude]) => ({ latitude, longitude })),
      ...detail.markers.map((m) => ({ latitude: m.lat, longitude: m.lng })),
    ];
    return coverCamera(pts, width, height, { top: 56, right: 56, bottom: 56, left: 56 });
  }, [detail, under, width, height]);
  const fade = useSharedValue(0);
  useEffect(() => {
    fade.value = withTiming(mounted && rendered && !closing ? 1 : 0, {
      duration: closing ? 120 : 320,
      reduceMotion: ReduceMotion.Never,
    });
  }, [mounted, rendered, closing, fade]);
  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.value }));

  if (!detail) return <View style={s.root} />;

  return (
    <View style={s.root}>
      {camera ? (
        <RouteCoverArt
          camera={camera}
          width={width}
          height={height}
          track={detail.track}
          markers={detail.markers}
          stops={detail.stops}
          segments={segments}
          ghost={false}
          under={under}
        />
      ) : null}
      {mounted ? (
        <Animated.View style={[StyleSheet.absoluteFill, fadeStyle]}>
          <RoadRouteMap
            track={detail.track}
            markers={detail.markers}
            stops={detail.stops}
            // REG-801: guida di gruppo vista dall'allievo = solo i suoi tratti, staccati.
            segments={segments}
            ghost={false}
            under={under}
            interactive
            // Parte piatta come il disegno sotto, poi il plastico si alza (26/12/2026).
            rise
            labeled
            onRendered={() => setRendered(true)}
            style={StyleSheet.absoluteFill}
            edgePadding={56}
          />
        </Animated.View>
      ) : null}
      <View style={[s.bar, { top: insets.top + 8 }]}>
        {/* Come la mappa a tutto schermo di Airbnb: chiudi a sinistra, i numeri a destra. */}
        <IconButton icon="close" onPress={() => router.back()} label="Chiudi" testID="sheet-close" />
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
