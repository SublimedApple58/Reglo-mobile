import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { ROUTE_DASH, ROUTE_EXTENT, ROUTE_HALO, ROUTE_INK } from '../../road/mapStyle';
import { SHEET_NIGHT, useSheetNight } from '../../theme/night';
import { markerExtent } from '../../road/markerExtent';
import { arrowCovered, arrowsAlong, RouteEndView, MarkerDiscSelectedView, MarkerDiscView, StopGlyph } from './RoadMapParts';
import { RoadArrowLayer, type ArrowLayerHandle } from './RoadArrowLayer';
import { RoadVectorMap, type RoadVectorMapRef, type RoadVectorPin, type VectorLineSpec } from './RoadVectorMap';
import { dataSignature, GHOST_INK, GHOST_INK_NIGHT, roadMarkerKey, UNDER_INK, type RoadRouteMapProps } from './RoadMiniMap';

type LatLng = { latitude: number; longitude: number };

/** Zoom (scala Google, come react-native-maps) sulla segnalazione scelta: ~400 m. */
const FOCUS_ZOOM = 16.6;
const FLY_MS = 300;
/** `rise`: dopo la dissolvenza del disegno (320 ms) la mappa si inclina in 450 ms. */
const RISE_DELAY_MS = 340;
const RISE_MS = 450;
/** Tratto di una segnalazione «zona»: solo la linea rossa, niente alone (mappe di Road). */
const EXTENT_INK = ROUTE_EXTENT;

/**
 * Piano 002 — `RoadRouteMap` su MapLibre: la stessa mappa del percorso di una
 * guida finita (miniature, riepilogo, «Percorso» a tutto schermo), stile
 * pastello. Differenze dal ripiego react-native-maps, volute:
 * - nessuna scritta sulla mappa: le segnalazioni sono sempre dischi, la
 *   scelta è il disco nero grande (niente fumetto con l'etichetta), la sosta
 *   è solo il suo segno (niente «Sosta 7 min»); il dettaglio sta nel foglio;
 * - le zone hanno solo la linea rossa, senza alone;
 * - niente «© OpenStreetMap» in vista (sta in «Informazioni»);
 * - MapLibre non ha il crash di AIRMap: i pin cambiano senza rimontare la
 *   mappa e la scelta è un pin vero, non una vista proiettata sopra.
 * Le frecce del verso restano `RoadArrowLayer` (proiettate a mappa ferma).
 */
export function RoadRouteVectorMap({
  track,
  markers,
  stops,
  ink,
  interactive = false,
  style,
  edgePadding = 26,
  selectedId = null,
  onPressMarker,
  onPressMap,
  insets,
  segments,
  ghost = true,
  under,
  camera,
  relief: reliefProp,
  rise = false,
  exam = false,
  onRendered,
}: RoadRouteMapProps) {
  const ref = useRef<RoadVectorMapRef>(null);
  const size = useRef({ w: 0, h: 0 });
  const arrowsRef = useRef<ArrowLayerHandle>(null);
  const night = useSheetNight();
  const insetTop = insets?.top ?? 0;
  const insetBottom = insets?.bottom ?? 0;
  const cameraRef = useRef(camera);
  const { sig, data, lines, pins } = useRouteScene({ track, markers, stops, ink, interactive, segments, ghost, under, selectedId, onPressMarker, night, exam });
  const hasPress = !!onPressMarker;
  const relief = reliefProp ?? ((interactive || hasPress) && !camera);

  const fitPadding = useMemo(
    () => ({ top: edgePadding + 26, right: edgePadding, bottom: edgePadding, left: edgePadding }),
    [edgePadding],
  );
  const inset = useMemo(
    () => (insetTop || insetBottom ? { top: insetTop, right: 0, bottom: insetBottom, left: 0 } : undefined),
    [insetTop, insetBottom],
  );
  const selected = selectedId ? markers.find((m) => roadMarkerKey(m) === selectedId) ?? null : null;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  // `rise`: finché la mappa non si è alzata resta ferma sull'inquadratura piatta del disegno sotto.
  const risen = useRef(!(rise && relief));
  const place = useCallback(
    (animated: boolean, ms = FLY_MS) => {
      // Camera fissa (copertina): l'inquadratura la decide chi la passa.
      if (cameraRef.current || !risen.current) return;
      const sel = selectedRef.current;
      arrowsRef.current?.hide();
      if (sel) {
        ref.current?.animateCamera({ center: { latitude: sel.lat, longitude: sel.lng }, zoom: FOCUS_ZOOM }, { duration: animated ? ms : 0 });
      } else if (data.all.length >= 2) {
        ref.current?.fit(
          data.all.map((p) => ({ lat: p.latitude, lng: p.longitude })),
          fitPadding,
          animated ? ms : 0,
        );
      }
    },
    [data, fitPadding],
  );

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    place(true);
  }, [selectedId, selected?.lat, selected?.lng, place]);

  const touchable = interactive || hasPress || !!onPressMap;
  const initial = useMemo(
    () =>
      camera
        ? { center: camera.center, zoom: camera.zoom, flat: true }
        : data.all.length
        ? { fit: data.all.map((p) => ({ lat: p.latitude, lng: p.longitude })), padding: fitPadding, minSpan: 0.003, flat: !risen.current }
        : { center: { lat: 45.0703, lng: 7.6869 }, zoom: 13 },
    // Inquadratura di partenza: quella del primo montaggio.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  return (
    <View
      style={[styles.wrap, night && { backgroundColor: SHEET_NIGHT.surface }, style]}
      pointerEvents={touchable ? 'auto' : 'none'}
      onLayout={(e) => {
        size.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height };
        setTimeout(() => place(false), 60);
      }}
    >
      <RoadVectorMap
        ref={ref}
        night={night}
        relief={relief}
        initial={initial}
        inset={camera ? undefined : inset}
        lines={lines}
        pins={pins}
        interactive={interactive}
        onPressMap={onPressMap}
        onUserMove={() => arrowsRef.current?.hide()}
        onRegion={() => arrowsRef.current?.place()}
        onReady={() => setTimeout(() => arrowsRef.current?.place(), 150)}
        onRendered={() => {
          onRendered?.();
          if (risen.current) return;
          // Il disegno piatto ha lasciato il posto alla mappa (dissolvenza di chi la monta): ora si alza.
          setTimeout(() => {
            risen.current = true;
            place(true, RISE_MS);
          }, RISE_DELAY_MS);
        }}
      />
      <RoadArrowLayer key={sig} ref={arrowsRef} mapRef={ref} arrows={data.arrows} sizeRef={size} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', backgroundColor: '#FFFFFF' },
});

/**
 * La scena del percorso (linee e pin) di `RoadRouteVectorMap`, in un hook a sé:
 * la usa anche il disegno della copertina (`RouteCoverArt`) che sta al posto
 * della mappa finché le tessere non sono pronte, così i due coincidono al pixel
 * (Tiziano 13/12/2026: nessuno stacco fra anteprima e mappa).
 */
export function useRouteScene({
  track,
  markers,
  stops,
  ink,
  interactive = false,
  segments,
  ghost = true,
  under,
  selectedId = null,
  onPressMarker,
  night,
  exam = false,
}: Pick<RoadRouteMapProps, 'track' | 'markers' | 'stops' | 'ink' | 'interactive' | 'segments' | 'ghost' | 'under' | 'selectedId' | 'onPressMarker' | 'exam'> & {
  night: boolean;
}) {
  const width = interactive ? 6 : 5;
  const segSig = segments ? segments.map((g) => `${g.length}:${g[0]?.[2] ?? ''}`).join(',') : '-';
  const sig = `${dataSignature(track, markers, stops)}#${segSig}#${ghost ? 'g' : 's'}#${under?.length ?? 0}`;
  const data = useMemo(() => {
    const coords: LatLng[] = track.map(([latitude, longitude]) => ({ latitude, longitude }));
    const underCoords: LatLng[] = (under ?? []).map(([latitude, longitude]) => ({ latitude, longitude }));
    const all = [...coords, ...underCoords, ...markers.map((m) => ({ latitude: m.lat, longitude: m.lng }))];
    let total = 0;
    for (let i = 1; i < coords.length; i++) {
      const a = coords[i - 1];
      const b = coords[i];
      total += Math.hypot((b.latitude - a.latitude) * 111_320, (b.longitude - a.longitude) * 111_320 * Math.cos((a.latitude * Math.PI) / 180));
    }
    const segs = segments ? segments.map((g) => g.map(([latitude, longitude]) => ({ latitude, longitude }))) : null;
    const arrowLines = segs && !ghost ? segs : [coords];
    const arrows = arrowLines.flatMap((line) => arrowsAlong(line, Math.max(20, total / 80), Math.max(30, total / 160)).filter((a) => !arrowCovered(line, a)));
    const extents = markers
      .filter((m) => m.extentM)
      .map((m) => m.extent ?? markerExtent(track, { lat: m.lat, lng: m.lng, recordedAtMs: Date.parse(m.recordedAt), extentM: m.extentM }))
      .filter((l): l is Array<[number, number]> => !!l && l.length >= 2)
      .map((l) => l.map(([latitude, longitude]) => ({ latitude, longitude })));
    return { coords, underCoords, all, segs, arrows, extents };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  const lines = useMemo<VectorLineSpec[]>(() => {
    const trackLine = (id: string, coords: LatLng[], color?: string): VectorLineSpec => ({
      id,
      coords,
      color: color ?? (night ? '#F2F2F2' : ROUTE_INK),
      width,
      casing: {
        color: night ? '#0A0A0A' : ROUTE_HALO,
        width: color || night ? width + 5 : width + 4,
      },
    });
    const out: VectorLineSpec[] = [];
    if (data.underCoords.length > 1) {
      // Il resto dell'uscita: grafite chiara sul suo alone, come gli strati «soft» del web.
      const w = interactive ? 3.5 : 3;
      out.push({
        id: 'route-under',
        coords: data.underCoords,
        color: night ? GHOST_INK_NIGHT : UNDER_INK,
        width: w,
        casing: night ? undefined : { color: ROUTE_HALO, width: w + 3 },
      });
    }
    if (exam) {
      // R4 Road Exam: tratteggio grafite sull'alone bianco come i percorsi d'esame del web (26/12/2026, via il viola).
      out.push({
        id: 'route-track',
        coords: data.coords,
        color: night ? '#F2F2F2' : ROUTE_DASH,
        width: 3,
        casing: { color: night ? '#0A0A0A' : ROUTE_HALO, width: 6.5 },
        dash: [2.2, 1.5],
      });
    } else if (!(data.segs && !ghost)) out.push(trackLine('route-track', data.coords, data.segs ? (night ? GHOST_INK_NIGHT : GHOST_INK) : ink));
    (data.segs ?? []).forEach((pts, i) => out.push(trackLine(`route-seg-${i}`, pts, ink)));
    data.extents.forEach((pts, i) => out.push({ id: `route-ext-${i}`, coords: pts, color: EXTENT_INK, width: interactive ? 4.5 : 3.5 }));
    return out;
  }, [data, night, ink, ghost, interactive, width, exam]);

  const pressRef = useRef(onPressMarker);
  pressRef.current = onPressMarker;
  const hasPress = !!onPressMarker;
  /*
   * Fase 3 (piano road/001): i segnaposti si costruiscono UNA volta per percorso e
   * restano gli stessi oggetti; accendere una scelta cambia solo il suo (e quello
   * spento), quindi `VectorPin` in memo ridisegna due segnaposti, non tutti.
   * Ordine dal basso (Tiziano 26/12/2026): soste, segnalazioni, partenza e
   * arrivo SOPRA le segnalazioni (guide che tornano in sede), la scelta in cima.
   */
  const base = useMemo(() => {
    const { coords } = data;
    const under: RoadVectorPin[] = (stops ?? []).map((st) => ({ id: `stop-${st.startMs}`, lat: st.lat, lng: st.lng, node: <StopGlyph /> }));
    const marks = markers.map((m) => {
      const k = roadMarkerKey(m);
      return {
        key: k,
        pin: {
          id: `m-${k}`,
          lat: m.lat,
          lng: m.lng,
          node: <MarkerDiscView kind={m.kind} sentiment={m.sentiment ?? null} />,
          onPress: hasPress ? () => pressRef.current?.(k) : undefined,
        } as RoadVectorPin,
        selectedNode: <MarkerDiscSelectedView kind={m.kind} sentiment={m.sentiment ?? null} />,
      };
    });
    const ends: RoadVectorPin[] = [];
    if (coords.length > 1) {
      ends.push({ id: 'route-start', lat: coords[0].latitude, lng: coords[0].longitude, node: <RouteEndView kind="start" /> });
      const last = coords[coords.length - 1];
      ends.push({ id: 'route-end', lat: last.latitude, lng: last.longitude, node: <RouteEndView kind="end" /> });
    }
    return { under, marks, ends };
    // `stops` e `markers` stanno nella firma.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, hasPress]);
  const pins = useMemo<RoadVectorPin[]>(() => {
    const chosen = base.marks.find((m) => m.key === selectedId) ?? null;
    return [
      ...base.under,
      ...base.marks.filter((m) => m !== chosen).map((m) => m.pin),
      ...base.ends,
      ...(chosen ? [{ ...chosen.pin, node: chosen.selectedNode }] : []),
    ];
  }, [base, selectedId]);
  return { sig, data, lines, pins };
}
