import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter, useSegments } from 'expo-router';

import { Button, Cascade, CascadeItem, FormSheet, SkCard, SkText, SkThumbRow, TextLink } from '../../../src/components/v2';
import { studentSheetHref, studentSheetStack } from '../../../src/utils/studentSheetRoute';
import { RoadRouteMap, roadMarkerKey } from '../../../src/components/road/RoadMiniMap';
import { ROUTE_MAP_H, RouteMapFrame } from '../../../src/components/road/RouteMapFrame';
import { MARKER_ROW_V2_H, RoadMarkerRow, toMarkerItem } from '../../../src/components/road/RoadMarkerList';
import { roadRouteMapStore } from '../../../src/road/routeMapStore';
import { retryRoadPercorso } from '../../../src/road/openRoadPercorso';
import { guardPercorsoEdit } from '../../../src/road/percorsoEdit';
import { openRoadMarkerSheet } from '../../../src/road/markerEdit';
import { formatHm, formatKm, formatMinutes } from '../../../src/road/format';
import { formatShortDay, formatTime } from '../../../src/utils/date';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../../../src/theme/v2';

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
 * come la mappa di un annuncio Airbnb (tocco = mappa grande).
 *
 * Calmo (piano road/001 fase 4, 26/12/2026, come il dettaglio guida del web):
 * niente riquadro dei numeri (km e minuti in nero sotto l'orario), «Aggiungi»
 * come link accanto a «Segnalazioni» (niente footer), il pagellino a voci
 * «4 su 5», e in fondo in piccolo le note di servizio (mezzo, chi ha compilato
 * il pagellino, chiusura automatica).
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
  const markers = detail?.markers ?? [];
  const shown = markers.slice(0, MAX_MARKERS);
  const more = markers.length - shown.length;
  // REG-832: a guida finita le segnalazioni si correggono da qui («⋯») e se ne
  // aggiungono (mirino). Sulla guida di un collega prima l'avviso nativo.
  const editable = detail?.edit?.allowed === true;
  const canAdd = !!detail && editable && detail.track.length >= 2;
  // Piano road/001 fase 4, come `RoadSessionDetail` del web (6549e296): tre livelli.
  // 1) testata: il giorno, sotto orario e istruttore in grigio, i numeri in nero (niente riquadro);
  // 2) segnalazioni e pagellino; 3) in fondo, piccole, le note di servizio.
  const sub = detail && lesson
    ? [
        // Solo l'orario: i minuti stanno una volta sola, nei numeri sotto (quelli guidati, non quelli prenotati).
        `${formatTime(detail.startedAt)} – ${formatTime(detail.endedAt ?? lesson.endsAt)}`,
        lesson.instructor?.name ?? null,
      ].filter(Boolean).join(' · ')
    : '';
  const facts = detail ? `${formatKm(detail.distanceMeters)} km · ${formatMinutes(detail.durationSec)} min` : '';
  // Pagellino della guida (nei gruppi è per allievo: resta nel resoconto).
  const evaluation = detail && detail.mode !== 'group' ? detail.evaluation ?? null : null;
  const vehicle = lesson?.vehicle ? [lesson.vehicle.name, lesson.vehicle.plate?.toUpperCase() ?? null].filter(Boolean).join(' ') : null;
  const fineprint = detail
    ? [
        vehicle,
        !shown.length && !canAdd ? 'Nessuna segnalazione' : null,
        detail.mode === 'group'
          ? null
          : evaluation
            ? `Pagellino di ${firstName(lesson?.instructor?.name) || 'Istruttore'}, ${formatHm(evaluation.updatedAt)}`
            : 'Pagellino non compilato',
        detail.status === 'abandoned' || detail.autoClosed ? 'Chiusa in automatico' : null,
      ].filter(Boolean).join(' · ')
    : '';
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
      testID="road-percorso"
    >
      <Text style={s.title} accessibilityRole="header">
        {detail ? formatShortDay(detail.startedAt) : hint ? formatShortDay(hint.startedAt) : 'Percorso'}
      </Text>
      <CascadeItem index={0} bones={<PercorsoBones rows={detail ? shown.length : 2} section={detail ? shown.length > 0 || canAdd : true} />}>
        {detail && lesson ? (
          <>
        <Text style={s.lead} numberOfLines={1}>{sub}</Text>
        <Text style={s.facts}>{facts}</Text>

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

        {shown.length || canAdd ? (
          <View style={s.sectionHead}>
            <Text style={s.sectionTitle} numberOfLines={1}>
              {shown.length ? `Segnalazioni · ${markers.length}` : 'Nessuna segnalazione'}
            </Text>
            {canAdd ? (
              <TextLink action="Aggiungi" size="sm" align="left" onPress={onAdd} testID="road-percorso-add" />
            ) : null}
          </View>
        ) : null}
        {shown.length ? (
          <View style={s.rows}>
            {shown.map((m, i) => (
              <RoadMarkerRow key={roadMarkerKey(m)} item={toMarkerItem(m)} index={i} onMore={editable ? onMore : undefined} look="v2" />
            ))}
          </View>
        ) : null}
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

        {evaluation?.items.length ? (
          <View testID="road-percorso-pagellino">
            <View style={s.sectionHead}>
              <Text style={s.sectionTitle}>Pagellino</Text>
            </View>
            <View style={s.evalList}>
              {evaluation.items.map((it) => {
                const none = it.notApplicable || it.score == null;
                return (
                  <View key={it.label} style={s.evalRow}>
                    <Text style={s.evalLabel} numberOfLines={1}>{it.label}</Text>
                    <Text style={[s.evalValue, none && s.evalNone]}>{none ? 'Non valutata' : `${it.score} su ${it.scaleMax}`}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {fineprint ? <Text style={s.fineprint} testID="road-percorso-fineprint">{fineprint}</Text> : null}
          </>
        ) : null}
      </CascadeItem>
    </FormSheet>
    </Cascade>
  );
}

/** «Marco Rossi» → «Marco». */
const firstName = (name: string | null | undefined) => (name ?? '').trim().split(/\s+/)[0] ?? '';

/** Gli ossi del «Percorso» alle quote vere: orario e istruttore (4), numeri (2), mappa a tutta larghezza (24), sezione (32), righe. */
function PercorsoBones({ rows = 2, section = true }: { rows?: number; section?: boolean }) {
  return (
    <View testID="road-percorso-skeleton">
      <SkText w={ab(180)} line={22} h={13} style={s.lead} />
      <SkText w={ab(110)} line={22} h={13} style={s.facts} />
      <View style={[s.mapOuter, s.skMap]}>
        <SkCard h={ROUTE_MAP_H} r={0} />
      </View>
      {section ? (
        <View style={s.sectionHead}>
          <SkText w={150} line={24} h={16} />
        </View>
      ) : null}
      <View style={s.rows}>
        {Array.from({ length: rows }, (_, i) => <SkThumbRow key={i} i={i} small pad={(MARKER_ROW_V2_H - ab(48)) / 2} />)}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.callout, marginTop: ab(4) },
  // I numeri della guida in tipografia, neri (come `RoadHead` del web: «0,7 km · 12 min»).
  facts: { ...V2_TYPE.callout, color: V2.ink, marginTop: 2, fontVariant: ['tabular-nums'] },
  retry: { marginTop: ab(16) },
  mapOuter: { marginTop: ab(24) },
  skMap: { marginHorizontal: -V2_GUTTER },
  // Titolo di sezione con l'azione leggera a destra (`RoadSection` + `RoadTextAction` del web).
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ab(12), minHeight: 44, marginTop: ab(24) },
  sectionTitle: { ...V2_TYPE.sectionTitle, flex: 1, minWidth: 0 },
  rows: { marginTop: ab(4) },
  all: { marginTop: ab(16) },
  evalList: { marginTop: ab(4) },
  evalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ab(12), paddingVertical: ab(7) },
  evalLabel: { ...V2_TYPE.callout, flex: 1, minWidth: 0 },
  evalValue: { ...V2_TYPE.callout, color: V2.ink, fontVariant: ['tabular-nums'] },
  evalNone: { color: V2.ink2 },
  // Le note di servizio: in fondo, piccole, dopo un filo (`RoadFineprint` del web).
  fineprint: {
    ...V2_TYPE.meta,
    lineHeight: 20,
    marginTop: ab(24),
    paddingTop: ab(16),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: V2.line,
  },
});
