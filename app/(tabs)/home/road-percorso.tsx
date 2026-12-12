import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useSegments } from 'expo-router';
import Animated from 'react-native-reanimated';

import { Bone, Button, FormSheet, SkeletonPulse, StatBox } from '../../../src/components/v2';
import { studentSheetHref, studentSheetStack } from '../../../src/utils/studentSheetRoute';
import { RoadRouteMap, roadMarkerKey } from '../../../src/components/road/RoadMiniMap';
import { RoadMarkerRow, toMarkerItem } from '../../../src/components/road/RoadMarkerList';
import { countSentiments } from '../../../src/components/road/RoadSentiment';
import { roadRouteMapStore } from '../../../src/road/routeMapStore';
import { retryRoadPercorso } from '../../../src/road/openRoadPercorso';
import { guardPercorsoEdit } from '../../../src/road/percorsoEdit';
import { openRoadMarkerSheet } from '../../../src/road/markerEdit';
import { formatKm, formatMinutes } from '../../../src/road/format';
import { ROAD_FADE_IN } from '../../../src/road/motion';
import { formatShortDay, formatTimeRange } from '../../../src/utils/date';
import { V2, V2_RADIUS, V2_TYPE, ab } from '../../../src/theme/v2';

/** Le prime righe; l'elenco intero con la mappa è «Mostra tutte» (REG-715). */
const MAX_MARKERS = 3;

/**
 * REG-638 — «Percorso» di una guida Road (dettaglio guida, scheda allievo,
 * storico). Form sheet alto quanto il contenuto (FORM_SHEET).
 * REG-694: si apre al tocco, prima dei dati (scheletro della stessa forma);
 * errore ≠ vuoto: l'errore ha «Riprova», il vuoto lo dice.
 *
 * v2 (12/12/2026), come il foglio «Guida»: titolo = il giorno corto
 * («Mar 10 nov»), sotto l'orario e chi c'era in grigio (niente sottotitolo di
 * testata); la mappa piatta raggio 20 col tasto «espandi» in alto a destra
 * come la mappa di un annuncio Airbnb (tocco = mappa grande); i numeri nel
 * riquadro grigio a colonne; le segnalazioni come righe di dettaglio col segno
 * in parole, «Mostra tutte» secondario; «Aggiungi segnalazione» secondario nel
 * footer.
 */
export default function RoadPercorsoSheet() {
  const router = useRouter();
  const segments = useSegments() as string[];
  const stack = studentSheetStack(segments);
  const live = useSyncExternalStore(roadRouteMapStore.subscribe, roadRouteMapStore.get);
  const pending = useSyncExternalStore(roadRouteMapStore.subscribe, roadRouteMapStore.pending);
  // Arrivati, i dati restano fermi finché il foglio è aperto (la mappa grande
  // può riscrivere lo store sotto).
  const [detail, setDetail] = useState(() => (pending ? null : live));
  useEffect(() => {
    if (pending || !live || live === detail) return;
    // REG-832: la stessa guida riletta dopo una modifica alle segnalazioni.
    if (!detail || live.id === detail.id) setDetail(live);
  }, [detail, pending, live]);

  if (!detail) {
    const hint = pending?.hint ?? null;
    const status = pending?.status ?? 'loading';
    return (
      <FormSheet
        contentKey={status}
        // REG-832: il posto di «Aggiungi segnalazione» c'è da subito nel footer,
        // così il foglio non cambia altezza all'arrivo dei dati.
        cta={status === 'loading' ? <Bone w="100%" h={ab(40)} r={12} /> : undefined}
        testID="road-percorso"
      >
        <Text style={s.title} accessibilityRole="header">{hint ? formatShortDay(hint.startedAt) : 'Percorso'}</Text>
        {status === 'loading' ? (
          // Stessa forma del contenuto: il foglio non cambia altezza all'arrivo.
          <SkeletonPulse>
            <View testID="road-percorso-skeleton">
              <Bone w={ab(180)} h={14} style={s.skLine} />
              <Bone w="100%" h={ab(200)} r={V2_RADIUS} style={s.mapOuter} />
              <Bone w="100%" h={ab(92)} r={ab(18)} style={s.stats} />
              {[0, 1].map((i) => (
                <View key={i} style={s.skRow}>
                  <Bone w={44} h={44} r={12} />
                  <Bone w="55%" h={14} />
                </View>
              ))}
            </View>
          </SkeletonPulse>
        ) : status === 'empty' ? (
          <Text style={s.lead} testID="road-percorso-empty">
            Questa guida non ha un percorso registrato.
          </Text>
        ) : (
          <View testID="road-percorso-error">
            <Text style={s.lead}>Percorso non caricato. Controlla la connessione e riprova.</Text>
            <Button label="Riprova" variant="secondary" size="medium" onPress={retryRoadPercorso} style={s.retry} testID="road-percorso-retry" />
          </View>
        )}
      </FormSheet>
    );
  }

  const lesson = detail.lesson;
  const who = [lesson.instructor?.name ?? null, lesson.vehicle?.name ?? null].filter(Boolean).join(' · ');
  const shown = detail.markers.slice(0, MAX_MARKERS);
  const more = detail.markers.length - shown.length;
  const { good, bad } = countSentiments(detail.markers);
  const moods = [good ? `${good} ${good === 1 ? 'fatta bene' : 'fatte bene'}` : null, bad ? `${bad} da migliorare` : null]
    .filter(Boolean)
    .join(' · ');
  // REG-832: a guida finita le segnalazioni si correggono da qui («⋯») e se ne
  // aggiungono (mirino). Sulla guida di un collega prima l'avviso nativo.
  const editable = detail.edit?.allowed === true;
  const canAdd = editable && detail.track.length >= 2;
  const onMore = (key: string) => {
    const m = detail.markers.find((x) => roadMarkerKey(x) === key);
    if (!m) return;
    guardPercorsoEdit(detail, () =>
      openRoadMarkerSheet({ sessionId: detail.id, clientId: m.clientId, live: false, percorso: { stack } }),
    );
  };
  const onAdd = () => guardPercorsoEdit(detail, () => router.push(studentSheetHref(stack, 'road-aggiungi') as never));

  return (
    <FormSheet
      contentKey="ready"
      cta={
        canAdd ? (
          <Button label="Aggiungi segnalazione" variant="secondary" onPress={onAdd} testID="road-percorso-add" />
        ) : undefined
      }
      testID="road-percorso"
    >
      <Animated.View entering={ROAD_FADE_IN}>
        <Text style={s.title} accessibilityRole="header">{formatShortDay(detail.startedAt)}</Text>
        <Text style={s.lead}>{formatTimeRange(detail.startedAt, detail.endedAt ?? lesson.endsAt)}</Text>
        {who ? <Text style={s.who} numberOfLines={1}>{who}</Text> : null}

        {/*
          §4.1: niente zoom qui. Il foglio «Percorso» è un form sheet: una rotta
          spinta da qui finisce nello stack SOTTO il foglio (provato 12/12,
          la mappa compariva dietro). La mappa grande resta a tutto schermo.
        */}
        <Pressable
          onPress={() => router.push(studentSheetHref(stack, 'road-map') as never)}
          accessibilityRole="button"
          accessibilityLabel="Apri la mappa"
          testID="road-percorso-map"
          style={({ pressed }) => [s.mapOuter, pressed && s.pressed]}
        >
          <View style={s.map}>
            <RoadRouteMap track={detail.track} markers={detail.markers} stops={detail.stops} style={StyleSheet.absoluteFill} />
            <View style={s.expand} pointerEvents="none">
              <Ionicons name="expand-outline" size={17} color={V2.ink} />
            </View>
          </View>
        </Pressable>

        <StatBox
          style={s.stats}
          items={[
            { value: formatKm(detail.distanceMeters), unit: 'km', label: 'Distanza' },
            { value: formatMinutes(detail.durationSec), unit: 'min', label: 'Di guida' },
            { value: String(detail.markers.length), label: 'Segnalazioni' },
          ]}
        />

        <Text style={s.section}>Segnalazioni</Text>
        {moods ? <Text style={s.moods}>{moods}</Text> : null}
        {shown.length ? (
          <View style={s.rows}>
            {shown.map((m, i) => (
              <RoadMarkerRow key={roadMarkerKey(m)} item={toMarkerItem(m)} index={i} onMore={editable ? onMore : undefined} look="v2" />
            ))}
          </View>
        ) : (
          <Text style={s.lead}>Nessuna segnalazione in questa guida.</Text>
        )}
        {more > 0 ? (
          <Button
            label={`Mostra tutte (${detail.markers.length})`}
            variant="secondary"
            size="medium"
            onPress={() => router.push(studentSheetHref(stack, 'road-segnalazioni') as never)}
            style={s.all}
            testID="road-percorso-all"
          />
        ) : null}
      </Animated.View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.callout, marginTop: ab(4) },
  who: { ...V2_TYPE.callout, marginTop: 2 },
  retry: { marginTop: ab(16) },
  mapOuter: { marginTop: ab(24) },
  map: { height: ab(200), borderRadius: V2_RADIUS, overflow: 'hidden', backgroundColor: V2.fill },
  pressed: { opacity: 0.85 },
  // Tasto «espandi» della mappa di un annuncio Airbnb: cerchio bianco 32 in alto a destra.
  expand: {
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
  stats: { marginTop: ab(16) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(32) },
  moods: { ...V2_TYPE.meta, marginTop: ab(4) },
  rows: { marginTop: ab(8) },
  all: { marginTop: ab(16) },
  skLine: { marginTop: ab(10) },
  skRow: { flexDirection: 'row', alignItems: 'center', gap: 16, height: 72 },
});
