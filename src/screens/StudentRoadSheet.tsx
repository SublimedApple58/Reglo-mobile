import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { InteractionManager, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter, useSegments } from 'expo-router';
import Animated from 'react-native-reanimated';

import { studentSheetStack } from '../utils/studentSheetRoute';
import { Bone, Button, FormSheet, ListRow, ListSection, SkeletonPulse, StatBox } from '../components/v2';
import { HomeHotspotDisc, HomeHotspotPin } from '../components/road/RoadMapParts';
import { RoadVectorMap } from '../components/road/RoadVectorMap';
import { hasMapLibre } from '../road/maplibre';
import { RouteTile } from '../components/studentLesson/RouteThumb';
import { trackRegion } from '../components/road/RoadTabParts';
import { ROAD_FADE_IN } from '../road/motion';
import { openRoadPercorso } from '../road/openRoadPercorso';
import { formatKm } from '../road/format';
import { retryRoadStudent, useRoadStudentState } from '../road/avvioFlow';
import type { RoadBriefing, RoadStudentHotspot, RoadStudentItem } from '../types/regloApi';
import { V2, V2_RADIUS, V2_RADIUS_SMALL, V2_THUMB, V2_TYPE, ab } from '../theme/v2';
import { ANDROID_MUTED_STYLE } from '../road/night';
import { ROAD_ASSETS } from '../road/markerArt';
import { Image } from 'expo-image';

/** Guide mostrate prima di «Mostra tutte». */
const FIRST_GUIDES = 5;
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

function longDay(iso: string) {
  const t = new Date(iso).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  return t ? t[0].toUpperCase() + t.slice(1) : t;
}
function hoursOf(sec: number) {
  const h = sec / 3600;
  return h < 1 ? `${Math.round(sec / 60)}` : (Math.round(h * 2) / 2).toLocaleString('it-IT');
}
function guideLine(it: RoadStudentItem) {
  return [`${formatKm(it.distanceMeters)} km`, `${Math.max(1, Math.round(it.durationSec / 60))} min`].join(' · ');
}
/** R1: basta una voce votata. Da fare = «pagellino da compilare» in NERO
 *  (stessa parola della guida, regola «in nero solo ciò che c'è da fare»). */
function pagellinoTodo(it: RoadStudentItem): boolean | null {
  const ev = it.evaluation;
  return ev ? ev.done === 0 : null;
}

/**
 * REG-663 (piano 005) — «Road»: tutto Road di un allievo, dalla riga «Road»
 * della sua scheda. Dati dalla cache del dettaglio allievo
 * (`useRoadStudent`): al tocco non parte nessuna chiamata.
 *
 * v2 (12/12/2026): titolo a sinistra senza sottotitolo; i tre numeri nel
 * riquadro grigio a colonne (come «Check-in / Check-out» di Airbnb); la mappa
 * dei punti critici piatta, raggio 20, senza ombra (montata dopo la salita del
 * foglio); punti critici e «Da migliorare» come righe di dettaglio senza fili;
 * le guide come le righe dei viaggi di Airbnb: miniatura quadrata col
 * tracciato in SVG (mai una mappa in lista), giorno 16/600, riga grigia, e
 * «Mostra tutte» secondario in fondo.
 */
export function StudentRoadSheet() {
  const router = useRouter();
  const segments = useSegments() as string[];
  const stack = studentSheetStack(segments);
  const { studentId, name } = useLocalSearchParams<{ studentId: string; name?: string }>();
  const sid = studentId ? String(studentId) : null;
  const { data, failed } = useRoadStudentState(sid);
  const first = firstName(String(name ?? 'Allievo'));
  const [all, setAll] = useState(false);

  const items = useMemo(() => data?.items ?? [], [data]);
  const totals = useMemo(
    () => ({
      meters: items.reduce((n, it) => n + it.distanceMeters, 0),
      sec: items.reduce((n, it) => n + it.durationSec, 0),
      markers: items.reduce((n, it) => n + it.markerCount, 0),
    }),
    [items],
  );
  const shown = all ? items : items.slice(0, FIRST_GUIDES);
  const open = useCallback((id: string) => openRoadPercorso(router, stack, id), [router, stack]);

  const body =
    data === undefined && failed && sid ? (
      // REG-694: errore ≠ «Ancora nessuna guida».
      <Animated.View entering={ROAD_FADE_IN} testID="student-road-error" style={s.block}>
        <Text style={s.lead}>Non riesco a caricare le guide in Road. Controlla la connessione e riprova.</Text>
        <Button label="Riprova" variant="secondary" size="medium" onPress={() => retryRoadStudent(sid)} style={s.retry} testID="student-road-retry" />
      </Animated.View>
    ) : data === undefined ? (
      <SkeletonPulse style={s.block}>
        <View testID="student-road-skeleton">
          <Bone w="100%" h={ab(92)} r={ab(18)} />
          <Bone w="100%" h={ab(180)} r={V2_RADIUS} style={{ marginTop: ab(24) }} />
        </View>
      </SkeletonPulse>
    ) : !items.length ? (
      <Text style={[s.lead, s.block]} testID="student-road-empty">
        {`Ancora nessuna guida in Road con ${first}. Le guide registrate con Road compaiono qui, con il percorso e le segnalazioni.`}
      </Text>
    ) : (
      <Animated.View entering={ROAD_FADE_IN}>
        <StatBox
          style={s.stats}
          items={[
            { value: formatKm(totals.meters), unit: 'km', label: 'Distanza' },
            { value: hoursOf(totals.sec), unit: totals.sec < 3600 ? 'min' : 'h', label: 'Di guida' },
            { value: String(totals.markers), label: 'Segnalazioni' },
          ]}
        />
        {data?.hotspots?.length ? (
          <>
            <Text style={s.section}>Punti critici</Text>
            <HotspotsMap hotspots={data.hotspots} />
            <HotspotsList hotspots={data.hotspots} />
          </>
        ) : null}
        {data?.briefing?.lines.length ? <Briefing briefing={data.briefing} /> : null}
        <Text style={s.section}>{`Le guide · ${items.length}`}</Text>
        <View>
          {shown.map((it) => (
            <GuideRow key={it.id} item={it} onOpen={open} />
          ))}
        </View>
        {!all && items.length > FIRST_GUIDES ? (
          <Button
            label={`Mostra tutte (${items.length})`}
            variant="secondary"
            size="medium"
            onPress={() => setAll(true)}
            style={s.more}
            testID="student-road-more"
          />
        ) : null}
      </Animated.View>
    );

  return (
    <FormSheet testID="student-road-sheet">
      <Text style={s.title} accessibilityRole="header">Road</Text>
      {body}
    </FormSheet>
  );
}

/** Una guida: miniatura col tracciato (o l'icona Road), giorno, riga grigia. */
const GuideRow = React.memo(function GuideRow({ item, onOpen }: { item: RoadStudentItem; onOpen: (appointmentId: string) => void }) {
  return (
    <Pressable
      onPress={() => onOpen(item.appointmentId)}
      style={({ pressed }) => [s.guide, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={item.startedAt ? longDay(item.startedAt) : 'Guida'}
      testID="student-road-guide"
    >
      <View style={[s.thumb, trackRegion(item.thumb) ? s.thumbFill : null]}>
        {trackRegion(item.thumb) ? (
          <RouteTile track={item.thumb} size={V2_THUMB.row} />
        ) : (
          <Image source={ROAD_ASSETS.road} style={s.thumbIcon} contentFit="contain" />
        )}
      </View>
      <View style={s.guideTexts}>
        <Text style={s.guideTitle} numberOfLines={1}>{item.startedAt ? longDay(item.startedAt) : 'Guida'}</Text>
        <Text style={s.guideSub} numberOfLines={1}>
          {guideLine(item)}
          {pagellinoTodo(item) === true ? (
            <>
              {' · '}
              <Text style={s.guideTodo}>pagellino da compilare</Text>
            </>
          ) : pagellinoTodo(item) === false ? ' · pagellino fatto' : null}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={V2.ink2} />
    </Pressable>
  );
});

/**
 * REG-681: i suoi punti critici uno per uno, con l'andamento dei ripassi in
 * guida («Meglio» / «Ancora no»): in miglioramento, superato, o da lavorare.
 */
function hotspotSubtitle(h: RoadStudentHotspot): string {
  const errors = `${h.errors} ${h.errors === 1 ? 'errore' : 'errori'}`;
  const better = h.checks?.better ?? 0;
  const total = better + (h.checks?.worse ?? 0);
  const ripassi = total ? `, meglio ${better} su ${total}` : ` in ${h.sessions} ${h.sessions === 1 ? 'guida' : 'guide'}`;
  if (h.status === 'overcome') return `Superato · ${errors}${ripassi}`;
  if (h.status === 'improving') return `In miglioramento · ${errors}${ripassi}`;
  return `${errors}${ripassi}`;
}

const HotspotsList = React.memo(function HotspotsList({ hotspots }: { hotspots: RoadStudentHotspot[] }) {
  return (
    <ListSection flush first detail style={s.listTop}>
      {hotspots.slice(0, 8).map((h) => (
        <ListRow
          key={h.key}
          label={h.street ? `${h.label} · ${h.street}` : h.label}
          subtitle={hotspotSubtitle(h)}
          testID="student-road-hotspot"
        />
      ))}
    </ListSection>
  );
});

/** «Da migliorare»: il briefing delle ultime guide, righe con il segno a destra (nero). */
function Briefing({ briefing }: { briefing: RoadBriefing }) {
  return (
    <>
      <Text style={s.section}>Da migliorare</Text>
      <Text style={s.briefTitle}>{briefing.title}</Text>
      <ListSection flush first detail>
        {briefing.lines.map((l) => (
          <ListRow
            key={`${l.kind}-${l.label}`}
            label={l.label}
            subtitle={l.detail ? l.detail[0].toUpperCase() + l.detail.slice(1) : undefined}
            trailing={
              l.tone === 'bad' ? (
                <Ionicons name="arrow-up" size={18} color={V2.ink} accessibilityLabel="da migliorare" />
              ) : l.tone === 'good' ? (
                <Ionicons name="checkmark" size={19} color={V2.ink} accessibilityLabel="fatta bene" />
              ) : undefined
            }
          />
        ))}
      </ListSection>
    </>
  );
}

/** Regione che contiene i punti, con un minimo. */
function regionFor(pts: Array<{ lat: number; lng: number }>) {
  const lats = pts.map((p) => p.lat);
  const lngs = pts.map((p) => p.lng);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max((maxLat - minLat) * 2.4, 0.012),
    longitudeDelta: Math.max((maxLng - minLng) * 2.4, 0.012),
  };
}

/**
 * Una mappa sola coi suoi errori ripetuti (aloni + simbolo), ferma. Si monta
 * dopo la salita del foglio su un segnaposto della stessa misura e compare in
 * dissolvenza; i punti ci sono già al montaggio (niente figli che cambiano).
 */
const HotspotsMap = React.memo(function HotspotsMap({ hotspots }: { hotspots: RoadStudentHotspot[] }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    const task = InteractionManager.runAfterInteractions(() => {
      t = setTimeout(() => setMounted(true), 120);
    });
    return () => {
      task.cancel();
      if (t) clearTimeout(t);
    };
  }, []);
  const shown = hotspots.slice(0, 8);
  const [region] = useState(() => regionFor(shown));
  // Piano 002: MapLibre (tavola 49 A) se c'è il modulo nativo, se no la mappa di prima.
  const vector = hasMapLibre();
  const [initial] = useState(() => ({ fit: shown, padding: { top: 32, right: 32, bottom: 32, left: 32 }, minSpan: 0.012 }));
  const pins = useMemo(
    () =>
      shown
        .map((h, i) => ({ id: `p${h.key}`, lat: h.lat, lng: h.lng, node: <HomeHotspotDisc kind={h.kind} selected={i === 0} /> }))
        .reverse(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hotspots],
  );
  return (
    <View style={s.map}>
      {mounted && vector ? (
        <Animated.View entering={ROAD_FADE_IN} style={StyleSheet.absoluteFill} pointerEvents="none">
          <RoadVectorMap initial={initial} pins={pins} />
        </Animated.View>
      ) : mounted ? (
        <Animated.View entering={ROAD_FADE_IN} style={StyleSheet.absoluteFill}>
          <MapView
            style={StyleSheet.absoluteFill}
            initialRegion={region}
            mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
            customMapStyle={ANDROID_MUTED_STYLE}
            showsPointsOfInterests={false}
            showsBuildings={false}
            showsIndoors={false}
            showsCompass={false}
            showsScale={false}
            showsTraffic={false}
            toolbarEnabled={false}
            scrollEnabled={false}
            zoomEnabled={false}
            rotateEnabled={false}
            pitchEnabled={false}
            userInterfaceStyle="light"
          >
            {/* v2 (13/12/2026, Tiziano): niente aloni, pin puliti come la home di Road; il primo (più errori) nero, nessuna scritta sulla mappa. */}
            {shown.map((h, i) => (
              <HomeHotspotPin
                key={`p-${h.key}`}
                coordinate={{ latitude: h.lat, longitude: h.lng }}
                kind={h.kind}
                selected={i === 0}
              />
            ))}
          </MapView>
        </Animated.View>
      ) : null}
    </View>
  );
});

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  block: { marginTop: ab(16) },
  lead: { ...V2_TYPE.callout, lineHeight: 24 },
  retry: { marginTop: ab(16) },
  stats: { marginTop: ab(24) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(32), marginBottom: ab(12) },
  map: { height: ab(180), borderRadius: V2_RADIUS, overflow: 'hidden', backgroundColor: V2.fill },
  listTop: { marginTop: ab(8) },
  briefTitle: { ...V2_TYPE.callout, marginTop: -ab(4) },
  // Righe delle guide come i viaggi passati di Airbnb: quadrato 64 raggio 12, 16 di spazio.
  guide: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(10) },
  pressed: { opacity: 0.55 },
  thumb: { width: V2_THUMB.row, height: V2_THUMB.row, borderRadius: V2_RADIUS_SMALL, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  // Fondo grigio solo sotto il tracciato; l'icona di Road (senza percorso) sta sul bianco (niente box nel box, 16/12/2026).
  thumbFill: { backgroundColor: V2.fill },
  thumbIcon: { width: ab(48), height: ab(48) },
  guideTexts: { flex: 1, minWidth: 0 },
  guideTitle: { ...V2_TYPE.rowTitle },
  guideSub: { ...V2_TYPE.rowDetail, fontSize: 14, marginTop: 3 },
  guideTodo: { color: V2.ink },
  more: { marginTop: ab(16) },
});
