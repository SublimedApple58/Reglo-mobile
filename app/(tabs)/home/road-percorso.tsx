import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter, useSegments } from 'expo-router';

import { Bone, Button, Cascade, CascadeItem, FormSheet, SkCard, SkStatBox, SkText, SkThumbRow, StatBox } from '../../../src/components/v2';
import { studentSheetHref, studentSheetStack } from '../../../src/utils/studentSheetRoute';
import { RoadRouteMap, roadMarkerKey } from '../../../src/components/road/RoadMiniMap';
import { ROUTE_MAP_H, RouteMapFrame } from '../../../src/components/road/RouteMapFrame';
import { MARKER_ROW_V2_H, RoadMarkerRow, toMarkerItem } from '../../../src/components/road/RoadMarkerList';
import { countSentiments } from '../../../src/components/road/RoadSentiment';
import { roadRouteMapStore } from '../../../src/road/routeMapStore';
import { retryRoadPercorso } from '../../../src/road/openRoadPercorso';
import { guardPercorsoEdit } from '../../../src/road/percorsoEdit';
import { openRoadMarkerSheet } from '../../../src/road/markerEdit';
import { formatKm, formatMinutes } from '../../../src/road/format';
import { formatShortDay, formatTimeRange } from '../../../src/utils/date';
import { V2_GUTTER, V2_TYPE, ab } from '../../../src/theme/v2';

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

  const hint = pending?.hint ?? null;
  const status = detail ? 'ready' : pending?.status ?? 'loading';
  if (!detail && status !== 'loading') {
    return (
      <FormSheet
        contentKey={status}
        testID="road-percorso"
      >
        <Text style={s.title} accessibilityRole="header">{hint ? formatShortDay(hint.startedAt) : 'Percorso'}</Text>
        {status === 'empty' ? (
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

  const lesson = detail?.lesson ?? null;
  const who = lesson ? [lesson.instructor?.name ?? null, lesson.vehicle?.name ?? null].filter(Boolean).join(' · ') : '';
  const markers = detail?.markers ?? [];
  const shown = markers.slice(0, MAX_MARKERS);
  const more = markers.length - shown.length;
  const { good, bad } = countSentiments(markers);
  const moods = [good ? `${good} ${good === 1 ? 'fatta bene' : 'fatte bene'}` : null, bad ? `${bad} da migliorare` : null]
    .filter(Boolean)
    .join(' · ');
  // REG-832: a guida finita le segnalazioni si correggono da qui («⋯») e se ne
  // aggiungono (mirino). Sulla guida di un collega prima l'avviso nativo.
  const editable = detail?.edit?.allowed === true;
  const canAdd = !!detail && editable && detail.track.length >= 2;
  const onMore = (key: string) => {
    const m = detail?.markers.find((x) => roadMarkerKey(x) === key);
    if (!detail || !m) return;
    guardPercorsoEdit(detail, () =>
      openRoadMarkerSheet({ sessionId: detail.id, clientId: m.clientId, live: false, percorso: { stack } }),
    );
  };
  const onAdd = () => {
    if (detail) guardPercorsoEdit(detail, () => router.push(studentSheetHref(stack, 'road-aggiungi') as never));
  };

  // Skeleton col sistema unico (piano 013): finché i dati non ci sono gli ossi di orario, chi c'era, mappa,
  // numeri e segnalazioni stanno al posto del contenuto; poi una dissolvenza di 200 ms, niente si sposta.
  return (
    <Cascade pending={!detail}>
    <FormSheet
      contentKey="ready"
      cta={
        !detail ? (
          // REG-832: il posto di «Aggiungi segnalazione» c'è da subito nel footer.
          <Bone w="100%" h={ab(40)} r={12} />
        ) : canAdd ? (
          <Button label="Aggiungi segnalazione" variant="secondary" onPress={onAdd} testID="road-percorso-add" />
        ) : undefined
      }
      testID="road-percorso"
    >
      <Text style={s.title} accessibilityRole="header">
        {detail ? formatShortDay(detail.startedAt) : hint ? formatShortDay(hint.startedAt) : 'Percorso'}
      </Text>
      <CascadeItem index={0} bones={<PercorsoBones who={detail ? !!who : true} rows={detail ? shown.length : 2} moods={detail ? !!moods : true} />}>
        {detail && lesson ? (
          <>
        <Text style={s.lead}>{formatTimeRange(detail.startedAt, detail.endedAt ?? lesson.endsAt)}</Text>
        {who ? <Text style={s.who} numberOfLines={1}>{who}</Text> : null}

        {/*
          §4.1: niente zoom qui. Il foglio «Percorso» è un form sheet: una rotta
          spinta da qui finisce nello stack SOTTO il foglio (provato 12/12,
          la mappa compariva dietro). La mappa grande resta a tutto schermo.
        */}
        {/* La stessa mappa del foglio della guida fatta dell'allievo (piano 007): `RouteMapFrame`. */}
        <RouteMapFrame
          onPress={() => router.push(studentSheetHref(stack, 'road-map') as never)}
          style={s.mapOuter}
          testID="road-percorso-map"
        >
          <RoadRouteMap
            track={detail.track}
            markers={detail.markers}
            stops={detail.stops}
            ghost={false}
            style={{ height: ROUTE_MAP_H }}
          />
        </RouteMapFrame>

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
          </>
        ) : null}
      </CascadeItem>
    </FormSheet>
    </Cascade>
  );
}

/** Gli ossi del «Percorso» alle quote vere: riga 16/22 (4), chi c'era (2), mappa a tutta larghezza (24), numeri (16), titolo (32), righe 72. */
function PercorsoBones({ who = true, rows = 2, moods = true }: { who?: boolean; rows?: number; moods?: boolean }) {
  return (
    <View testID="road-percorso-skeleton">
      <SkText w={ab(120)} line={22} h={13} style={s.lead} />
      {who ? <SkText w={ab(180)} line={22} h={13} style={s.who} /> : null}
      <View style={[s.mapOuter, s.skMap]}>
        <SkCard h={ROUTE_MAP_H} r={0} />
      </View>
      <SkStatBox cols={3} top={ab(16)} />
      <SkText w={130} line={24} h={16} style={s.section} />
      {moods ? <SkText w={ab(150)} line={18} h={11} style={s.moods} /> : null}
      <View style={s.rows}>
        {Array.from({ length: rows }, (_, i) => <SkThumbRow key={i} i={i} small pad={(MARKER_ROW_V2_H - ab(48)) / 2} />)}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.callout, marginTop: ab(4) },
  who: { ...V2_TYPE.callout, marginTop: 2 },
  retry: { marginTop: ab(16) },
  mapOuter: { marginTop: ab(24) },
  skMap: { marginHorizontal: -V2_GUTTER },
  stats: { marginTop: ab(16) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(32) },
  moods: { ...V2_TYPE.meta, marginTop: ab(4) },
  rows: { marginTop: ab(8) },
  all: { marginTop: ab(16) },
});
