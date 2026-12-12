import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { InteractionManager, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useSegments } from 'expo-router';
import Animated, { FadeOut, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import type { RoadPlanStop } from '../../types/regloApi';
import { CLAY } from '../../theme/clay';
import { ClaySurface } from '../clay/ClaySurface';
import { ClayToggle } from '../clay/ClayToggle';
import { SkeletonBlock } from '../Skeleton';
import { ROAD_FADE_IN, SOFT } from '../../utils/motion';

/** Dissolvenza della miniatura: 240 ms, senza rimbalzo, mai spenta da «Riduci movimento». */
const THUMB_FADE = { duration: 240, easing: SOFT, reduceMotion: ReduceMotion.Never } as const;
/** REG-811: la riga entra (180 ms) ed esce (150 ms) in dissolvenza: skeleton → giro, errore o niente. */
const ROW_FADE_OUT = FadeOut.duration(150).easing(SOFT).reduceMotion(ReduceMotion.Never);
import {
  hasPlanOverride,
  planMinutesFor,
  planStopLabel,
  prefetchPlanRoute,
  prefetchSavedPlan,
  usePlan,
  retryPlan,
  usePlanChoice,
  usePlanFailed,
  usePlanRoute,
} from '../../road/planStore';
import { roadFreeStore, warmRoadFree } from '../../road/freeStartStore';
import { GIRO_SHEET_ROUTE, giroSheetStore } from '../../road/giroSheetStore';
import { roadSheetBase, roadSheetRoute } from '../../road/entryFlow';
import { orderGuideStops } from '../../road/roadGuide';
import { RoadPlanMap } from './RoadPlanMap';
import { Bone, SkeletonPulse, Toggle } from '../v2';
import { V2, V2_RADIUS_SMALL, V2_THUMB, V2_TYPE, ab } from '../../theme/v2';

/**
 * REG-649/667/669 Reglo Road — il giro di una guida.
 *
 * Il giro arriva già scaricato (`planStore`, §15.8): qui nessuna chiamata al
 * tocco. Non c'è niente da mostrare (nessuna tappa, rete giù) → niente card.
 */
/**
 * Tab Road, nel briefing di ogni volto: il giro in una riga («Il giro · Via
 * Roma, Via Sacchi · circa 16 min»), le tappe numerate sono sulla mappa. Le
 * tappe per esteso e «Segui il giro» stanno nel foglio dove si parte, così i
 * tre briefing sovrapposti restano bassi (una riga in più al massimo).
 */
export const RoadPlanLine = React.memo(function RoadPlanLine({
  studentId,
  durationMin,
  look = 'clay',
}: {
  studentId: string | null | undefined;
  durationMin: number;
  look?: 'clay' | 'v2';
}) {
  const res = usePlan(studentId, durationMin);
  const [on] = usePlanChoice(studentId);
  const stops = res?.plan?.stops ?? [];
  if (!stops.length) return null;
  return (
    <View style={look === 'v2' ? v.line : s.line} testID="road-tab-plan">
      <Text style={look === 'v2' ? v.lineTx : [s.lineTx, !on && { color: CLAY.ink3 }]} numberOfLines={1}>
        <Text style={look === 'v2' ? v.lineHead : s.lineHead}>{on ? 'Il giro' : 'Senza giro'}</Text>
        {' · '}
        {stops.map((x) => x.title).join(', ')}
        {` · circa ${res!.plan!.minutes} min`}
      </Text>
    </View>
  );
});

/**
 * REG-667 — il giro nel dettaglio di una guida futura, in una riga sola (QA
 * 30/10: la lista delle tappe riempiva il dettaglio): miniatura con la linea e
 * le tappe numerate, «Il giro · circa N min» e le tappe in breve; sotto «Segui
 * il giro». Tocco sulla riga = foglio «Il giro» con mappa grande e tappe
 * modificabili. Linea e sede arrivano all'apertura del dettaglio, mai al tocco.
 *
 * REG-669: la stessa riga nel foglio «Entri in modalità Road?» (con la guida:
 * giro salvato e foglio modificabile) e in «Avvia guida» (senza guida in
 * agenda: sola anteprima, niente su cui salvare → niente tocco né freccia).
 */
export const RoadPlanRow = React.memo(function RoadPlanRow({
  appointmentId,
  studentId,
  studentName,
  durationMin,
  style,
  testID = 'road-plan-row',
  look = 'clay',
}: {
  /** v2: niente card; miniatura 64 raggio 12, righe e «Segui il giro» col Toggle v2. */
  look?: 'clay' | 'v2';
  /** La guida. Senza = partenza libera: sola anteprima. */
  appointmentId?: string | null;
  studentId: string | null | undefined;
  studentName?: string | null;
  durationMin: number;
  style?: object;
  testID?: string;
}) {
  const router = useRouter();
  const segments = useSegments() as string[];
  const res = usePlan(studentId, durationMin, appointmentId);
  const failed = usePlanFailed(studentId, durationMin);
  const [on, setOn] = usePlanChoice(studentId);
  const free = useSyncExternalStore(roadFreeStore.subscribe, roadFreeStore.get);
  const hq = free?.headquarters ?? null;
  const start = hq ? { lat: hq.lat, lng: hq.lng } : null;
  const plan = res?.plan ?? null;
  const stops = plan?.stops ?? null;
  // Giro modificato dall'istruttore: il suo ordine, niente riottimizzazione.
  const custom = hasPlanOverride(appointmentId);
  const route = usePlanRoute(start, stops, !custom);
  useEffect(() => {
    const task = InteractionManager.runAfterInteractions(() => {
      if (!free) warmRoadFree();
      prefetchSavedPlan(appointmentId);
      if (start && stops?.length) void prefetchPlanRoute(start, stops, !custom);
    });
    return () => task.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [free, start?.lat, start?.lng, stops, custom]);

  if (res === undefined) return studentId ? look === 'v2' ? <PlanSkeletonV2 style={style} /> : <PlanSkeleton style={style} /> : null;
  if (failed && studentId) {
    return (
      <Animated.View entering={ROAD_FADE_IN} exiting={ROW_FADE_OUT} style={[s.rowCard, style]}>
        <ClaySurface padded={false} testID={`${testID}-error`}>
          <Pressable
            onPress={() => retryPlan(studentId, durationMin)}
            style={({ pressed }) => [s.rowMain, pressed && s.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Riprova a caricare il giro"
            testID={`${testID}-retry`}
          >
            <View style={s.rowText}>
              <Text style={s.title}>Giro non caricato</Text>
              <Text style={s.rowStop}>Si parte senza giro. Tocca per riprovare.</Text>
            </View>
            <Ionicons name="refresh" size={17} color={CLAY.ink3} />
          </Pressable>
        </ClaySurface>
      </Animated.View>
    );
  }
  if (!plan?.stops.length) return null;
  const ordered = custom ? plan.stops : orderGuideStops(plan.stops, route?.order);
  const minutes = planMinutesFor(route?.lengthMeters, ordered.length) ?? plan.minutes;
  const open = () => {
    if (!studentId || !appointmentId) return;
    giroSheetStore.set({ appointmentId, studentId, durationMin, studentName });
    // REG-794: in Oggi (invito Road del titolare-istruttore) il foglio si apre lì.
    router.push((roadSheetBase(segments) === 'today' ? roadSheetRoute('today', 'giro') : GIRO_SHEET_ROUTE) as never);
  };
  const editable = !!appointmentId;
  if (look === 'v2') {
    return (
      <Animated.View entering={ROAD_FADE_IN} exiting={ROW_FADE_OUT} style={style} testID={testID}>
        <Pressable
          onPress={open}
          disabled={!editable}
          style={({ pressed }) => [v.main, pressed && s.pressed]}
          accessibilityRole={editable ? 'button' : undefined}
          accessibilityLabel={editable ? 'Apri il giro' : undefined}
          testID={`${testID}-open`}
        >
          <View style={[v.thumb, !on && s.dim]} pointerEvents="none">
            <PlanThumb line={route?.line} stops={ordered} start={start} lineReady={route !== undefined} dimmed={false} size={V2_THUMB.row} />
          </View>
          <View style={[v.texts, !on && s.dim]}>
            <Text style={v.title} numberOfLines={1}>
              Il giro <Text style={v.titleMeta}>· circa {minutes} min</Text>
            </Text>
            {ordered.map((st, i) => (
              <Text key={st.key} style={v.stop} numberOfLines={1}>
                {i + 1}  {planStopLabel(st)}
              </Text>
            ))}
          </View>
          {editable ? <Ionicons name="chevron-forward" size={20} color={V2.ink2} /> : null}
        </Pressable>
        <View style={v.toggleRow}>
          <Text style={v.toggleTx}>Segui il giro</Text>
          <Toggle value={on} onChange={setOn} label="Segui il giro" testID={`${testID}-toggle`} />
        </View>
      </Animated.View>
    );
  }
  return (
    <Animated.View entering={ROAD_FADE_IN} exiting={ROW_FADE_OUT} style={[s.rowCard, style]}>
      <ClaySurface padded={false} testID={testID}>
        <Pressable
          onPress={open}
          disabled={!editable}
          style={({ pressed }) => [s.rowMain, pressed && s.pressed]}
          accessibilityRole={editable ? 'button' : undefined}
          accessibilityLabel={editable ? 'Apri il giro' : undefined}
          testID={`${testID}-open`}
        >
          <PlanThumb line={route?.line} stops={ordered} start={start} lineReady={route !== undefined} dimmed={!on} />
          <View style={[s.rowText, !on && s.dim]}>
            <Text style={s.title} numberOfLines={1}>
              Il giro <Text style={s.titleMeta}>· circa {minutes} min</Text>
            </Text>
            {ordered.map((st, i) => (
              <Text key={st.key} style={s.rowStop} numberOfLines={1}>
                {i + 1}  {planStopLabel(st)}
              </Text>
            ))}
          </View>
          {editable ? <Ionicons name="chevron-forward" size={17} color="#B9B9B9" /> : null}
        </Pressable>
        <View style={s.rowToggle}>
          <Text style={s.toggleTx}>Segui il giro</Text>
          <ClayToggle value={on} onValueChange={setOn} accessibilityLabel="Segui il giro" testID={`${testID}-toggle`} />
        </View>
      </ClaySurface>
    </Animated.View>
  );
});

/** Stessa forma della riga (miniatura, titolo, due tappe, interruttore): all'arrivo non salta niente. */
function PlanSkeletonV2({ style }: { style?: object }) {
  return (
    <Animated.View exiting={ROW_FADE_OUT} style={style} testID="road-plan-skeleton">
      <SkeletonPulse>
        <View style={v.main}>
          <Bone w={V2_THUMB.row} h={V2_THUMB.row} r={V2_RADIUS_SMALL} />
          <View style={[v.texts, { gap: 8 }]}>
            <Bone w="58%" h={15} />
            <Bone w="74%" h={13} />
          </View>
        </View>
        <View style={v.toggleRow}>
          <Bone w={110} h={15} />
          <Bone w={51} h={31} r={16} />
        </View>
      </SkeletonPulse>
    </Animated.View>
  );
}

function PlanSkeleton({ style }: { style?: object }) {
  return (
    <Animated.View exiting={ROW_FADE_OUT} style={[s.rowCard, style]}>
      <ClaySurface padded={false} testID="road-plan-skeleton">
        <View style={s.rowMain}>
          <SkeletonBlock width={92} height={92} radius={16} />
          <View style={[s.rowText, { gap: 8 }]}>
            <SkeletonBlock width="58%" height={15} radius={5} />
            <SkeletonBlock width="74%" height={13} radius={5} />
            <SkeletonBlock width="66%" height={13} radius={5} />
          </View>
        </View>
        <View style={s.rowToggle}>
          <SkeletonBlock width={96} height={15} radius={5} />
          <SkeletonBlock width={50} height={30} radius={15} />
        </View>
      </ClaySurface>
    </Animated.View>
  );
}

/**
 * La miniatura: skeleton finché la mappa non è pronta e la linea non è
 * arrivata (o non c'è), poi la mappa entra in dissolvenza (240 ms, senza
 * rimbalzo). La mappa si monta subito, invisibile, così carica intanto.
 */
function PlanThumb({
  line,
  stops,
  start,
  lineReady,
  dimmed,
  size = 92,
}: {
  size?: number;
  line: Array<[number, number]> | null | undefined;
  stops: RoadPlanStop[];
  start: { lat: number; lng: number } | null;
  lineReady: boolean;
  dimmed: boolean;
}) {
  const [mapReady, setMapReady] = useState(false);
  // Se la mappa non avvisa (Android liteMode), dopo poco si mostra comunque.
  useEffect(() => {
    const t = setTimeout(() => setMapReady(true), 1500);
    return () => clearTimeout(t);
  }, []);
  const shown = mapReady && lineReady;
  const fade = useSharedValue(0);
  useEffect(() => {
    if (shown) fade.value = withTiming(1, THUMB_FADE);
  }, [shown, fade]);
  const style = useAnimatedStyle(() => ({ opacity: fade.value }));
  return (
    <View style={[s.thumb, size !== 92 && { width: size, height: size, borderRadius: V2_RADIUS_SMALL }, dimmed && s.dim]} pointerEvents="none" testID="road-plan-thumb">
      {!shown ? <SkeletonBlock width={size} height={size} radius={size === 92 ? 16 : V2_RADIUS_SMALL} style={StyleSheet.absoluteFill} /> : null}
      <Animated.View style={[StyleSheet.absoluteFill, style]}>
        <RoadPlanMap line={line} stops={stops} start={start} small onReady={() => setMapReady(true)} />
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  line: { marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: CLAY.hairline },
  lineTx: { fontSize: 14.5, fontWeight: '400', color: CLAY.ink2, letterSpacing: -0.15 },
  lineHead: { fontWeight: '600', color: CLAY.ink },
  title: { fontSize: 15, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.2, marginBottom: 4 },
  titleMeta: { fontWeight: '400', color: CLAY.ink3 },
  toggleTx: { fontSize: 15, fontWeight: '500', color: CLAY.ink, letterSpacing: -0.2 },
  rowCard: { marginTop: 14 },
  rowMain: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, paddingRight: 16 },
  pressed: { opacity: 0.7 },
  thumb: { width: 92, height: 92, borderRadius: 16, overflow: 'hidden', backgroundColor: '#F2F1EE' },
  dim: { opacity: 0.4 },
  rowText: { flex: 1, minWidth: 0, gap: 3 },
  rowStop: { fontSize: 14, color: CLAY.ink3, letterSpacing: -0.1 },
  rowToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: CLAY.hairline,
  },
});

/** v2: righe senza card (come le righe con miniatura di Airbnb). */
const v = StyleSheet.create({
  line: { marginTop: 0 },
  lineTx: { ...V2_TYPE.meta },
  lineHead: { fontFamily: V2_TYPE.bodyStrong.fontFamily, color: V2.ink },
  main: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(10) },
  thumb: { width: V2_THUMB.row, height: V2_THUMB.row, borderRadius: V2_RADIUS_SMALL, overflow: 'hidden', backgroundColor: '#F7F7F7' },
  texts: { flex: 1, minWidth: 0, gap: 3 },
  title: { ...V2_TYPE.rowTitle },
  titleMeta: { fontFamily: V2_TYPE.rowDetail.fontFamily, color: V2.ink2 },
  stop: { ...V2_TYPE.rowDetail, fontSize: ab(14), lineHeight: ab(18) },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56, paddingVertical: ab(8) },
  toggleTx: { ...V2_TYPE.rowTitle },
});
