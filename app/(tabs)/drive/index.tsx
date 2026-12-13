import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, InteractionManager, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import MapView, { Marker, Polygon } from 'react-native-maps';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';

import { regloApi } from '../../../src/services/regloApi';
import type { RoadFreeOptions, RoadHotspot, RoadLesson, RoadRecentSession } from '../../../src/types/regloApi';
import { prefetchLessonPlan, prefetchPlan, setPlanOrigin } from '../../../src/road/planStore';
import { HomeHotspotDisc, HomeHotspotPin, MeDot, MeDotView } from '../../../src/components/road/RoadMapParts';
import { RoadVectorMap, type RoadVectorMapRef, type RoadVectorPin } from '../../../src/components/road/RoadVectorMap';
import { hasMapLibre } from '../../../src/road/maplibre';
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
import { V2, V2_GUTTER, V2_RADIUS_HERO, V2_SHADOW, V2_TYPE, ab } from '../../../src/theme/v2';
import { StretchyCover, StretchySpacer, stretchyPanel, useStretchyCover, COVER_OVERLAP } from '../../../src/components/clay/StretchyCover';
import { ClayNavBar, NAV_BAR_H } from '../../../src/components/ClayLargeTitle';
import { ROAD_FADE_IN, ROAD_FADE_OUT } from '../../../src/road/motion';
import { useTabBarOverlap } from '../../../src/components/tabBarSpace';
import { ANDROID_MUTED_STYLE } from '../../../src/road/night';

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

/** Titolo della card di oggi (tavola 46 A): quante guide ci sono in agenda. */
function dayTitle(options: RoadFreeOptions | null): string {
  const n = options?.todayCount ?? 0;
  return n === 0 ? 'Nessuna guida in agenda' : n === 1 ? '1 guida in agenda' : `${n} guide in agenda`;
}

/** Sotto il titolo: la prossima, oppure cosa succede se parti adesso. */
function daySub(options: RoadFreeOptions | null): string {
  const n = options?.todayCount ?? 0;
  const next = options?.nextLesson?.startsAt ?? options?.nextLessonAt;
  if (next) return `La prossima alle ${formatHm(next)}`;
  return n === 0 ? 'Allievo e auto li scegli alla partenza' : 'Libero per il resto della giornata';
}

/** «Via Roma · 6 errori di 4 allievi»: il numero ha sempre il suo nome. */
function hotspotLine(h: RoadHotspot): string {
  const errors = `${h.errors} ${h.errors === 1 ? 'errore' : 'errori'} di ${h.students} ${h.students === 1 ? 'allievo' : 'allievi'}`;
  return [h.street, errors, h.examRoutes.length ? "sul percorso d'esame" : null].filter(Boolean).join(' · ');
}

/**
 * REG-661 (piano 005) — Home Road GENERICA: la Road dell'autoscuola.
 *
 * Copertina elastica in alto (mappa con sede, «sei qui» lime e i pin dei punti
 * critici dell'autoscuola) e sopra il foglio fisso con la maniglia. v2
 * (13/12/2026, tavola 46 A, come il foglio del viaggio di Airbnb): «Oggi»
 * centrato, UNA card protagonista (lo stato del giorno con la sua CTA nera:
 * Avvia guida / Entra in Road / Torna in Road), poi i punti critici in righe
 * da 48 con «N errori di M allievi», «Mostra tutti e N» bordato e le tue
 * ultime guide. Niente aloni colorati sulla mappa: il più segnalato è il pin
 * nero col nome sotto. L'allievo si sceglie nel flusso di avvio.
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

  // v2 (13/12, Tiziano «la mappa è una striscia»): come i Viaggi di Airbnb il foglio parte a metà schermo e la mappa respira.
  const coverBase = Math.round(height * 0.56);
  const stretch = useStretchyCover({ base: coverBase, viewportHeight: height, bottomInset: barOverlap });
  const bell = useMemo(() => <InboxBellButton />, []);

  if (!armed) return <View style={s.root} />;

  const panelKey = !options && !inRoad ? (error && !retrying ? 'err' : 'load') : inRoad ? 'inroad' : current ? 'agenda' : 'free';

  return (
    <View style={s.root}>
      <StretchyCover style={stretch.coverStyle} testID="road-cover">
        <RoadHomeMap topInset={insets.top} pos={pos} hq={hq} hotspots={hotspots} />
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
          {/* Foglio fisso sopra la mappa (come il viaggio di Airbnb): la maniglia dice che si tira su. */}
          <View style={s.grab} />
          <Text style={s.title} accessibilityRole="header">
            Oggi
          </Text>

          {panelKey === 'load' ? (
            <Animated.View key="load" exiting={ROAD_FADE_OUT} testID="road-tab-skeleton">
              <SkeletonPulse>
                <Bone w="100%" h={ab(148)} r={16} style={s.cardGap} />
              </SkeletonPulse>
            </Animated.View>
          ) : panelKey === 'err' ? (
            // Si parte lo stesso: il foglio «Avvia guida» carica da sé allievi e auto.
            <Animated.View key="err" entering={ROAD_FADE_IN} exiting={ROAD_FADE_OUT} testID="road-tab-error">
              <TodayCard
                leading={<CardArt />}
                title="Guide di oggi non caricate"
                subtitle="Puoi partire lo stesso"
                cta={<Button label="Avvia guida" onPress={openStart} style={s.cardCta} testID="road-tab-start" />}
              />
              <Button label="Riprova" variant="secondary" onPress={retry} style={s.ctaGap} testID="road-tab-retry" />
            </Animated.View>
          ) : panelKey === 'inroad' ? (
            <Animated.View key="inroad" entering={ROAD_FADE_IN} exiting={ROAD_FADE_OUT}>
              <TodayCard
                leading={<Face userId={roadSession?.lesson.student?.id} name={lessonStudentName(roadSession?.lesson)} size={ab(64)} />}
                title={lessonStudentName(roadSession?.lesson)}
                subtitle="Guida in corso"
                cta={<Button label="Torna in Road" onPress={returnToRoad} style={s.cardCta} testID="road-tab-back" />}
              />
            </Animated.View>
          ) : panelKey === 'agenda' && current ? (
            <Animated.View key="agenda" entering={ROAD_FADE_IN} exiting={ROAD_FADE_OUT} testID="road-tab-agenda">
              <AgendaNow lesson={current} onOther={openStart} />
            </Animated.View>
          ) : (
            <Animated.View key="free" entering={ROAD_FADE_IN} exiting={ROAD_FADE_OUT} testID="road-tab-free">
              <TodayCard
                leading={<CardArt />}
                title={dayTitle(options)}
                subtitle={daySub(options)}
                cta={<Button label="Avvia guida" onPress={openStart} style={s.cardCta} testID="road-tab-start" />}
              />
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
      <TodayCard
        leading={<Face userId={lesson.student?.id} name={lessonStudentName(lesson)} size={ab(64)} />}
        title={lessonStudentName(lesson)}
        subtitle={['In agenda adesso', formatRange(lesson.startsAt, lesson.endsAt), vehicle].filter(Boolean).join(' · ')}
        cta={
          <Button
            label="Entra in Road"
            onPress={() => {
              // REG-662: prima il foglio «<Nome> su Road» (briefing, giro), poi si entra.
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
              avvioStore.set({ studentId: lesson.student?.id ?? null, lesson });
              router.push(AVVIO_ALLIEVO_ROUTE as never);
            }}
            style={s.cardCta}
            testID="road-tab-enter"
          />
        }
      />
      <Button label="Avvia un'altra guida" variant="secondary" onPress={onOther} style={s.ctaGap} testID="road-tab-other" />
    </>
  );
});

/**
 * La card protagonista della home (tavola 46 A), come la card del viaggio nel
 * foglio di Airbnb: bianca raggio 16 con l'ombra delle card, miniatura 64 a
 * sinistra, titolo 18/600 e il grigio 14 sotto, la CTA nera dentro.
 */
function TodayCard({ leading, title, subtitle, cta }: { leading: React.ReactNode; title: string; subtitle: string; cta: React.ReactNode }) {
  return (
    <View style={s.card} testID="road-tab-today">
      <View style={s.cardHead}>
        {leading}
        <View style={s.cardTexts}>
          <Text style={s.cardTitle} numberOfLines={2}>
            {title}
          </Text>
          <Text style={s.cardSub} numberOfLines={2}>
            {subtitle}
          </Text>
        </View>
      </View>
      {cta}
    </View>
  );
}

/** Miniatura della card: l'icona 3D di Road su grigio tenue. */
function CardArt() {
  return (
    <View style={s.cardThumb}>
      <Image source={ROAD_ASSETS.road} style={s.cardImg} resizeMode="contain" />
    </View>
  );
}

/** I primi punti critici dell'autoscuola e «Mostra tutti e N». Nessun fetch al tocco. */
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
            leading={<ThumbArt source={markerArt(h.kind)} small />}
            title={h.label}
            subtitle={hotspotLine(h)}
            onPress={() => openOne(h)}
            testID="road-tab-hotspot-row"
          />
        ))
      ) : (
        <ThumbRow
          leading={<ThumbArt source={ROAD_ASSETS.road} small />}
          title={loaded ? 'Ancora nessun punto critico' : 'Punti critici'}
          subtitle={loaded ? 'Compaiono dove gli allievi sbagliano più volte' : 'Dove gli allievi sbagliano più spesso'}
          onPress={openAll}
        />
      )}
      {top.length ? (
        <Button
          label={(hotspots?.length ?? 0) > HOME_HOTSPOTS ? `Mostra tutti e ${hotspots?.length}` : 'Mostra sulla mappa'}
          variant="outline"
          onPress={openAll}
          style={s.more}
          testID="road-tab-hotspots-all"
        />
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

/**
 * Punti da inquadrare: quelli veri più due angoli che garantiscono un minimo
 * di ~600 m (un punto solo non diventa un primo piano di un incrocio).
 * v2 13/12 (Tiziano «troppo largo, mezza Torino»): stretto sui punti, col
 * margine dato da `edgePadding`, non più lo zoom da quartiere.
 */
const MIN_SPAN = 0.006;
function framePoints(pts: Array<{ latitude: number; longitude: number }>) {
  if (!pts.length) return null;
  const lats = pts.map((p) => p.latitude);
  const lngs = pts.map((p) => p.longitude);
  const cLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const cLng = (Math.min(...lngs) + Math.max(...lngs)) / 2;
  const h = MIN_SPAN / 2;
  return [...pts, { latitude: cLat - h, longitude: cLng - h }, { latitude: cLat + h, longitude: cLng + h }];
}

/** Rettangolo largo (Italia e dintorni) per il velo della copertina. */
const VEIL = [
  { latitude: 48, longitude: 5 },
  { latitude: 48, longitude: 20 },
  { latitude: 35, longitude: 20 },
  { latitude: 35, longitude: 5 },
];

/** Distanza minima in pt fra due pin sulla copertina: sotto, resta solo il più segnalato. */
const PIN_GAP = 44;

type CoverProps = {
  topInset: number;
  pos: { latitude: number; longitude: number } | null;
  hq: { lat: number; lng: number } | null;
  hotspots: RoadHotspot[] | null;
};

/**
 * Piano 002 (13/12/2026, tavola 49 A): con il modulo nativo MapLibre la
 * copertina è la mappa vettoriale «pastello» (niente scritte, edifici,
 * viette); su un binario vecchio resta la mappa Apple/Google col velo bianco.
 */
const RoadHomeMap = React.memo(function RoadHomeMap(props: CoverProps) {
  return hasMapLibre() ? <RoadHomeVectorMap {...props} /> : <RoadHomeAppleMap {...props} />;
});

/** Punti mostrati sulla copertina e punti da inquadrare (zona del più segnalato, poi sede, poi posizione). */
function useCoverFrame(hotspots: RoadHotspot[] | null, hq: CoverProps['hq'], pos: CoverProps['pos']) {
  const shown = useMemo(() => (hotspots ?? []).slice(0, COVER_HOTSPOTS), [hotspots]);
  const pts = useMemo(() => {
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
    return pts;
  }, [shown, hq, pos]);
  const key = pts.map((p) => `${p.latitude.toFixed(4)},${p.longitude.toFixed(4)}`).join('|');
  return { shown, pts, key };
}

/**
 * Pin che si accavallano alla scala vera della mappa: resta il più segnalato
 * (il primo). `ptPerDeg` = pt dello schermo per grado di longitudine.
 */
function clashingPins(shown: RoadHotspot[], ptPerDeg: number, latitude: number) {
  const kLat = 1 / Math.cos((latitude * Math.PI) / 180);
  const kept: number[] = [];
  const hide: number[] = [];
  shown.forEach((h, i) => {
    const clash = kept.some((j) => {
      const dx = (h.lng - shown[j].lng) * ptPerDeg;
      const dy = (h.lat - shown[j].lat) * ptPerDeg * kLat;
      return Math.hypot(dx, dy) < PIN_GAP;
    });
    if (clash) hide.push(i);
    else kept.push(i);
  });
  return hide;
}

/**
 * Copertina MapLibre (piano 002, tavola 49 A). Non interattiva: inquadratura
 * stretta sui punti (minimo ~600 m, lo dà `RoadVectorMap`), margine per la
 * barra in alto e il bordo del foglio in basso. Nessuna scritta: né sotto i pin
 * né sotto la sede. Qui i pin si possono togliere davvero (MapLibre non ha il
 * limite dei figli fissi di react-native-maps).
 */
function RoadHomeVectorMap({ topInset, pos, hq, hotspots }: CoverProps) {
  const mapRef = useRef<RoadVectorMapRef>(null);
  const [ready, setReady] = useState(false);
  const { shown, pts, key } = useCoverFrame(hotspots, hq, pos);
  const padding = useMemo(
    () => ({ top: topInset + COVER_PAD.top, right: COVER_PAD.side, bottom: COVER_OVERLAP + COVER_PAD.bottom, left: COVER_PAD.side }),
    [topInset],
  );
  const toLL = (p: { latitude: number; longitude: number }) => ({ lat: p.latitude, lng: p.longitude });
  const [initial] = useState(() =>
    pts.length ? { fit: pts.map(toLL), padding } : { center: { lat: FALLBACK.latitude, lng: FALLBACK.longitude }, zoom: 13 },
  );
  useEffect(() => {
    if (!ready || !pts.length) return;
    mapRef.current?.fit(pts.map(toLL), padding);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key, padding]);
  const { width: screenW } = useWindowDimensions();
  const [hiddenIdx, setHiddenIdx] = useState<number[]>([]);
  const onRegion = useCallback(
    (r: { bounds: [number, number, number, number]; center: [number, number] }) => {
      const span = r.bounds[2] - r.bounds[0];
      if (!(span > 0)) return;
      const hide = clashingPins(shown, screenW / span, r.center[1]);
      setHiddenIdx((prev) => (prev.join() === hide.join() ? prev : hide));
    },
    [shown, screenW],
  );
  const pins = useMemo<RoadVectorPin[]>(() => {
    const out: RoadVectorPin[] = [];
    // Prima la sede e «sei qui», poi i punti (il più segnalato per ultimo, così sta sopra).
    if (hq) out.push({ id: 'hq', lat: hq.lat, lng: hq.lng, node: <HqDot /> });
    if (pos) out.push({ id: 'me', lat: pos.latitude, lng: pos.longitude, node: <MeDotView /> });
    shown
      .map((h, i) => ({ h, i }))
      .filter(({ i }) => !hiddenIdx.includes(i))
      .reverse()
      .forEach(({ h, i }) =>
        out.push({
          id: `p${h.key}`,
          lat: h.lat,
          lng: h.lng,
          node: (
            <View style={s.vPin} pointerEvents="none">
              <HomeHotspotDisc kind={h.kind} selected={i === 0} />
            </View>
          ),
        }),
      );
    return out;
  }, [hq, pos, shown, hiddenIdx]);
  return <RoadVectorMap ref={mapRef} initial={initial} pins={pins} onRegion={onRegion} onReady={() => setReady(true)} testID="road-cover-map" />;
}

/** Margini della copertina attorno ai punti: in alto sotto la barra, in basso sopra il bordo del foglio, ai lati mezzo pin abbondante. */
const COVER_PAD = { top: 56, bottom: 40, side: 48 };

/**
 * Copertina su react-native-maps (binari senza MapLibre, velo bianco): sede, «sei qui» e i pin dei punti critici dell'autoscuola
 * (senza punti: sede e posizione). Non interattiva. I pin stanno in posti FISSI sempre montati (react-native-maps
 * 1.20 in New Architecture crasha se i figli della mappa cambiano numero).
 */
const RoadHomeAppleMap = React.memo(function RoadHomeAppleMap({ topInset, pos, hq, hotspots }: CoverProps) {
  const mapRef = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const { shown, pts, key: targetKey } = useCoverFrame(hotspots, hq, pos);
  const target = useMemo(() => framePoints(pts), [pts]);
  const [initialRegion] = useState(() =>
    target
      ? { latitude: target[0].latitude, longitude: target[0].longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 }
      : { ...FALLBACK, latitudeDelta: 0.04, longitudeDelta: 0.04 },
  );
  useEffect(() => {
    if (!ready || !target) return;
    // Margine: in alto la barra, in basso il bordo del foglio, ai lati mezzo pin abbondante.
    mapRef.current?.fitToCoordinates(target, { edgePadding: { top: 56, right: 48, bottom: 40, left: 48 }, animated: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, targetKey]);
  // Pin che si accavallano alla scala vera della mappa: resta il più segnalato (il primo).
  const { width: screenW } = useWindowDimensions();
  const [hiddenIdx, setHiddenIdx] = useState<number[]>([]);
  const declutter = (r: { longitudeDelta: number; latitude: number }) => {
    const hide = clashingPins(shown, screenW / r.longitudeDelta, r.latitude);
    setHiddenIdx((prev) => (prev.join() === hide.join() ? prev : hide));
  };
  const center = initialRegion;
  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      initialRegion={initialRegion}
      onMapReady={() => setReady(true)}
      onRegionChangeComplete={declutter}
      // Logo «Maps» e «Legal» sopra il bordo arrotondato del foglio, mai sotto.
      mapPadding={{ top: topInset, right: 0, bottom: COVER_OVERLAP + 18, left: 10 }}
      mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
      // v2 (13/12/2026, come i Viaggi di Airbnb): attenuata, niente punti di
      // interesse, edifici o interni; su Android lo stile Google spento.
      customMapStyle={ANDROID_MUTED_STYLE}
      showsPointsOfInterests={false}
      showsBuildings={false}
      showsIndoors={false}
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
      {/* Velo bianco (13/12, Tiziano: scritte e zone di Apple Maps sono rumore): sopra
          le etichette della mappa, sotto i pin. Sempre montato, posto fisso. */}
      <Polygon coordinates={VEIL} fillColor="rgba(255,255,255,0.5)" strokeWidth={0} strokeColor="transparent" tappable={false} zIndex={0} />
      {Array.from({ length: COVER_HOTSPOTS }, (_, i) => {
        const h = shown[i];
        return (
          <HomeHotspotPin
            key={`p${i}`}
            coordinate={{ latitude: h?.lat ?? center.latitude, longitude: h?.lng ?? center.longitude }}
            kind={h?.kind ?? 'altro'}
            selected={i === 0}
            hidden={!h || hiddenIdx.includes(i)}
          />
        );
      })}
      {pos ? <MeDot coordinate={pos} /> : null}
      {hq ? <HqMarker lat={hq.lat} lng={hq.lng} /> : null}
    </MapView>
  );
});

/** Sede sulla copertina MapLibre: solo il disco, nessuna scritta (tavola 49 A). */
function HqDot() {
  return (
    <View style={s.vPin} pointerEvents="none">
      <View style={[s.hqIc, CLAY_SHADOW.raiseSm]}>
        <View style={s.hqDot} />
      </View>
    </View>
  );
}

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
  panel: { paddingTop: 0, paddingHorizontal: V2_GUTTER, paddingBottom: ab(28), borderTopLeftRadius: V2_RADIUS_HERO, borderTopRightRadius: V2_RADIUS_HERO },
  grab: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: '#DDDDDD', marginTop: 8 },
  title: { ...V2_TYPE.title, fontSize: ab(22), lineHeight: ab(28), letterSpacing: -0.4, textAlign: 'center', marginTop: ab(10) },
  ctaGap: { marginTop: ab(12) },
  // Card protagonista (tavola 46 A): raggio 16, padding 12, miniatura 64 raggio 10.
  card: { marginTop: ab(16), borderRadius: 16, padding: ab(12), backgroundColor: '#FFFFFF', ...V2_SHADOW.card },
  cardGap: { marginTop: ab(16) },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: ab(14) },
  cardThumb: { width: ab(64), height: ab(64), borderRadius: 10, backgroundColor: '#F7F7F7', alignItems: 'center', justifyContent: 'center' },
  cardImg: { width: ab(44), height: ab(44) },
  cardTexts: { flex: 1, minWidth: 0 },
  cardTitle: { ...V2_TYPE.rowTitle, fontSize: ab(18), lineHeight: ab(22) },
  cardSub: { ...V2_TYPE.rowDetail, fontSize: ab(14), lineHeight: ab(18), marginTop: 2 },
  // Bottoni a raggio 8 come nell'anteprima 46 A (approvata 1:1).
  cardCta: { marginTop: ab(12), borderRadius: 8 },
  section: { marginTop: ab(24) },
  sectionTitle: { ...V2_TYPE.sectionTitle, marginBottom: ab(4) },
  more: { marginTop: ab(12), borderRadius: 8, borderColor: V2.ink },
  // «Espandi» sulla copertina, in basso a destra sopra il bordo del foglio.
  expand: { position: 'absolute', right: 16, bottom: 16 },
  hq: { alignItems: 'center', gap: 4 },
  // Margine attorno ai dischi della copertina MapLibre: l'ombra non viene tagliata.
  vPin: { padding: 8 },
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
