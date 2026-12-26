import React, { forwardRef, startTransition, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { FlatList, InteractionManager, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import MapView, { Polyline, type Region } from 'react-native-maps';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import type { RoadHotspot } from '../types/regloApi';
import { Cascade, CascadeItem, ChoiceChips, IconButton, SkThumbRow, SkThumbRows } from '../components/v2';
import { ThumbArt } from '../components/road/RoadRowsV2';
import { HomeHotspotDisc, HotspotPin } from '../components/road/RoadMapParts';
import { RoadVectorMap, type RoadVectorMapRef, type RoadVectorPin } from '../components/road/RoadVectorMap';
import { hasMapLibre } from '../road/maplibre';
import { markerArt } from '../road/markerArt';
import { ROAD_FADE_IN } from '../road/motion';
import {
  DEFAULT_HOTSPOT_PERIOD,
  HOTSPOT_PERIODS,
  hotspotMapStore,
  hotspotSheetStore,
  hotspotsStore,
  loadExamRoutes,
  loadHotspots,
  prefetchHotspotDetails,
  useHotspotsVersion,
  type HotspotPeriod,
} from '../road/hotspotsStore';
import { V2, V2_GUTTER, V2_RADIUS_HERO, V2_RADIUS_SMALL, V2_THUMB, V2_TYPE, ab } from '../theme/v2';
import { ANDROID_MUTED_STYLE } from '../road/night';

const SHEET_ROUTE = '/(tabs)/drive/punto-critico';
/** Posti fissi sulla mappa (react-native-maps crasha se i figli cambiano numero). */
const MAP_SLOTS = 12;
const ROW_H = 84;
/** Area toccabile di un segnaposto (il disco è 44). */
const HIT = 52;
const H_PAD = V2_GUTTER;
const FALLBACK: Region = { latitude: 45.0703, longitude: 7.6869, latitudeDelta: 0.06, longitudeDelta: 0.06 };
const SNAP = { duration: 260, easing: Easing.out(Easing.cubic) };

const shortStreet = (s: string | null) => (s ?? '').replace(/^Strada Statale (\d+).*$/i, 'SS$1');

/**
 * REG-666 Reglo Road — «Punti critici» a tutto schermo, stile Apple Maps:
 * mappa navigabile con tutti i punti e, sotto, il foglio con la lista
 * collegata (due altezze: a metà e alta; si cambia trascinando l'intestazione).
 * Punto ↔ riga: il punto scelto ha l'anello nero e l'etichetta, la riga è
 * evidenziata. Tocco sul punto = lo sceglie (di nuovo = dettaglio); tocco sulla
 * riga = la mappa ci va e si apre il dettaglio.
 * Fluidità (§15): una sola MapView, segnaposto in posti fissi, righe memo ad
 * altezza fissa, periodi e dettagli già scaldati dallo store.
 */
export default function RoadHotspotsMapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  // REG-827: le altezze del foglio si calcolano sull'altezza VERA della
  // schermata (onLayout del root), non sulla finestra: dove il layout delle tab
  // tiene in fondo lo spazio della barra (Android) il root è più corto e il
  // foglio alto finiva sotto la status bar.
  const [rootH, setRootH] = useState(0);
  const height = rootH || winH;
  useHotspotsVersion();

  const [period, setPeriod] = useState<HotspotPeriod>(DEFAULT_HOTSPOT_PERIOD);
  const [shown, setShown] = useState<HotspotPeriod>(DEFAULT_HOTSPOT_PERIOD);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const data = hotspotsStore.list(shown);
  const routes = hotspotsStore.routes();
  const hotspots = data?.hotspots ?? null;

  useFocusEffect(
    useCallback(() => {
      const task = InteractionManager.runAfterInteractions(() => {
        void loadExamRoutes();
        void loadHotspots(shown)
          .then(() => {
            setError(null);
            void prefetchHotspotDetails(shown);
          })
          .catch((err: unknown) => {
            if (!hotspotsStore.list(shown)) {
              setError(err instanceof Error && err.message ? err.message : 'Punti critici non disponibili. Riprova tra poco.');
            }
          });
        HOTSPOT_PERIODS.forEach((p) => {
          if (p.value !== shown) void loadHotspots(p.value).catch(() => undefined);
        });
      });
      return () => task.cancel();
    }, [shown]),
  );

  // ── foglio: due altezze ──
  const sheetMid = Math.round(height * 0.46);
  const sheetHigh = Math.round(height - insets.top - 64);
  const sheetH = useSharedValue(sheetMid);
  const [sheetVisible, setSheetVisible] = useState(sheetMid);
  const startH = useSharedValue(sheetMid);
  // Il root misurato è diverso dalla finestra: il foglio si riallinea subito
  // (prima misura, niente animazione) restando basso o alto com'era.
  const heights = useRef({ mid: sheetMid, high: sheetHigh });
  useEffect(() => {
    const prev = heights.current;
    if (prev.mid === sheetMid && prev.high === sheetHigh) return;
    heights.current = { mid: sheetMid, high: sheetHigh };
    const next = sheetVisible > prev.mid ? sheetHigh : sheetMid;
    sheetH.value = next;
    setSheetVisible(next);
  }, [sheetMid, sheetHigh, sheetVisible, sheetH]);
  const snapTo = useCallback(
    (h: number) => {
      sheetH.value = withTiming(h, SNAP);
      setSheetVisible(h);
    },
    [sheetH],
  );
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .onStart(() => {
          startH.value = sheetH.value;
        })
        .onUpdate((e) => {
          sheetH.value = Math.min(sheetHigh, Math.max(sheetMid - 40, startH.value - e.translationY));
        })
        .onEnd((e) => {
          const goHigh = e.velocityY < -400 || (e.velocityY < 400 && sheetH.value > (sheetMid + sheetHigh) / 2);
          runOnJS(snapTo)(goHigh ? sheetHigh : sheetMid);
        }),
    [sheetH, startH, sheetMid, sheetHigh, snapTo],
  );
  const sheetStyle = useAnimatedStyle(() => ({ height: sheetH.value }));

  // ── mappa ── (MapLibre se c'è il modulo nativo, se no Apple/Google: piano 002)
  const mapRef = useRef<HotspotsMapHandle>(null);
  const [ready, setReady] = useState(false);
  const fitAll = useCallback((animated: boolean) => mapRef.current?.fitAll(animated), []);
  const centerOn = useCallback((h: RoadHotspot) => mapRef.current?.centerOn(h), []);

  // Primo inquadro: tutti i punti, o quello chiesto da chi ha aperto la mappa.
  const framed = useRef(false);
  // Punti già in cache al primo disegno: la mappa MapLibre nasce inquadrata su di loro (`initial`).
  const [bornFramed] = useState(() => hasMapLibre() && !!hotspots?.length);
  useEffect(() => {
    if (!ready || !hotspots?.length || framed.current) return;
    framed.current = true;
    if (!bornFramed) fitAll(false);
    const want = hotspotMapStore.take();
    const h = want ? hotspots.find((x) => x.key === want) : null;
    if (h) {
      setSelected(h.key);
      setTimeout(() => centerOn(h), 50);
    }
  }, [ready, hotspots, fitAll, centerOn, bornFramed]);
  // Cambio periodo: la camera scivola sui punti nuovi.
  const lastShown = useRef(shown);
  useEffect(() => {
    if (!ready || lastShown.current === shown || !hotspots) return;
    lastShown.current = shown;
    setSelected(null);
    fitAll(true);
  }, [ready, shown, hotspots, fitAll]);

  // ── lista ──
  const listRef = useRef<FlatList<RoadHotspot>>(null);
  const select = useCallback(
    (h: RoadHotspot, scroll: boolean) => {
      setSelected(h.key);
      const i = hotspots?.findIndex((x) => x.key === h.key) ?? -1;
      if (scroll && i >= 0) listRef.current?.scrollToIndex({ index: i, viewPosition: 0.2, animated: true });
    },
    [hotspots],
  );
  const openDetail = useCallback(
    (h: RoadHotspot) => {
      hotspotSheetStore.set({ key: h.key, period: shown });
      router.push(SHEET_ROUTE as never);
    },
    [router, shown],
  );
  const onPin = useCallback(
    (h: RoadHotspot) => {
      Haptics.selectionAsync().catch(() => undefined);
      if (selected === h.key) return openDetail(h);
      select(h, true);
    },
    [selected, select, openDetail],
  );
  const onRow = useCallback(
    (h: RoadHotspot) => {
      Haptics.selectionAsync().catch(() => undefined);
      setSelected(h.key);
      centerOn(h);
      openDetail(h);
    },
    [centerOn, openDetail],
  );

  // Il dettaglio aperto sopra chiede di tornare su un punto (miniatura del foglio).
  useEffect(
    () =>
      hotspotMapStore.subscribe((key) => {
        hotspotMapStore.take();
        const h = hotspotsStore.list(shown)?.hotspots.find((x) => x.key === key);
        if (!h) return;
        select(h, true);
        centerOn(h);
      }),
    [shown, select, centerOn],
  );

  /*
   * Cambio periodo (Tiziano 18/12/2026, fluidità prima di tutto): i periodi sono già precaricati all'apertura. La
   * capsula anima da sola sul thread della UI (`ChoiceChips`); la lista sfuma via (90 ms), i dati nuovi arrivano
   * non urgenti e la lista rientra (140 ms). Lo skeleton solo se quel periodo non c'è davvero.
   */
  const listFade = useSharedValue(1);
  const swapShown = useCallback((p: HotspotPeriod) => startTransition(() => setShown(p)), []);
  const changePeriod = useCallback(
    (p: HotspotPeriod) => {
      setPeriod(p);
      listFade.value = withTiming(0, { duration: 90, easing: Easing.out(Easing.quad) }, (done) => {
        if (done) runOnJS(swapShown)(p);
      });
    },
    [listFade, swapShown],
  );
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      listFade.value = withTiming(1, { duration: 140, easing: Easing.out(Easing.cubic) });
    });
    return () => cancelAnimationFrame(id);
  }, [shown, listFade]);
  const listFadeStyle = useAnimatedStyle(() => ({ opacity: listFade.value }));


  const title = hotspots
    ? hotspots.length
      ? `${hotspots.length === 1 ? '1 punto critico' : `${hotspots.length} punti critici`}`
      : 'Nessun punto critico'
    : 'Punti critici';

  // La cella intera è memo: cambiando scelta si ridisegnano solo le due righe che cambiano.
  const renderItem = useCallback(
    ({ item, index }: { item: RoadHotspot; index: number }) => (
      <HotspotCell hotspot={item} index={index} selected={item.key === selected} onPress={onRow} />
    ),
    [selected, onRow],
  );

  return (
    <View
      style={s.root}
      onLayout={(e) => {
        const h = Math.round(e.nativeEvent.layout.height);
        setRootH((v) => (v === h ? v : h));
      }}
    >
      <StatusBar style="dark" />
      {hasMapLibre() ? (
        <HotspotsVectorMap
          ref={mapRef}
          hotspots={hotspots}
          routes={routes}
          selected={selected}
          topInset={insets.top}
          sheetVisible={sheetVisible}
          onPin={onPin}
          onReady={() => setReady(true)}
        />
      ) : (
        <HotspotsAppleMap
          ref={mapRef}
          hotspots={hotspots}
          routes={routes}
          selected={selected}
          topInset={insets.top}
          sheetVisible={sheetVisible}
          height={height}
          onPin={onPin}
          onReady={() => setReady(true)}
        />
      )}

      <View style={[s.topRight, { top: insets.top + 8 }]}>
        <IconButton icon="close" onPress={() => router.back()} label="Chiudi" testID="hotspots-map-close" />
        <IconButton
          icon="scan-outline"
          onPress={() => {
            setSelected(null);
            fitAll(true);
          }}
          label="Mostra tutti i punti"
          style={s.btnGap}
          testID="hotspots-map-fit"
        />
      </View>

      <Animated.View style={[s.sheet, sheetStyle]} testID="hotspots-map-sheet">
        <GestureDetector gesture={pan}>
          <View style={s.sheetHead}>
            <Text style={s.title}>{title}</Text>
            <ChoiceChips
              options={HOTSPOT_PERIODS.map((p) => ({ value: String(p.value), label: p.label, testID: `hotspots-period-${p.value}` }))}
              value={String(period)}
              onChange={(v) => changePeriod(Number(v) as typeof period)}
              style={s.segmented}
            />
          </View>
        </GestureDetector>
        {/* Skeleton col sistema unico (piano 013); cambiando periodo senza dati lo skeleton torna (`round`). */}
        <Animated.View style={[s.listWrap, listFadeStyle]}>
        <Cascade pending={!hotspots} round={data ? 'dati' : shown}>
        {error && !hotspots ? (
          <Text style={s.muted}>{error}</Text>
        ) : !hotspots ? (
          <CascadeItem index={0} style={s.skWrap} bones={<SkThumbRows n={3} pad={(ROW_H - V2_THUMB.row) / 2} />} />
        ) : hotspots.length === 0 ? (
          <Animated.Text entering={ROAD_FADE_IN} style={s.muted}>
            {data?.totalErrors
              ? `${data.totalErrors === 1 ? '1 segnalazione' : `${data.totalErrors} segnalazioni`} «da migliorare», ma ancora sparse: un punto compare dove 2 allievi sbagliano nello stesso posto.`
              : 'Quando in guida segni «da migliorare», gli errori che si ripetono nello stesso posto compaiono qui.'}
          </Animated.Text>
        ) : (
          <FlatList
            ref={listRef}
            data={hotspots}
            keyExtractor={keyOf}
            renderItem={renderItem}
            extraData={selected}
            getItemLayout={itemLayout}
            onScrollToIndexFailed={() => undefined}
            contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
            showsVerticalScrollIndicator={false}
            initialNumToRender={10}
            windowSize={7}
            ListFooterComponent={
null
            }
            testID="hotspots-map-list"
          />
        )}
        </Cascade>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

type HotspotsMapHandle = { fitAll: (animated: boolean) => void; centerOn: (h: RoadHotspot) => void };
type HotspotsMapProps = {
  hotspots: RoadHotspot[] | null;
  routes: ReturnType<typeof hotspotsStore.routes>;
  selected: string | null;
  topInset: number;
  /** Altezza del foglio in vista: la mappa utile è sopra. */
  sheetVisible: number;
  onPin: (h: RoadHotspot) => void;
  onReady: () => void;
};
/** Respiro dei segnaposti attorno a «tutti i punti» (oltre a barra e foglio). */
const FIT_PAD = { top: 70, right: 56, bottom: 40, left: 56 };
/** Margini di «tutti i punti» su MapLibre: barra in alto, foglio in basso, più il respiro. */
const fitPadding = (c: { topInset: number; sheetVisible: number }) => ({
  top: c.topInset + FIT_PAD.top,
  right: FIT_PAD.right,
  bottom: c.sheetVisible - 24 + FIT_PAD.bottom,
  left: 10 + FIT_PAD.left,
});

/**
 * Piano 002 (fase 3) — la mappa in MapLibre, stile della tavola 49 A. I pin
 * sono i dischi della home (scelto = pillola lime, 26/12/2026), toccabili sul `Marker`, tutti
 * i punti (niente posti fissi) e nessuna scritta sulla mappa: il nome del
 * punto scelto sta nella riga evidenziata del foglio.
 */
const HotspotsVectorMap = React.memo(
  forwardRef<HotspotsMapHandle, HotspotsMapProps>(function HotspotsVectorMap(
    { hotspots, routes, selected, topInset, sheetVisible, onPin, onReady },
    ref,
  ) {
    const mapRef = useRef<RoadVectorMapRef>(null);
    const listRef = useRef(hotspots);
    listRef.current = hotspots;
    const covered = useRef({ topInset, sheetVisible });
    covered.current = { topInset, sheetVisible };
    useImperativeHandle(ref, () => ({
      fitAll: (animated) => {
        const pts = (listRef.current ?? []).slice(0, MAP_SLOTS);
        mapRef.current?.fit(pts, fitPadding(covered.current), animated ? 400 : 0);
      },
      centerOn: (h) => {
        const c = covered.current;
        mapRef.current?.centerOn(h, { top: c.topInset, right: 0, bottom: c.sheetVisible, left: 0 });
      },
    }));
    // Fase 5 (piano road/001): con i punti già in cache (la tab Road li scalda) la mappa nasce già
    // inquadrata su di loro, inclinata: niente primo fotogramma su Torino e salto subito dopo.
    const [initial] = useState<React.ComponentProps<typeof RoadVectorMap>['initial']>(() => {
      const pts = (hotspots ?? []).slice(0, MAP_SLOTS);
      return pts.length
        ? { fit: pts, padding: fitPadding({ topInset, sheetVisible }) }
        : { center: { lat: FALLBACK.latitude, lng: FALLBACK.longitude }, zoom: 12 };
    });
    const lines = useMemo(() => (routes ?? []).map((r) => ({ id: r.id, path: r.path })), [routes]);
    const onPinRef = useRef(onPin);
    onPinRef.current = onPin;
    // Fase 3 (piano road/001): segnaposti costruiti una volta per elenco, oggetti fermi; la scelta
    // ne cambia solo due (`VectorPin` in memo), mai tutti.
    const base = useMemo(() => {
      if (!hotspots) return null;
      // Il primo della lista (più errori) sopra gli altri: va per ultimo.
      return [...hotspots].reverse().map((h) => {
        const disc = (sel: boolean) => (
          <View style={s.vHit} accessibilityRole="button" accessibilityLabel={`${h.label}, ${h.errors} errori`} testID={`hotspot-pin-${h.key}`}>
            <HomeHotspotDisc kind={h.kind} selected={sel} />
          </View>
        );
        const pin: RoadVectorPin = { id: `h${h.key}`, lat: h.lat, lng: h.lng, onPress: () => onPinRef.current(h), node: disc(false) };
        return { key: h.key, pin, selected: { ...pin, node: disc(true) } };
      });
    }, [hotspots]);
    const pins = useMemo<RoadVectorPin[]>(() => {
      if (!base) return [];
      const chosen = base.find((b) => b.key === selected) ?? null;
      // Lo scelto sopra tutti.
      return [...base.filter((b) => b !== chosen).map((b) => b.pin), ...(chosen ? [chosen.selected] : [])];
    }, [base, selected]);
    return (
      <RoadVectorMap
        ref={mapRef}
        relief
        initial={initial}
        pins={pins}
        dashedLines={lines}
        interactive
        onReady={onReady}
        testID="hotspots-fullmap"
      />
    );
  }),
);

/**
 * Ripiego senza MapLibre (binari vecchi): Apple/Google Maps attenuata, come
 * prima del piano 002. Segnaposto in posti fissi e tocchi su aree React
 * sopra la mappa (i `Marker` di react-native-maps non li davano affidabili).
 */
const HotspotsAppleMap = React.memo(
  forwardRef<HotspotsMapHandle, HotspotsMapProps & { height: number }>(function HotspotsAppleMap(
    { hotspots, routes, selected, topInset, sheetVisible, height, onPin, onReady },
    ref,
  ) {
    const mapRef = useRef<MapView>(null);
    const regionRef = useRef<Region>(FALLBACK);
    const listRef = useRef(hotspots);
    listRef.current = hotspots;
    const covered = useRef({ topInset, sheetVisible, height });
    covered.current = { topInset, sheetVisible, height };
    useImperativeHandle(ref, () => ({
      fitAll: (animated) => {
        const pts = (listRef.current ?? []).slice(0, MAP_SLOTS).map((h) => ({ latitude: h.lat, longitude: h.lng }));
        if (!pts.length) return;
        // Il foglio è già fuori dall'area utile (`mapPadding`): qui solo il respiro dei segnaposti.
        mapRef.current?.fitToCoordinates(pts, { edgePadding: FIT_PAD, animated });
      },
      /** Porta il punto al centro della parte di mappa libera sopra il foglio, stesso zoom. */
      centerOn: (h) => {
        const r = regionRef.current;
        const c = covered.current;
        const lift = (c.sheetVisible / c.height / 2) * r.latitudeDelta;
        mapRef.current?.animateToRegion(
          { latitude: h.lat - lift + (c.topInset / c.height / 2) * r.latitudeDelta, longitude: h.lng, latitudeDelta: r.latitudeDelta, longitudeDelta: r.longitudeDelta },
          260,
        );
      },
    }));
    // Tocchi sui punti: aree React trasparenti sopra i segnaposto, rimesse al
    // loro posto a ogni fine movimento della mappa. I tocchi sui `Marker` di
    // react-native-maps (iOS, New Architecture) non arrivavano in modo affidabile;
    // così il tocco non dipende dalla mappa e funziona anche sul punto già scelto.
    const [hits, setHits] = useState<Array<{ h: RoadHotspot; x: number; y: number }>>([]);
    const placeHits = useCallback(async () => {
      const list = (listRef.current ?? []).slice(0, MAP_SLOTS);
      const pts = await Promise.all(
        list.map((h) => mapRef.current?.pointForCoordinate({ latitude: h.lat, longitude: h.lng }).catch(() => null) ?? null),
      );
      // Il primo della lista (più errori) sta sopra: va per ultimo.
      setHits(
        list
          .map((h, i) => (pts[i] ? { h, x: pts[i]!.x, y: pts[i]!.y } : null))
          .filter((v): v is { h: RoadHotspot; x: number; y: number } => !!v)
          .reverse(),
      );
    }, []);
    const routeLines = useMemo(
      () => (routes ?? []).map((r) => ({ id: r.id, coords: r.path.map(([latitude, longitude]) => ({ latitude, longitude })) })),
      [routes],
    );
    const center = regionRef.current;
    return (
      <>
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          initialRegion={FALLBACK}
          onMapReady={onReady}
          onRegionChangeComplete={(r) => {
            regionRef.current = r;
            void placeHits();
          }}
          mapPadding={{ top: topInset, right: 0, bottom: sheetVisible - 24, left: 10 }}
          mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
          customMapStyle={ANDROID_MUTED_STYLE}
          showsPointsOfInterests={false}
          showsBuildings={false}
          showsIndoors={false}
          showsCompass={false}
          showsScale={false}
          showsTraffic={false}
          showsUserLocation={false}
          toolbarEnabled={false}
          pitchEnabled={false}
          rotateEnabled={false}
          userInterfaceStyle="light"
          testID="hotspots-fullmap"
        >
          {routeLines.map((r) => (
            <Polyline
              key={r.id}
              coordinates={r.coords}
              strokeColor="rgba(17,17,17,0.5)"
              strokeWidth={3}
              lineDashPattern={[6, 6]}
              lineCap="round"
              zIndex={1}
            />
          ))}
          {Array.from({ length: MAP_SLOTS }, (_, i) => (
            <PinSlot key={`p${i}`} hotspot={hotspots?.[i] ?? null} fallback={center} selected={!!hotspots?.[i] && hotspots[i].key === selected} />
          ))}
        </MapView>

        <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          {hits.map(({ h, x, y }) => (
            <Pressable
              key={h.key}
              onPress={() => onPin(h)}
              style={[s.hit, { left: x - HIT / 2, top: y - HIT / 2 }]}
              accessibilityRole="button"
              accessibilityLabel={`${h.label}, ${h.errors} errori`}
              testID={`hotspot-pin-${h.key}`}
            />
          ))}
        </View>
      </>
    );
  }),
);

const keyOf = (h: RoadHotspot) => h.key;
const itemLayout = (_: unknown, index: number) => ({ length: ROW_H, offset: ROW_H * index, index });

const PinSlot = React.memo(function PinSlot({
  hotspot,
  fallback,
  selected,
}: {
  hotspot: RoadHotspot | null;
  fallback: { latitude: number; longitude: number };
  selected: boolean;
}) {
  const lat = hotspot?.lat ?? fallback.latitude;
  const lng = hotspot?.lng ?? fallback.longitude;
  const coordinate = useMemo(() => ({ latitude: lat, longitude: lng }), [lat, lng]);
  return (
    <HotspotPin
      coordinate={coordinate}
      kind={hotspot?.kind ?? 'altro'}
      name={hotspot?.label ?? ''}
      errors={hotspot?.errors ?? 0}
      selected={selected}
      hidden={!hotspot}
    />
  );
});

const HotspotCell = React.memo(function HotspotCell({
  hotspot,
  index,
  selected,
  onPress,
}: {
  hotspot: RoadHotspot;
  index: number;
  selected: boolean;
  onPress: (h: RoadHotspot) => void;
}) {
  return (
    <CascadeItem index={index} bones={<View style={s.skRowPad}><SkThumbRow i={index} pad={(ROW_H - V2_THUMB.row) / 2} /></View>}>
      <HotspotMapRow hotspot={hotspot} first={index === 0} selected={selected} onPress={onPress} />
    </CascadeItem>
  );
});

/** Riga ad altezza fissa (lo scroll al punto scelto la trova senza misurare). */
const HotspotMapRow = React.memo(function HotspotMapRow({
  hotspot,
  first,
  selected,
  onPress,
}: {
  hotspot: RoadHotspot;
  first: boolean;
  selected: boolean;
  onPress: (h: RoadHotspot) => void;
}) {
  const where = [shortStreet(hotspot.street), hotspot.examRoutes.length ? "sul percorso d'esame" : null].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={() => onPress(hotspot)}
      style={({ pressed }) => [s.row, selected && s.rowSel, pressed && s.rowPressed]}
      testID="hotspot-map-row"
    >
      <ThumbArt source={markerArt(hotspot.kind)} />
      <View style={s.rowText}>
        <Text style={s.rowTitle} numberOfLines={1}>{hotspot.label}</Text>
        <Text style={s.rowSub} numberOfLines={1}>{where || `${hotspot.students} allievi`}</Text>
      </View>
      <Text style={s.rowNum}>{hotspot.errors}</Text>
      <Ionicons name="chevron-forward" size={20} color={V2.ink2} />
    </Pressable>
  );
});

const s = StyleSheet.create({
  listWrap: { flex: 1 },
  root: { flex: 1, backgroundColor: V2.fill },
  topRight: { position: 'absolute', right: 16, alignItems: 'center' },
  hit: { position: 'absolute', width: HIT, height: HIT, borderRadius: HIT / 2 },
  // Pin MapLibre: area toccabile 52 attorno al disco (36, scelto 48).
  vHit: { width: HIT, height: HIT, alignItems: 'center', justifyContent: 'center' },
  btnGap: { marginTop: 12 },
  // La lista sopra la mappa della ricerca di Airbnb: raggio 24, ombra morbida.
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: V2_RADIUS_HERO,
    borderTopRightRadius: V2_RADIUS_HERO,
    boxShadow: [{ offsetX: 0, offsetY: -6, blurRadius: 24, spreadDistance: -10, color: 'rgba(0,0,0,0.18)' }],
    overflow: 'hidden',
  },
  sheetHead: { paddingTop: ab(24), paddingHorizontal: H_PAD, paddingBottom: ab(8), backgroundColor: '#FFFFFF' },
  title: { ...V2_TYPE.title },
  segmented: { marginTop: ab(16) },
  muted: { ...V2_TYPE.callout, paddingHorizontal: H_PAD, marginTop: ab(8) },
  skWrap: { paddingHorizontal: H_PAD },
  skRowPad: { paddingHorizontal: H_PAD },
  row: { height: ROW_H, flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingHorizontal: H_PAD },
  rowSel: { backgroundColor: '#F7F7F7' },
  rowPressed: { opacity: 0.55 },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { ...V2_TYPE.rowTitle },
  rowSub: { ...V2_TYPE.rowDetail, fontSize: ab(14), lineHeight: ab(18), marginTop: 3 },
  rowNum: { ...V2_TYPE.rowTitle, fontVariant: ['tabular-nums'] },
});
