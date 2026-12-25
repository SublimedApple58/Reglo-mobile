import React, { useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, type Region } from 'react-native-maps';
import * as Location from 'expo-location';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useRouter, useSegments } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '../components/v2';
import { RoadTrack } from '../components/road/RoadMapParts';
import { SENTIMENT_BAD, SENTIMENT_GOOD } from '../components/road/RoadSentiment';
import { V2, V2_SHADOW, V2_TYPE } from '../theme/v2';
import { SheetNightContext } from '../theme/night';
import { markerArt } from '../road/markerArt';
import { formatHm } from '../road/format';
import { ANCHOR_MAX_M, passageNear } from '../road/markerExtent';
import { ANDROID_DAY_STYLE } from '../road/night';
import { percorsoAdd } from '../road/percorsoEdit';
import { roadRouteMapStore } from '../road/routeMapStore';
import { studentSheetHref, studentSheetStack } from '../utils/studentSheetRoute';
import { hasMapLibre } from '../road/maplibre';
import { RoadVectorMap, type RoadVectorPin, type VectorLineSpec } from '../components/road/RoadVectorMap';

/** Zoom MapLibre di partenza (~ la regione di 600 m del ripiego). */
const ADD_ZOOM = 15.5;

/**
 * REG-832 — «Aggiungi segnalazione» a guida finita, passo 1: dove. Come
 * «Sposta» (R3): il mirino resta fermo al centro e si muove la mappa. Sotto
 * c'è il percorso della guida con le segnalazioni che ha già: tutto fisso
 * (dentro la MapView non cambia niente: crash AIRMap). In basso l'ora in cui
 * l'auto è passata lì, ricavata dal percorso (la stessa che userà il server);
 * lontano dal percorso non si può mettere. «Metti qui» apre «Cosa è successo?».
 * Sempre di giorno: schermata breve di precisione.
 */
export function RoadAddMarkerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const stack = studentSheetStack(useSegments() as string[]);
  const live = useSyncExternalStore(roadRouteMapStore.subscribe, roadRouteMapStore.get);
  // Il percorso resta quello dell'apertura: i figli della mappa non cambiano mai.
  const [detail] = useState(() => live);

  const frozen = useMemo(() => {
    const track = detail?.track ?? [];
    const mid = track[Math.floor(track.length / 2)] ?? null;
    return {
      coords: track.map(([latitude, longitude]) => ({ latitude, longitude })),
      markers: detail?.markers ?? [],
      start: mid ? { lat: mid[0], lng: mid[1] } : null,
    };
  }, [detail]);

  // MapLibre: percorso lime col bordo e segnalazioni (fissi come nel ripiego).
  const vector = useMemo(() => {
    const lines: VectorLineSpec[] = [
      { id: 'add-track', coords: frozen.coords, color: V2.brand, width: 5, casing: { color: V2.onBrand, width: 8 } },
    ];
    const pins: RoadVectorPin[] = frozen.markers.map((m) => ({
      id: `add-${m.clientId || m.id}`,
      lat: m.lat,
      lng: m.lng,
      node: (
        <View style={[s.pin, m.sentiment === 'good' ? s.good : m.sentiment === 'bad' ? s.bad : null]} pointerEvents="none">
          <Image source={markerArt(m.kind)} style={s.pinImg} resizeMode="contain" />
        </View>
      ),
    }));
    return { lines, pins };
  }, [frozen]);

  const center = useRef(frozen.start);
  const [near, setNear] = useState(() =>
    detail && frozen.start ? passageNear(detail.track, frozen.start.lat, frozen.start.lng) : null,
  );
  const [street, setStreet] = useState<string | null>(null);
  const geocodeSeq = useRef(0);

  const initialRegion = useMemo<Region | undefined>(
    () =>
      frozen.start
        ? { latitude: frozen.start.lat, longitude: frozen.start.lng, latitudeDelta: 0.006, longitudeDelta: 0.006 }
        : undefined,
    [frozen.start],
  );

  if (!detail || !initialRegion) return <View style={s.root} />;

  const lookUpStreet = async (lat: number, lng: number) => {
    const seq = ++geocodeSeq.current;
    try {
      const res = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
      if (seq === geocodeSeq.current) setStreet(res?.[0]?.street?.trim() || null);
    } catch {
      if (seq === geocodeSeq.current) setStreet(null);
    }
  };

  const onDone = (r: Region) => {
    center.current = { lat: r.latitude, lng: r.longitude };
    setNear(passageNear(detail.track, r.latitude, r.longitude));
    void lookUpStreet(r.latitude, r.longitude);
  };

  const onRoute = near != null && near.off <= ANCHOR_MAX_M;

  const place = () => {
    const c = center.current;
    if (!c || !onRoute) return;
    percorsoAdd.set({ sessionId: detail.id, lat: c.lat, lng: c.lng, street, atMs: near?.ms ?? null });
    router.push(studentSheetHref(stack, 'road-aggiungi-tipo') as never);
  };

  return (
    <SheetNightContext.Provider value={false}>
      <View style={s.root} testID="road-add-map">
        {hasMapLibre() && frozen.start ? (
          <RoadVectorMap
            initial={{ center: frozen.start, zoom: ADD_ZOOM }}
            interactive
            relief
            lines={vector.lines}
            pins={vector.pins}
            onReady={() => void lookUpStreet(initialRegion.latitude, initialRegion.longitude)}
            onRegion={(r) => onDone({ latitude: r.center[1], longitude: r.center[0], latitudeDelta: 0, longitudeDelta: 0 })}
          />
        ) : (
        <MapView
          style={StyleSheet.absoluteFill}
          initialRegion={initialRegion}
          onMapReady={() => void lookUpStreet(initialRegion.latitude, initialRegion.longitude)}
          onRegionChangeComplete={onDone}
          mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
          customMapStyle={ANDROID_DAY_STYLE}
          showsPointsOfInterests={false}
          showsBuildings={false}
          showsCompass={false}
          showsScale={false}
          toolbarEnabled={false}
          pitchEnabled={false}
          rotateEnabled={false}
          userInterfaceStyle="light"
        >
          <RoadTrack coordinates={frozen.coords} width={5} />
          {frozen.markers.map((m) => (
            <Marker
              key={m.clientId || m.id}
              coordinate={{ latitude: m.lat, longitude: m.lng }}
              anchor={{ x: 0.5, y: 0.5 }}
              tracksViewChanges={false}
              zIndex={3}
            >
              <View style={[s.pin, m.sentiment === 'good' ? s.good : m.sentiment === 'bad' ? s.bad : null]}>
                <Image source={markerArt(m.kind)} style={s.pinImg} resizeMode="contain" />
              </View>
            </Marker>
          ))}
        </MapView>
        )}

        {/* Mirino fisso al centro. */}
        <View pointerEvents="none" style={s.crossWrap}>
          <View style={s.ring} />
          <View style={s.h} />
          <View style={s.v} />
          <View style={s.dot} />
        </View>

        <View style={[s.top, V2_SHADOW.float, { top: insets.top + 8 }]}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.title} numberOfLines={1}>Dove è successo?</Text>
            <Text style={s.sub}>Muovi la mappa sotto il mirino</Text>
          </View>
          <IconButton icon="close" onPress={() => router.back()} label="Chiudi" testID="road-add-close" />
        </View>

        <View style={[s.bottom, V2_SHADOW.float, { bottom: Math.max(insets.bottom - 14, 12) }]}>
          <Text style={s.label} numberOfLines={1}>{street ?? (onRoute ? 'Sul percorso' : 'Avvicina il mirino al percorso')}</Text>
          <Text style={s.where} testID="road-add-where">
            {onRoute && near ? `Passato qui alle ${formatHm(near.ms)}` : 'Fuori dal percorso'}
          </Text>
          {onRoute ? (
            <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)} style={s.cta}>
              <Button label="Metti qui" onPress={place} testID="road-add-place" />
            </Animated.View>
            ) : null}
        </View>
      </View>
    </SheetNightContext.Provider>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  crossWrap: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: V2.ink, backgroundColor: 'rgba(255,255,255,0.25)' },
  h: { position: 'absolute', width: 64, height: 2, backgroundColor: V2.ink },
  v: { position: 'absolute', width: 2, height: 64, backgroundColor: V2.ink },
  dot: { position: 'absolute', width: 6, height: 6, borderRadius: 3, backgroundColor: V2.ink },
  pin: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 3px 8px -2px rgba(0,0,0,0.3)',
  },
  good: { borderColor: SENTIMENT_GOOD },
  bad: { borderColor: SENTIMENT_BAD },
  pinImg: { width: 20, height: 20 },
  top: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingLeft: 18,
    paddingRight: 12,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
  },
  title: { ...V2_TYPE.rowTitle },
  sub: { ...V2_TYPE.meta, marginTop: 2 },
  bottom: { position: 'absolute', left: 12, right: 12, padding: 24, borderRadius: 24, backgroundColor: '#FFFFFF' },
  label: { ...V2_TYPE.meta },
  where: { ...V2_TYPE.sectionTitle, marginTop: 4, },
  cta: { marginTop: 16 },
});
