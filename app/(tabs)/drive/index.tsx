import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { InteractionManager, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';

import { regloApi } from '../../../src/services/regloApi';
import type { RoadFreeOptions, RoadHotspot, RoadLesson, RoadRecentSession } from '../../../src/types/regloApi';
import { prefetchLessonPlan, prefetchPlan, setPlanOrigin } from '../../../src/road/planStore';
import { HeatHalo, HotspotPin, RoadCarMarker } from '../../../src/components/road/RoadMapParts';
import { Bone, Button, Face, IconButton, SkeletonPulse } from '../../../src/components/v2';
import { RouteThumbV2, ThumbArt, ThumbRow } from '../../../src/components/road/RoadRowsV2';
import { pagellinoPrompt } from '../../../src/road/pagellinoPrompt';
import { headquartersPrompt } from '../../../src/road/headquartersPrompt';
import { returnToRoad } from '../../../src/road/miniStore';
import { AVVIO_ALLIEVO_ROUTE, avvioStore } from '../../../src/road/avvioFlow';
import { prefetchRoadFaces, ROAD_FREE_SHEET_ROUTE, roadFreePreselect, roadFreeStore } from '../../../src/road/freeStartStore';
import { lessonStudentName, useRoadSelector } from '../../../src/road/roadStore';
import { dayLabel, formatHm, formatKm, formatRange } from '../../../src/road/format';
import { openRoadPagellino } from '../../../src/road/pagellino';
import { openRoadPercorso } from '../../../src/road/openRoadPercorso';
import {
  DEFAULT_HOTSPOT_PERIOD,
  hotspotSheetStore,
  hotspotsStore,
  useHotspotsVersion,
  warmRoadHotspots,
} from '../../../src/road/hotspotsStore';
import { markerArt, ROAD_ASSETS } from '../../../src/road/markerArt';
import { InboxBellButton } from '../../../src/components/InboxBellButton';
import { CLAY_SHADOW } from '../../../src/theme';
import { V2, V2_CTA_HEIGHT, V2_GUTTER, V2_RADIUS_HERO, V2_TYPE, ab } from '../../../src/theme/v2';
import { StretchyCover, StretchySpacer, stretchyPanel, useStretchyCover, COVER_OVERLAP } from '../../../src/components/clay/StretchyCover';
import { ClayNavBar, NAV_BAR_H } from '../../../src/components/ClayLargeTitle';
import { ROAD_FADE_IN, ROAD_FADE_OUT } from '../../../src/road/motion';
import { useTabBarOverlap } from '../../../src/components/tabBarSpace';
import { ANDROID_DAY_STYLE } from '../../../src/road/night';

/** Dopo quanto, a app ferma, si monta la schermata (mappa) in sottofondo. */
const ROAD_WARM_DELAY_MS = 1500;
const FALLBACK = { latitude: 45.0703, longitude: 7.6869 };
/** Punti critici sulla copertina: posti fissi (crash AIRMap se i figli cambiano). */
const COVER_HOTSPOTS = 5;
/** Righe dei punti critici nella home: i primi 3, poi «Vedi tutti». */
const HOME_HOTSPOTS = 3;
const HOTSPOT_SHEET_ROUTE = '/(tabs)/drive/punto-critico';
const HOTSPOTS_ROUTE = '/(tabs)/drive/punti-critici';

/** Stesse opzioni = niente ridisegno (la risposta arriva identica quasi sempre). */
const sameOptions = (a: RoadFreeOptions | null, b: RoadFreeOptions | null) =>
  a === b || (!!a && !!b && JSON.stringify(a) === JSON.stringify(b));

/** «Oggi 3 guide · la prossima alle 15:00»: lo stato del giorno in una riga. */
function dayLine(options: RoadFreeOptions | null, current: RoadLesson | null): string {
  if (!options) return ' ';
  const n = options.todayCount;
  const guide = n === 0 ? 'Nessuna guida in agenda oggi' : n === 1 ? 'Oggi 1 guida' : `Oggi ${n} guide`;
  if (current) return guide;
  const next = options.nextLesson?.startsAt ?? options.nextLessonAt;
  if (next) return `${guide} · la prossima alle ${formatHm(next)}`;
  return n === 0 ? guide : `${guide} · libero per il resto della giornata`;
}

/**
 * REG-661 (piano 005) — Home Road GENERICA: la Road dell'autoscuola.
 *
 * Copertina elastica in alto (mappa con sede, la tua posizione e gli aloni dei
 * punti critici dell'autoscuola) e sopra il foglio: «Road» con lo stato del
 * giorno, una sola CTA nera (Avvia guida / Entra in Road sulla guida di adesso
 * / Torna in Road), i primi punti critici e le tue ultime guide. Nessun
 * allievo selezionato: l'allievo si sceglie nel flusso di avvio.
 *
 * Fluidità (§15): sezioni in `memo`, copertina guidata da transform sul thread
 * UI, mappa montata una volta con posti fissi, dati scaldati prima del tocco.
 */
export default function RoadTab() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const barOverlap = useTabBarOverlap();
  const { height } = useWindowDimensions();
  const roadPhase = useRoadSelector((st) => st.phase);
  const roadSession = useRoadSelector((st) => st.session);
  // Montata in anticipo (tab `lazy: false`): finché non la si apre, la
  // schermata vera (mappa compresa) aspetta che l'app sia a riposo.
  const focused = useIsFocused();
  const [armed, setArmed] = useState(focused);
  useEffect(() => {
    if (armed) return;
    if (focused) {
      setArmed(true);
      return;
    }
    let t: ReturnType<typeof setTimeout> | null = null;
    const task = InteractionManager.runAfterInteractions(() => {
      t = setTimeout(() => setArmed(true), ROAD_WARM_DELAY_MS);
    });
    return () => {
      task.cancel();
      if (t) clearTimeout(t);
    };
  }, [armed, focused]);

  const [pos, setPos] = useState<{ latitude: number; longitude: number } | null>(null);
  const [options, setOptionsRaw] = useState<RoadFreeOptions | null>(() => roadFreeStore.get());
  const setOptions = useCallback((next: RoadFreeOptions | null) => {
    setOptionsRaw((prev) => (sameOptions(prev, next) ? prev : next));
  }, []);
  useEffect(
    () =>
      roadFreeStore.subscribe(() => {
        const next = roadFreeStore.get();
        if (next) setOptionsRaw((prev) => prev ?? next);
      }),
    [],
  );
  // REG-694: errore = solo un flag. Il messaggio grezzo del server non va a
  // schermo: la riga dice cosa succede, «Riprova» e «Avvia guida» restano.
  const [error, setError] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await regloApi.getRoadFreeOptions();
      if (!sameOptions(roadFreeStore.get(), next)) {
        roadFreeStore.set(next);
        prefetchRoadFaces(next);
      }
      setOptions(next);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setRetrying(false);
    }
  }, [setOptions]);
  const retry = useCallback(() => {
    Haptics.selectionAsync().catch(() => undefined);
    setRetrying(true);
    void load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      const task = InteractionManager.runAfterInteractions(() => {
        void load();
        warmRoadHotspots();
      });
      return () => task.cancel();
    }, [load]),
  );

  // Dove sei: solo se il permesso c'è già (lo chiede «Parti», non la tab).
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (!perm.granted) return;
        const last = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 });
        if (!alive || !last) return;
        setPlanOrigin({ lat: last.coords.latitude, lng: last.coords.longitude });
        setPos({ latitude: last.coords.latitude, longitude: last.coords.longitude });
      } catch {
        // la mappa resta sulla sede e sui punti critici
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const hq = options?.headquarters ?? null;
  const inRoad = roadPhase !== 'idle' && !!roadSession;
  const current = options?.currentLesson ?? null;

  // Giri pronti prima del tocco (fogli di avvio): guida di adesso e suggeriti.
  const defaultDuration = options?.defaultDuration ?? 60;
  const suggestedIds = (options?.suggestions ?? []).slice(0, 3).map((f) => f.id).join(',');
  useEffect(() => {
    if (!options || inRoad) return;
    const task = InteractionManager.runAfterInteractions(() => {
      if (current) prefetchLessonPlan(current);
      for (const id of suggestedIds ? suggestedIds.split(',') : []) prefetchPlan(id, defaultDuration);
    });
    return () => task.cancel();
  }, [options, inRoad, current, suggestedIds, defaultDuration]);

  const recent = options?.recentSessions ?? null;
  // Guida finita col pagellino ancora vuoto: si apre da solo «Appena finita»,
  // una volta per guida (ricordato sul telefono, R1); poi resta la riga in
  // «Le tue ultime guide».
  const toClose = options?.toClose ?? null;
  // REG-829: il promemoria vale anche per una guida senza percorso (non in lista: arriva in `toClose.session`).
  const toCloseId = toClose ? toClose.session?.id ?? recent?.find((r) => r.id === toClose.sessionId)?.id ?? null : null;
  useFocusEffect(
    useCallback(() => {
      if (!toCloseId || inRoad) return;
      let cancelled = false;
      let t: ReturnType<typeof setTimeout> | undefined;
      pagellinoPrompt.ready().then(() => {
        if (cancelled || !pagellinoPrompt.shouldShow(toCloseId)) return;
        t = setTimeout(() => {
          pagellinoPrompt.markShown(toCloseId);
          router.push('/(tabs)/drive/appena-finita');
        }, 450);
      });
      return () => {
        cancelled = true;
        if (t) clearTimeout(t);
      };
    }, [toCloseId, inRoad, router]),
  );

  // REG-658: sede senza indirizzo → avviso, una volta per avvio, mai sopra «Appena finita».
  const navigation = useNavigation();
  const hqMissing = options != null && options.headquarters === null;
  useFocusEffect(
    useCallback(() => {
      const pagellinoPending = !!toCloseId && pagellinoPrompt.shouldShow(toCloseId);
      if (!hqMissing || inRoad || pagellinoPending || !headquartersPrompt.shouldShow()) return;
      const t = setTimeout(() => {
        if (!navigation.isFocused() || pagellinoPrompt.shownRecently()) return;
        headquartersPrompt.markShown();
        router.push('/(tabs)/drive/sede-mancante');
      }, 600);
      return () => clearTimeout(t);
    }, [hqMissing, inRoad, toCloseId, router, navigation]),
  );

  const openStart = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    roadFreePreselect.set(null);
    router.push(ROAD_FREE_SHEET_ROUTE);
  }, [router]);

  // Punti critici dell'autoscuola (store scaldato): copertina e righe.
  useHotspotsVersion();
  const hotspotData = hotspotsStore.list(DEFAULT_HOTSPOT_PERIOD);
  const hotspots = hotspotData?.hotspots ?? null;

  // REG-666: la copertina si tocca (o «espandi») e apre la mappa dei punti critici.
  const openHotspotsMap = useCallback(() => {
    Haptics.selectionAsync().catch(() => undefined);
    router.push(HOTSPOTS_ROUTE as never);
  }, [router]);

  const coverBase = Math.round(height * 0.4);
  const stretch = useStretchyCover({ base: coverBase, viewportHeight: height, bottomInset: barOverlap });
  const bell = useMemo(() => <InboxBellButton />, []);

  if (!armed) return <View style={s.root} />;

  const panelKey = !options && !inRoad ? (error && !retrying ? 'err' : 'load') : inRoad ? 'inroad' : current ? 'agenda' : 'free';

  return (
    <View style={s.root}>
      <StretchyCover style={stretch.coverStyle} testID="road-cover">
        <RoadHomeMap topInset={insets.top} pos={pos} hq={hq} hotspots={hotspots} carColor={null} />
      </StretchyCover>

      <Animated.ScrollView
        style={StyleSheet.absoluteFill}
        onScroll={stretch.onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: barOverlap }}
        showsVerticalScrollIndicator={false}
        testID="road-tab"
      >
        <Pressable onPress={hotspots?.length ? openHotspotsMap : undefined} testID="road-cover-tap">
          <StretchySpacer style={stretch.spacerStyle} />
          {hotspots?.length ? (
            <IconButton
              icon="expand-outline"
              onImage
              onPress={openHotspotsMap}
              label="Apri la mappa dei punti critici"
              style={s.expand}
              testID="road-cover-expand"
            />
          ) : null}
        </Pressable>
        <View style={[stretchyPanel, s.panel]} onLayout={stretch.onPanelLayout} testID="road-tab-panel">
          <Text style={s.title}>Road</Text>
          <Text style={s.sub} numberOfLines={1}>
            {inRoad ? 'Guida in corso' : panelKey === 'err' ? 'Guide di oggi non caricate' : dayLine(options, current)}
          </Text>

          {panelKey === 'load' ? (
            <Animated.View key="load" exiting={ROAD_FADE_OUT} testID="road-tab-skeleton">
              <SkeletonPulse>
                <Bone w="100%" h={V2_CTA_HEIGHT} r={12} style={s.cta} />
              </SkeletonPulse>
            </Animated.View>
          ) : panelKey === 'err' ? (
            // Si parte lo stesso: il foglio «Avvia guida» carica da sé allievi e auto.
            <Animated.View key="err" entering={ROAD_FADE_IN} exiting={ROAD_FADE_OUT} testID="road-tab-error">
              <Button label="Avvia guida" onPress={openStart} style={s.cta} testID="road-tab-start" />
              <Button label="Riprova" variant="secondary" onPress={retry} style={s.ctaGap} testID="road-tab-retry" />
            </Animated.View>
          ) : panelKey === 'inroad' ? (
            <Animated.View key="inroad" entering={ROAD_FADE_IN} exiting={ROAD_FADE_OUT}>
              <View style={s.lessonCard}>
                <ThumbRow
                  leading={<Face userId={roadSession?.lesson.student?.id} name={lessonStudentName(roadSession?.lesson)} size={ab(48)} />}
                  title={lessonStudentName(roadSession?.lesson)}
                  subtitle="Guida in corso"
                />
              </View>
              <Button label="Torna in Road" onPress={returnToRoad} style={s.ctaGap} testID="road-tab-back" />
            </Animated.View>
          ) : panelKey === 'agenda' && current ? (
            <Animated.View key="agenda" entering={ROAD_FADE_IN} exiting={ROAD_FADE_OUT} testID="road-tab-agenda">
              <AgendaNow lesson={current} onOther={openStart} />
            </Animated.View>
          ) : (
            <Animated.View key="free" entering={ROAD_FADE_IN} exiting={ROAD_FADE_OUT} testID="road-tab-free">
              <Button label="Avvia guida" onPress={openStart} style={s.cta} testID="road-tab-start" />
            </Animated.View>
          )}

          {!inRoad && options ? <HotspotsSection hotspots={hotspots} loaded={!!hotspotData} /> : null}

          {recent?.length && !inRoad ? (
            <Animated.View entering={ROAD_FADE_IN} exiting={ROAD_FADE_OUT}>
              <RecentSection recent={recent} toCloseId={toCloseId} />
            </Animated.View>
          ) : null}
        </View>
      </Animated.ScrollView>

      {/* Barra a titolo grande: trasparente sulla copertina, bianca col titolo
          quando il foglio ci arriva sotto. La campanella resta sempre a portata. */}
      <ClayNavBar
        title="Road"
        scrollY={stretch.scrollY}
        overlay={stretch.coverHeight - COVER_OVERLAP - (insets.top + NAV_BAR_H) + 30}
        actions={bell}
      />
    </View>
  );
}

/** Guida in agenda adesso: chi, quando, «Entra in Road» e l'alternativa. */
const AgendaNow = React.memo(function AgendaNow({ lesson, onOther }: { lesson: RoadLesson; onOther: () => void }) {
  const router = useRouter();
  const vehicle = lesson.vehicle ? [lesson.vehicle.name, lesson.vehicle.plate].filter(Boolean).join(' · ') : null;
  return (
    <>
      <View style={s.lessonCard}>
        <ThumbRow
          leading={<Face userId={lesson.student?.id} name={lessonStudentName(lesson)} size={ab(48)} />}
          title={lessonStudentName(lesson)}
          subtitle={['In agenda adesso', formatRange(lesson.startsAt, lesson.endsAt), vehicle].filter(Boolean).join(' · ')}
        />
      </View>
      <Button
        label="Entra in Road"
        onPress={() => {
          // REG-662: prima il foglio «<Nome> su Road» (briefing, giro), poi si entra.
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
          avvioStore.set({ studentId: lesson.student?.id ?? null, lesson });
          router.push(AVVIO_ALLIEVO_ROUTE as never);
        }}
        style={s.ctaGap}
        testID="road-tab-enter"
      />
      <Button label="Avvia un'altra guida" variant="secondary" onPress={onOther} style={s.ctaGap} testID="road-tab-other" />
    </>
  );
});

/** I primi punti critici dell'autoscuola e «Vedi tutti». Nessun fetch al tocco. */
const HotspotsSection = React.memo(function HotspotsSection({
  hotspots,
  loaded,
}: {
  hotspots: RoadHotspot[] | null;
  loaded: boolean;
}) {
  const router = useRouter();
  const openAll = useCallback(() => {
    Haptics.selectionAsync().catch(() => undefined);
    router.push(HOTSPOTS_ROUTE as never);
  }, [router]);
  const openOne = useCallback(
    (h: RoadHotspot) => {
      Haptics.selectionAsync().catch(() => undefined);
      hotspotSheetStore.set({ key: h.key, period: DEFAULT_HOTSPOT_PERIOD });
      router.push(HOTSPOT_SHEET_ROUTE as never);
    },
    [router],
  );
  const top = hotspots?.slice(0, HOME_HOTSPOTS) ?? [];
  return (
    <View style={s.section} testID="road-tab-hotspots">
      <Text style={s.sectionTitle}>Punti critici</Text>
      {top.length ? (
        top.map((h) => (
          <ThumbRow
            key={h.key}
            leading={<ThumbArt source={markerArt(h.kind)} />}
            title={h.label}
            subtitle={[h.street, h.examRoutes.length ? "sul percorso d'esame" : null].filter(Boolean).join(' · ') || `${h.students} allievi`}
            aside={String(h.errors)}
            onPress={() => openOne(h)}
            testID="road-tab-hotspot-row"
          />
        ))
      ) : (
        <ThumbRow
          leading={<ThumbArt source={ROAD_ASSETS.road} />}
          title={loaded ? 'Ancora nessun punto critico' : 'Punti critici'}
          subtitle={loaded ? 'Compaiono dove gli allievi sbagliano più volte' : 'Dove gli allievi sbagliano più spesso'}
          onPress={openAll}
        />
      )}
      {top.length ? (
        <Button label="Mostra tutti" variant="secondary" size="medium" onPress={openAll} style={s.more} testID="road-tab-hotspots-all" />
      ) : null}
    </View>
  );
});

/** Le tue ultime guide: generali, ogni riga dice con chi. */
const RecentSection = React.memo(function RecentSection({
  recent,
  toCloseId,
}: {
  recent: RoadRecentSession[];
  toCloseId: string | null;
}) {
  const router = useRouter();
  return (
    <View style={s.section}>
      <Text style={s.sectionTitle}>Le tue ultime guide</Text>
      {recent.map((r) => {
        const todo = r.id === toCloseId;
        return (
          <ThumbRow
            key={r.id}
            leading={<RouteThumbV2 thumb={r.thumb} />}
            title={lessonStudentName(r.lesson)}
            subtitle={todo ? `${dayLabel(r.startedAt)} ${formatHm(r.lesson.startsAt)} · Pagellino da compilare` : sessionLine(r)}
            todo={todo}
            onPress={() =>
              todo
                ? openRoadPagellino(router, r.lesson, { showStayChip: false }, '/(tabs)/drive/pagellino')
                : openRoadPercorso(router, 'drive', r.appointmentId, null, { startedAt: r.startedAt, endedAt: r.endedAt })
            }
            testID="road-tab-recent"
          />
        );
      })}
    </View>
  );
});

/** «mar 10 nov 17:30 · 1,2 km · 3 da ripassare»: la guida in una riga grigia. */
function sessionLine(r: RoadRecentSession): string {
  const bad = r.markerBad ? `${r.markerBad} da ripassare` : null;
  const good = r.markerGood ? `${r.markerGood} ${r.markerGood === 1 ? 'fatta bene' : 'fatte bene'}` : null;
  return [`${dayLabel(r.startedAt)} ${formatHm(r.lesson.startsAt)}`, `${formatKm(r.distanceMeters)} km`, bad ?? good].filter(Boolean).join(' · ');
}

/** Distanza in km (equirettangolare: basta per dire «stessa zona»). */
/** Copertina: i punti entro questa distanza dal più segnalato (REG-666). */
const COVER_ZONE_KM = 4;
function kmBetween(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const x = (b.longitude - a.longitude) * Math.cos(((a.latitude + b.latitude) / 2) * (Math.PI / 180));
  const y = b.latitude - a.latitude;
  return Math.sqrt(x * x + y * y) * 111.32;
}

/** Regione che contiene i punti, con un minimo (un punto solo = la sua zona). */
function regionFor(pts: Array<{ latitude: number; longitude: number }>) {
  if (!pts.length) return null;
  const lats = pts.map((p) => p.latitude);
  const lngs = pts.map((p) => p.longitude);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  return {
    latitude: (minLat + maxLat) / 2 - Math.max(maxLat - minLat, 0.006) * 0.12,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max((maxLat - minLat) * 1.8, 0.012),
    longitudeDelta: Math.max((maxLng - minLng) * 1.8, 0.012),
  };
}

/**
 * Copertina: sede, la tua posizione e gli aloni dei punti critici
 * dell'autoscuola (senza punti: sede e posizione). Non interattiva. Gli
 * aloni e i simboli stanno in posti FISSI sempre montati (react-native-maps
 * 1.20 in New Architecture crasha se i figli della mappa cambiano numero).
 */
const RoadHomeMap = React.memo(function RoadHomeMap({
  topInset,
  pos,
  hq,
  hotspots,
  carColor,
}: {
  topInset: number;
  pos: { latitude: number; longitude: number } | null;
  hq: { lat: number; lng: number } | null;
  hotspots: RoadHotspot[] | null;
  carColor: string | null;
}) {
  const mapRef = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const shown = useMemo(() => (hotspots ?? []).slice(0, COVER_HOTSPOTS), [hotspots]);
  const max = shown.reduce((m, h) => Math.max(m, h.errors), 0);
  const target = useMemo(() => {
    // REG-666 (QA 30/10: «copertina troppo lontana, pallini minuscoli»): si
    // inquadra la zona del punto più segnalato, cioè i punti entro 4 km da
    // lui; gli altri restano nella mappa grande. Senza punti: sede e posizione.
    const head = shown[0];
    const pts = head
      ? shown
          .map((h) => ({ latitude: h.lat, longitude: h.lng }))
          .filter((p) => kmBetween(p, { latitude: head.lat, longitude: head.lng }) <= COVER_ZONE_KM)
      : [];
    if (!pts.length && hq) pts.push({ latitude: hq.lat, longitude: hq.lng });
    if (!pts.length && pos) pts.push(pos);
    return regionFor(pts);
  }, [shown, hq, pos]);
  const [initialRegion] = useState(() => target ?? { ...FALLBACK, latitudeDelta: 0.04, longitudeDelta: 0.04 });
  const first = useRef(true);
  const targetKey = target ? `${target.latitude.toFixed(4)},${target.longitude.toFixed(4)},${target.latitudeDelta.toFixed(4)}` : '';
  useEffect(() => {
    if (!ready || !target) return;
    mapRef.current?.animateToRegion(target, first.current ? 0 : 260);
    first.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, targetKey]);
  const center = initialRegion;
  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      initialRegion={initialRegion}
      onMapReady={() => setReady(true)}
      // Logo «Maps» e «Legal» sopra il bordo arrotondato del foglio, mai sotto.
      mapPadding={{ top: topInset, right: 0, bottom: COVER_OVERLAP + 18, left: 10 }}
      mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
      customMapStyle={ANDROID_DAY_STYLE}
      showsPointsOfInterests={false}
      showsCompass={false}
      showsScale={false}
      showsTraffic={false}
      showsUserLocation={false}
      toolbarEnabled={false}
      scrollEnabled={false}
      zoomEnabled={false}
      rotateEnabled={false}
      pitchEnabled={false}
      userInterfaceStyle="light"
    >
      {Array.from({ length: COVER_HOTSPOTS }, (_, i) => {
        const h = shown[i];
        return (
          <HeatHalo
            key={`h${i}`}
            lat={h?.lat ?? center.latitude}
            lng={h?.lng ?? center.longitude}
            k={h && max ? h.errors / max : 0}
            hidden={!h}
          />
        );
      })}
      {Array.from({ length: COVER_HOTSPOTS }, (_, i) => {
        const h = shown[i];
        return (
          <HotspotPin
            key={`p${i}`}
            coordinate={{ latitude: h?.lat ?? center.latitude, longitude: h?.lng ?? center.longitude }}
            kind={h?.kind ?? 'altro'}
            name={h?.label ?? ''}
            errors={h?.errors ?? 0}
            size={46}
            hidden={!h}
          />
        );
      })}
      {pos ? <RoadCarMarker coordinate={pos} rotation={0} color={carColor} /> : null}
      {hq ? <HqMarker lat={hq.lat} lng={hq.lng} /> : null}
    </MapView>
  );
});

/** Sede: punto nero in un cerchio bianco in rilievo + «Sede». */
const HqMarker = React.memo(function HqMarker({ lat, lng }: { lat: number; lng: number }) {
  const [ready, setReady] = useState(false);
  const coordinate = useMemo(() => ({ latitude: lat, longitude: lng }), [lat, lng]);
  return (
    <Marker coordinate={coordinate} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={!ready} zIndex={3}>
      <View style={s.hq} onLayout={() => setReady(true)}>
        <View style={[s.hqIc, CLAY_SHADOW.raiseSm]}>
          <View style={s.hqDot} />
        </View>
        <Text style={s.hqTx}>Sede</Text>
      </View>
    </Marker>
  );
});

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  // Il foglio sopra la foto di un annuncio Airbnb: raggio 24, margine 24.
  panel: { paddingTop: ab(28), paddingHorizontal: V2_GUTTER, paddingBottom: ab(28), borderTopLeftRadius: V2_RADIUS_HERO, borderTopRightRadius: V2_RADIUS_HERO },
  title: { ...V2_TYPE.title },
  sub: { ...V2_TYPE.callout, marginTop: ab(4) },
  cta: { marginTop: ab(24) },
  ctaGap: { marginTop: ab(12) },
  lessonCard: { marginTop: ab(16) },
  section: { marginTop: ab(40) },
  sectionTitle: { ...V2_TYPE.sectionTitle, marginBottom: ab(8) },
  more: { marginTop: ab(16) },
  // «Espandi» sulla copertina, in basso a destra sopra il bordo del foglio.
  expand: { position: 'absolute', right: 16, bottom: 16 },
  hq: { alignItems: 'center', gap: 4 },
  hqIc: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  hqDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: V2.ink },
  hqTx: {
    fontSize: 12.5,
    fontWeight: '600',
    color: V2.ink,
    textShadowColor: 'rgba(255,255,255,0.95)',
    textShadowRadius: 3,
    textShadowOffset: { width: 0, height: 0 },
  },
});
