import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSegments } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { FormSheet } from '../components/SheetScaffold';
import { FormSheet as FormSheetV2 } from '../components/v2';
import { V2, V2_RADIUS, V2_TYPE, ab } from '../theme/v2';
import { formatShortDay } from '../utils/date';
import { RoadRouteMap, roadMarkerKey } from '../components/road/RoadMiniMap';
import { MARKER_ROW_V2_H, RoadMarkerRow, toMarkerItem, type RoadMarkerItem } from '../components/road/RoadMarkerList';
import { CLAY, CLAY_SHADOW } from '../theme';
import { SHEET_NIGHT, SHEET_NIGHT_SHADOW, useSheetNight } from '../theme/night';
import { lessonStudentName, useRoadSelector } from '../road/roadStore';
import { roadRouteMapStore } from '../road/routeMapStore';
import { openRoadMarkerSheet } from '../road/markerEdit';
import { guardPercorsoEdit } from '../road/percorsoEdit';
import { studentSheetStack } from '../utils/studentSheetRoute';
import { dayLabel } from '../road/format';
import type { RoadMarker, RoadStop } from '../types/regloApi';

const ROW_H = 58;

/**
 * REG-715 — «Tutte le segnalazioni» di una guida: UNA mappa fissa in alto e
 * l'elenco intero sotto (FlatList, righe memo). Tocco su una riga = la mappa
 * va sul segnaposto e lo ingrandisce; tocco su un segnaposto = l'elenco scorre
 * alla sua riga; tocco sulla mappa vuota = di nuovo tutto il percorso.
 * - `summary` (riepilogo a fine guida): dati vivi dello store Road, «⋯»
 *   corregge (cambia segno, elimina; anche senza rete, REG-714).
 * - `percorso` (storico, dettaglio guida): dati del foglio «Percorso». REG-832:
 *   a guida finita «⋯» corregge anche qui (`detail.edit.allowed`).
 */
export function RoadMarkersSheet({ source }: { source: 'summary' | 'percorso' }) {
  // v2 (12/12/2026): dallo storico (scheda allievo, dettaglio guida). Il
  // riepilogo di fine guida resta com'è finché non si rifà Road dal vivo.
  const v2 = source === 'percorso';
  // Ricca 7: aperto da Road di notte (fuori da Road sempre false).
  const night = useSheetNight();
  const summary = useRoadSelector((s) => s.summary);
  const live = useSyncExternalStore(roadRouteMapStore.subscribe, roadRouteMapStore.get);
  // Il percorso resta fermo finché il foglio è aperto (come il foglio «Percorso»).
  const [percorso, setPercorso] = useState(() => live);
  // REG-832: la stessa guida riletta dopo una modifica.
  useEffect(() => {
    if (live && percorso && live !== percorso && live.id === percorso.id) setPercorso(live);
  }, [live, percorso]);
  const stack = studentSheetStack(useSegments() as string[]);

  const data: {
    sessionId: string;
    title: string;
    markers: RoadMarker[];
    track: Array<[number, number, number]>;
    stops?: RoadStop[];
  } | null =
    source === 'summary'
      ? summary
        ? {
            sessionId: summary.id,
            title: `${lessonStudentName(summary.lesson)} · ${dayLabel(summary.lesson.startsAt).toLowerCase()}`,
            markers: summary.markers,
            track: summary.track,
            stops: summary.stops,
          }
        : null
      : percorso
        ? {
            sessionId: percorso.id,
            title: dayLabel(percorso.startedAt),
            markers: percorso.markers,
            track: percorso.track,
            stops: percorso.stops,
          }
        : null;

  const markers = data?.markers;
  const items = useMemo(() => (markers ?? []).map(toMarkerItem), [markers]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Scelta sparita (segnalazione eliminata): nessuna scelta.
  const selected = selectedId && items.some((i) => i.key === selectedId) ? selectedId : null;

  const listRef = useRef<FlatList<RoadMarkerItem>>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const onRow = useCallback((key: string) => {
    void Haptics.selectionAsync();
    setSelectedId((prev) => (prev === key ? null : key));
  }, []);

  const onSelect = useCallback((key: string) => setSelectedId(key), []);

  const onPin = useCallback((key: string) => {
    void Haptics.selectionAsync();
    setSelectedId(key);
    const index = itemsRef.current.findIndex((i) => i.key === key);
    if (index >= 0) listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true });
  }, []);

  const onMap = useCallback(() => setSelectedId(null), []);

  const sessionId = data?.sessionId;
  const correctable = source === 'summary' || percorso?.edit?.allowed === true;
  const onMore = useCallback(
    (key: string) => {
      const m = (markers ?? []).find((x) => roadMarkerKey(x) === key);
      if (!m || !sessionId) return;
      if (source === 'summary') return openRoadMarkerSheet({ sessionId, clientId: m.clientId, live: false });
      if (!percorso) return;
      guardPercorsoEdit(percorso, () =>
        openRoadMarkerSheet({ sessionId, clientId: m.clientId, live: false, percorso: { stack } }),
      );
    },
    [markers, sessionId, source, percorso, stack],
  );

  const renderItem = useCallback(
    ({ item, index }: { item: RoadMarkerItem; index: number }) => (
      <RoadMarkerRow
        item={item}
        index={index}
        // v2: la riga apre il foglio e accende il punto sulla mappa (al ritorno resta acceso).
        onPress={v2 && correctable ? onSelect : onRow}
        onMore={correctable ? onMore : undefined}
        selected={item.key === selected}
        look={v2 ? 'v2' : undefined}
      />
    ),
    [onRow, onSelect, onMore, correctable, selected, v2],
  );

  if (!data) return <View style={[s.root, night && { backgroundColor: SHEET_NIGHT.bg }]} />;

  const n = data.markers.length;
  const rowH = v2 ? MARKER_ROW_V2_H : ROW_H;
  const list = {
    data: items,
    renderItem,
    keyExtractor: (i: RoadMarkerItem) => i.key,
    extraData: selected,
    getItemLayout: (_: unknown, index: number) => ({ length: rowH, offset: rowH * index, index }),
    initialNumToRender: 12,
    windowSize: 7,
  };
  if (v2 && percorso) {
    // Titolo a sinistra e mappa fissi in alto, l'elenco scorre sotto (niente sottotitolo di testata).
    return (
      <FormSheetV2
        testID="road-markers-sheet"
        listRef={listRef}
        fixedTop={
          <View>
            <Text style={w.title} accessibilityRole="header">{n === 1 ? '1 segnalazione' : `${n} segnalazioni`}</Text>
            <Text style={w.lead}>{formatShortDay(percorso.startedAt)}</Text>
            <View style={w.mapWrap}>
              <RoadRouteMap
                track={data.track}
                markers={data.markers}
                stops={data.stops}
                selectedId={selected}
                onPressMarker={onPin}
                onPressMap={onMap}
                style={StyleSheet.absoluteFill}
              />
            </View>
          </View>
        }
        list={list}
      />
    );
  }
  return (
    <FormSheet
      title={n === 1 ? '1 segnalazione' : `${n} segnalazioni`}
      subtitle={data.title}
      testID="road-markers-sheet"
      listRef={listRef}
      fixedTop={
        // La mappa si ritaglia nel figlio: l'ombra clay sta sul contenitore.
        <View style={[s.mapWrap, night ? [{ backgroundColor: SHEET_NIGHT.surface }, SHEET_NIGHT_SHADOW.raise] : CLAY_SHADOW.raise]}>
          <RoadRouteMap
            track={data.track}
            markers={data.markers}
            stops={data.stops}
            selectedId={selected}
            onPressMarker={onPin}
            onPressMap={onMap}
            style={s.map}
          />
        </View>
      }
      list={list}
    />
  );
}

const s = StyleSheet.create({
  root: { backgroundColor: CLAY.bg },
  mapWrap: { borderRadius: 24, backgroundColor: CLAY.surface, marginTop: 2, marginBottom: 8 },
  map: { height: 236, borderRadius: 24, overflow: 'hidden' },
});

const w = StyleSheet.create({
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.callout, marginTop: ab(4) },
  mapWrap: { height: ab(236), borderRadius: V2_RADIUS, overflow: 'hidden', backgroundColor: V2.fill, marginTop: ab(20), marginBottom: ab(8) },
});
