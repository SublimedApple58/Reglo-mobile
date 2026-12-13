import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LoadingDots } from '../components/v2/LoadingDots';
import { InteractionManager, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';

import type { RoadHotspot, RoadHotspotDetail } from '../types/regloApi';
import { Bone, FormSheet, ListRow, ListSection, SkeletonPulse, StatBox } from '../components/v2';
import { PersonRowV2, ThumbArt } from '../components/road/RoadRowsV2';
import { HomeHotspotDisc, HotspotPin } from '../components/road/RoadMapParts';
import { RoadVectorMap } from '../components/road/RoadVectorMap';
import { hasMapLibre } from '../road/maplibre';
import { markerArt } from '../road/markerArt';
import { ROAD_FADE_IN } from '../road/motion';
import { dayLabel, formatHm } from '../road/format';
import { roadRouteMapStore } from '../road/routeMapStore';
import {
  HOTSPOT_PERIODS,
  hotspotMapStore,
  hotspotSheetStore,
  hotspotsStore,
  loadHotspotDetail,
  loadHotspotSession,
  prefetchHotspotSessions,
  useHotspotsVersion,
} from '../road/hotspotsStore';
import { V2, V2_RADIUS, V2_TYPE, ab } from '../theme/v2';
import { ANDROID_DAY_STYLE } from '../road/night';

/** Il foglio abbraccia il contenuto: oltre, «e altri N». */
const MAX_STUDENTS = 5;
const MAX_SESSIONS = 5;
const MAP_ROUTE = '/(tabs)/drive/punti-critici';

const errorsLabel = (n: number) => (n === 1 ? '1 errore' : `${n} errori`);

/**
 * REG-646 — dettaglio di un punto critico (form sheet nativo, `FormSheet`).
 * I numeri in alto sono dell'autoscuola; allievi e guide sono SOLO quelli
 * dell'istruttore (il server toglie gli altri e dice quanti sono).
 * I dati arrivano dallo store (scaldati dalla schermata): il foglio si apre
 * pieno; se il punto non era ancora pronto, skeleton e poi dissolvenza.
 * Una guida apre «Percorso Road» con il dettaglio già scaricato.
 */
export default function RoadHotspotSheet() {
  const router = useRouter();
  useHotspotsVersion();
  const [sel] = useState(() => hotspotSheetStore.get());
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  const detail = sel ? hotspotsStore.detail(sel.key, sel.period) : null;
  const fromList = sel ? hotspotsStore.list(sel.period)?.hotspots.find((h) => h.key === sel.key) ?? null : null;
  const hotspot: RoadHotspot | null = detail?.hotspot ?? fromList;

  useEffect(() => {
    if (!sel) return;
    const task = InteractionManager.runAfterInteractions(() => {
      void loadHotspotDetail(sel.key, sel.period)
        .then((d) => prefetchHotspotSessions(d))
        .catch((err: unknown) => {
          if (!hotspotsStore.detail(sel.key, sel.period)) {
            setError(err instanceof Error && err.message ? err.message : 'Punto non disponibile.');
          }
        });
    });
    return () => task.cancel();
  }, [sel]);

  const openSession = useCallback(
    async (id: string) => {
      if (opening) return;
      Haptics.selectionAsync().catch(() => undefined);
      setOpening(id);
      const d = await loadHotspotSession(id);
      setOpening(null);
      if (!d) return;
      roadRouteMapStore.set(d);
      router.push('/(tabs)/drive/road-percorso' as never);
    },
    [opening, router],
  );

  // REG-666: la miniatura apre la mappa grande centrata qui. Se la mappa è
  // già aperta sotto questo foglio ci si torna; se no la si apre al suo posto.
  const openMap = useCallback(() => {
    if (!sel) return;
    Haptics.selectionAsync().catch(() => undefined);
    if (hotspotMapStore.mounted()) {
      hotspotMapStore.focus(sel.key);
      router.back();
    } else {
      hotspotMapStore.focus(sel.key);
      router.replace(MAP_ROUTE as never);
    }
  }, [router, sel]);

  if (!sel || !hotspot) {
    return (
      <FormSheet testID="hotspot-sheet">
        <Text style={s.title} accessibilityRole="header">Punto critico</Text>
        <Text style={s.lead}>{error ?? 'Punto non disponibile.'}</Text>
      </FormSheet>
    );
  }

  const where = [hotspot.street, HOTSPOT_PERIODS.find((p) => p.value === sel.period)?.long].filter(Boolean).join(' · ');

  return (
    <FormSheet testID="hotspot-sheet">
      {/* v2 (12/12/2026): la testa del foglio «Segnalazione» (nome, dove, icona 3D a destra), poi la mappa e i numeri come il «Percorso». */}
      <View style={s.head}>
        <View style={s.headTexts}>
          <Text style={s.title} accessibilityRole="header" numberOfLines={2}>{hotspot.label}</Text>
          {where ? <Text style={s.lead} numberOfLines={2}>{where}</Text> : null}
        </View>
        <ThumbArt source={markerArt(hotspot.kind)} />
      </View>
      <HotspotMiniMap hotspot={hotspot} onPress={openMap} />
      <Text style={s.section}>In tutta l&apos;autoscuola</Text>
      <StatBox
        style={s.stats}
        items={[
          { value: String(hotspot.errors), label: 'Errori' },
          { value: String(hotspot.students), label: 'Allievi' },
          { value: String(hotspot.sessions), label: 'Guide' },
        ]}
      />

      {hotspot.examRoutes.length ? (
        <Text style={s.exam}>
          Sul percorso d&apos;esame {hotspot.examRoutes.map((r) => `«${r.name}»`).join(', ')}
        </Text>
      ) : null}

      {detail ? (
        <Animated.View entering={ROAD_FADE_IN} testID="hotspot-sheet-detail">
          <DetailBody detail={detail} opening={opening} onOpenSession={openSession} />
        </Animated.View>
      ) : error ? (
        <Text style={[s.lead, s.gap]}>{error}</Text>
      ) : (
        <SkeletonPulse style={s.skWrap}>
          <View testID="hotspot-sheet-skeleton">
            <Bone w="52%" h={17} />
            {[0, 1].map((i) => (
              <View key={i} style={s.skRow}>
                <Bone w={ab(48)} h={ab(48)} r={ab(24)} />
                <Bone w="45%" h={14} />
              </View>
            ))}
          </View>
        </SkeletonPulse>
      )}
    </FormSheet>
  );
}

/**
 * Dov'è il punto (QA 30/10: «non si vede dov'è»): una mappa sola, ferma, sul
 * punto e le strade intorno. Tocco o «espandi» = mappa grande navigabile.
 */
const HotspotMiniMap = React.memo(function HotspotMiniMap({ hotspot, onPress }: { hotspot: RoadHotspot; onPress: () => void }) {
  const region = useMemo(
    () => ({ latitude: hotspot.lat, longitude: hotspot.lng, latitudeDelta: 0.0055, longitudeDelta: 0.0055 }),
    [hotspot.lat, hotspot.lng],
  );
  const coordinate = useMemo(() => ({ latitude: hotspot.lat, longitude: hotspot.lng }), [hotspot.lat, hotspot.lng]);
  // Piano 002: MapLibre (tavola 49 A) col solo disco nero, nessuna scritta; senza modulo nativo la mappa di prima.
  const vector = hasMapLibre();
  const [initial] = useState(() => ({ center: { lat: hotspot.lat, lng: hotspot.lng }, zoom: 15.5 }));
  const pins = useMemo(
    () => [{ id: 'h', lat: hotspot.lat, lng: hotspot.lng, node: <HomeHotspotDisc kind={hotspot.kind} selected /> }],
    [hotspot.lat, hotspot.lng, hotspot.kind],
  );
  return (
    <Pressable onPress={onPress} style={s.mini} accessibilityRole="button" accessibilityLabel="Apri sulla mappa" testID="hotspot-sheet-map">
      <View style={s.miniClip} pointerEvents="none">
        {vector ? (
          <RoadVectorMap initial={initial} pins={pins} />
        ) : (
        <MapView
          style={StyleSheet.absoluteFill}
          initialRegion={region}
          mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
          customMapStyle={ANDROID_DAY_STYLE}
          showsPointsOfInterests={false}
          showsBuildings={false}
          showsCompass={false}
          showsScale={false}
          toolbarEnabled={false}
          scrollEnabled={false}
          zoomEnabled={false}
          rotateEnabled={false}
          pitchEnabled={false}
          liteMode={Platform.OS === 'android'}
          userInterfaceStyle="light"
        >
          <HotspotPin coordinate={coordinate} kind={hotspot.kind} name={hotspot.label} errors={hotspot.errors} size={44} selected />
        </MapView>
        )}
      </View>
      <View style={s.miniExpand} pointerEvents="none">
        <Ionicons name="expand-outline" size={17} color={V2.ink} />
      </View>
    </Pressable>
  );
});

const DetailBody = React.memo(function DetailBody({
  detail,
  opening,
  onOpenSession,
}: {
  detail: RoadHotspotDetail;
  opening: string | null;
  onOpenSession: (id: string) => void;
}) {
  const students = detail.students.slice(0, MAX_STUDENTS);
  const moreStudents = detail.students.length - students.length;
  const sessions = detail.sessions.slice(0, MAX_SESSIONS);
  const moreSessions = detail.sessions.length - sessions.length;

  if (!detail.sessions.length) {
    return (
      <Text style={[s.lead, s.gap]}>
        {detail.hiddenSessions
          ? 'Qui sbagliano allievi di altri istruttori: nessuna delle tue guide ha questo errore in questo punto.'
          : 'Nessuna delle tue guide ha questo errore in questo punto.'}
      </Text>
    );
  }

  return (
    <View>
      <Text style={s.section}>
        {moreStudents > 0 ? `I tuoi allievi che ci sbagliano · ${detail.students.length}` : 'I tuoi allievi che ci sbagliano'}
      </Text>
      {students.map((st) => (
        <PersonRowV2 key={st.id} id={st.id} name={st.name ?? 'Allievo'} detail={errorsLabel(st.errors)} testID="hotspot-sheet-student" />
      ))}

      <Text style={s.section}>{moreSessions > 0 ? `Le tue guide · ${detail.sessions.length}` : 'Le tue guide'}</Text>
      <ListSection flush first detail>
        {sessions.map((g) => (
          <ListRow
            key={g.id}
            label={g.student?.name ?? 'Allievo'}
            subtitle={`${dayLabel(g.startedAt)} · ${formatHm(g.startedAt)} · ${errorsLabel(g.errors)} qui`}
            trailing={opening === g.id ? <LoadingDots color={V2.ink} /> : undefined}
            chevron={opening !== g.id}
            onPress={() => onOpenSession(g.id)}
            testID="hotspot-sheet-session"
          />
        ))}
        {detail.hiddenSessions ? (
          // Le guide dei colleghi non si aprono: una riga che le conta, senza freccia.
          <ListRow
            label="Guide dei colleghi"
            subtitle={`${detail.hiddenSessions} con lo stesso errore qui`}
            testID="hotspot-sheet-colleagues"
          />
        ) : null}
      </ListSection>
    </View>
  );
});

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: ab(16) },
  headTexts: { flex: 1, minWidth: 0 },
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.callout, marginTop: ab(4) },
  gap: { marginTop: ab(24) },
  stats: { marginTop: ab(16) },
  mini: { height: ab(200), marginTop: ab(24) },
  miniClip: { ...StyleSheet.absoluteFillObject, borderRadius: V2_RADIUS, overflow: 'hidden', backgroundColor: V2.fill },
  // Tasto «espandi» della mappa di un annuncio Airbnb: cerchio bianco 32 in alto a destra.
  miniExpand: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: [{ offsetX: 0, offsetY: 2, blurRadius: 8, spreadDistance: 0, color: 'rgba(0,0,0,0.16)' }],
  },
  exam: { ...V2_TYPE.bodyStrong, marginTop: ab(16) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(32), marginBottom: ab(4) },
  skWrap: { marginTop: ab(32) },
  skRow: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(10) },
});
