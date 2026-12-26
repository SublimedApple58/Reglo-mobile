import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { InteractionManager, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter, useSegments } from 'expo-router';
import Animated from 'react-native-reanimated';

import { studentSheetStack } from '../utils/studentSheetRoute';
import { Button, Cascade, CascadeItem, FormSheet, ListRow, ListSection, SkCard, SkDetailRows, SkText, SkThumbSection } from '../components/v2';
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
/** «pagellino fatto» o, a metà, «pagellino 3 voci su 5»: mai «3 su 5» da solo, che nel Percorso è un voto. */
function pagellinoDone(ev: { done: number; total: number }) {
  return ev.done >= ev.total ? 'pagellino fatto' : `pagellino ${ev.done} ${ev.done === 1 ? 'voce' : 'voci'} su ${ev.total}`;
}

/**
 * REG-663 (piano 005) — «Road»: tutto Road di un allievo, dalla riga «Road»
 * della sua scheda. Dati dalla cache del dettaglio allievo
 * (`useRoadStudent`): al tocco non parte nessuna chiamata.
 *
 * v2 (12/12/2026): titolo a sinistra; i tre numeri in una riga nera sotto
 * (fase 4 del piano road/001, 26/12: via il riquadro grigio); la mappa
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

  // Piano 013: ossi con la stessa impalcatura (numeri, punti critici, guide) finché i dati non ci sono, poi
  // UNA dissolvenza di 200 ms della `Cascade`; se i dati sono già in memoria, gli ossi stanno sopra al contenuto.
  const loading = data === undefined && !(failed && sid);
  const hotspots = data?.hotspots ?? [];
  const body =
    data === undefined && failed && sid ? (
      // REG-694: errore ≠ «Ancora nessuna guida».
      <Animated.View entering={ROAD_FADE_IN} testID="student-road-error" style={s.block}>
        <Text style={s.lead}>Non riesco a caricare le guide in Road. Controlla la connessione e riprova.</Text>
        <Button label="Riprova" variant="secondary" size="medium" onPress={() => retryRoadStudent(sid)} style={s.retry} testID="student-road-retry" />
      </Animated.View>
    ) : !loading && !items.length ? (
      <Text style={[s.lead, s.block]} testID="student-road-empty">
        {`Ancora nessuna guida in Road con ${first}. Le guide registrate con Road compaiono qui, con il percorso e le segnalazioni.`}
      </Text>
    ) : (
      <>
        {/* Fase 4 (piano road/001): i totali in tipografia, neri sotto il titolo, come `RoadHead` del web (via il riquadro). */}
        <CascadeItem index={0} bones={<SkText w={ab(230)} line={22} h={13} style={s.facts} />}>
          {!loading ? (
            <Text style={s.facts} testID="student-road-facts">
              {[
                `${formatKm(totals.meters)} km`,
                `${hoursOf(totals.sec)} ${totals.sec < 3600 ? 'min' : 'h'} di guida`,
                totals.markers === 1 ? '1 segnalazione' : `${totals.markers} segnalazioni`,
              ].join(' · ')}
            </Text>
          ) : null}
        </CascadeItem>
        {loading || hotspots.length ? (
          <CascadeItem
            index={1}
            bones={
              <View>
                <SkText w={130} line={24} h={16} style={s.boneSection} />
                <SkCard h={ab(180)} r={V2_RADIUS} />
                <SkDetailRows n={2} icon={false} top={ab(8)} />
              </View>
            }
          >
            {!loading ? (
              <>
                <Text style={s.section}>Punti critici</Text>
                <HotspotsMap hotspots={hotspots} />
                <HotspotsList hotspots={hotspots} />
              </>
            ) : null}
          </CascadeItem>
        ) : null}
        {data?.briefing?.lines.length ? (
          <CascadeItem index={2}>
            <Briefing briefing={data.briefing} />
          </CascadeItem>
        ) : null}
        <CascadeItem index={3} bones={<SkThumbSection n={3} top={ab(32)} titleGap={ab(12)} />}>
          {!loading ? (
            <>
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
            </>
          ) : null}
        </CascadeItem>
      </>
    );

  return (
    <Cascade fast={data !== undefined} pending={loading}>
      <FormSheet testID="student-road-sheet">
        <Text style={s.title} accessibilityRole="header">Road</Text>
        <View testID={loading ? 'student-road-skeleton' : undefined}>{body}</View>
      </FormSheet>
    </Cascade>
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
      <View style={s.thumb}>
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
          ) : pagellinoTodo(item) === false && item.evaluation ? ` · ${pagellinoDone(item.evaluation)}` : null}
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
  facts: { ...V2_TYPE.callout, color: V2.ink, marginTop: ab(4), fontVariant: ['tabular-nums'] },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(32), marginBottom: ab(12) },
  boneSection: { marginTop: ab(32), marginBottom: ab(12) },
  map: { height: ab(180), borderRadius: V2_RADIUS, overflow: 'hidden', backgroundColor: V2.fill },
  listTop: { marginTop: ab(8) },
  briefTitle: { ...V2_TYPE.callout, marginTop: -ab(4) },
  // Righe delle guide come i viaggi passati di Airbnb: quadrato 64 raggio 12, 16 di spazio.
  guide: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(10) },
  pressed: { opacity: 0.55 },
  thumb: { width: V2_THUMB.row, height: V2_THUMB.row, borderRadius: V2_RADIUS_SMALL, overflow: 'hidden', backgroundColor: V2.fill, alignItems: 'center', justifyContent: 'center' },
  thumbIcon: { width: ab(36), height: ab(36) },
  guideTexts: { flex: 1, minWidth: 0 },
  guideTitle: { ...V2_TYPE.rowTitle },
  guideSub: { ...V2_TYPE.rowDetail, fontSize: 14, marginTop: 3 },
  guideTodo: { color: V2.ink },
  more: { marginTop: ab(16) },
});
