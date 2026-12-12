import React, { useMemo, useRef, useState } from 'react';
import { ExpandableText } from './ExpandableText';
import { Image, Platform, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import MapView from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';

import type { RoadBriefing, RoadRecentSession } from '../../types/regloApi';
import { dayLabel, formatHm, formatKm, formatMinutes } from '../../road/format';
import { car34Art, markerArt } from '../../road/markerArt';
import { CLAY } from '../../theme/clay';
import { Icon3D } from '../clay/Icon3D';
import { SENTIMENT_BAD, SENTIMENT_GOOD } from './RoadSentiment';
import { RoadTrack } from './RoadMapParts';
import { regionFor } from './RoadMiniMap';
import { cachedThumbUri, saveThumbSnapshot, thumbKey } from '../../road/thumbCache';
import { ANDROID_DAY_STYLE } from '../../road/night';

/**
 * REG-638 Road «mappa corta» — pezzi condivisi da tab Road e foglio «Parti
 * con»: righe del briefing, miniatura del percorso, volto.
 * Clay v2 (REG-639): ogni voce ha la sua icona 3D colorata (la stessa delle
 * segnalazioni sulla mappa); il segno è un glifo monocromatico in fondo alla
 * riga (freccia rossa = da migliorare, spunta verde = fatta bene). Niente pillole.
 */

type Line = RoadBriefing['lines'][number];

function toneGlyph(tone: Line['tone']) {
  if (tone === 'bad') return <Ionicons name="arrow-up" size={17} color={SENTIMENT_BAD} accessibilityLabel="da migliorare" />;
  if (tone === 'good') return <Ionicons name="checkmark" size={18} color={SENTIMENT_GOOD} accessibilityLabel="fatta bene" />;
  return null;
}

/**
 * Tab: icona 3D, «Stop · 4 volte su 5», glifo in fondo. Righe statiche
 * (fluidità 29/10): niente entrata dal basso né transizioni di layout; chi le
 * contiene decide la dissolvenza.
 */
export function BriefingLines({ lines, style }: { lines: Line[]; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      {lines.map((l, i) => (
        <View key={`${l.kind}-${l.label}`} style={[s.line, i > 0 && s.sep]}>
          <Icon3D source={markerArt(l.kind)} size={30} />
          <Text style={s.lineTx} numberOfLines={1}>
            {l.label}
            {l.detail ? <Text style={s.lineDetail}> · {l.detail}</Text> : null}
          </Text>
          {toneGlyph(l.tone)}
        </View>
      ))}
    </View>
  );
}

/** Foglio «Parti con»: icona 3D, voce e dettaglio su due righe, glifo in fondo. */
export function BriefingRows({ lines }: { lines: Line[] }) {
  return (
    <View>
      {lines.map((l, i) => (
        <View key={`${l.kind}-${l.label}`} style={[s.row, i > 0 && s.sep]}>
          <Icon3D source={markerArt(l.kind)} size={36} />
          <View style={{ flex: 1 }}>
            <Text style={s.rowTitle} numberOfLines={1}>{l.label}</Text>
            {l.detail ? <ExpandableText text={capitalize(l.detail)} numberOfLines={1} style={s.rowDetail} /> : null}
          </View>
          {toneGlyph(l.tone)}
        </View>
      ))}
    </View>
  );
}

const capitalize = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t);

/** Volto di Road = il volto clay dell'app (REG-639). */
export { Avatar as RoadAvatar } from '../clay/Avatar';

/** Sotto ~50 m di estensione il percorso è «un punto» (es. guide di prova). */
const MIN_SPAN_DEG = 0.0005;

/**
 * La zona quadrata che inquadra il tracciato, o null se non c'è un percorso da
 * disegnare (meno di due punti o sotto `MIN_SPAN_DEG`). È la regola unica di
 * «questa guida ha un percorso»: la usano la miniatura qui sotto e la riga
 * dello storico guide (REG-826), così dicono la stessa cosa.
 */
export function trackRegion(thumb: Array<[number, number]>) {
  if (thumb.length < 2) return null;
  const coords = thumb.map(([lat, lng]) => ({ latitude: lat, longitude: lng }));
  const lats = coords.map((c) => c.latitude);
  const lngs = coords.map((c) => c.longitude);
  const spanLat = Math.max(...lats) - Math.min(...lats);
  const spanLng = Math.max(...lngs) - Math.min(...lngs);
  if (Math.max(spanLat, spanLng) < MIN_SPAN_DEG) return null;
  const r = regionFor(coords);
  // Quadrato: lo stesso margine su entrambi gli assi.
  const d = Math.max(r.latitudeDelta, r.longitudeDelta) * 1.1;
  return { ...r, latitudeDelta: d, longitudeDelta: d };
}

/**
 * Miniatura del percorso: mappa vera (Apple Maps / Google lite), senza gesti.
 * - Percorso: la zona inquadrata sul tracciato nero.
 * - Percorso vuoto o troppo corto: la zona del punto di partenza (o della
 *   sede, se non c'è nessun punto) con un puntino nero al centro.
 * Mai un riquadro bianco vuoto (Tiziano 28/10/2026).
 *
 * Leggera (fluidità 29/10, Tiziano): una mappa Apple vera per riga costava
 * quanto la mappa grande. Su iOS la prima volta si mostra la mappa e se ne
 * salva uno snapshot (`takeSnapshot`, traccia compresa) su disco
 * (`road/thumbCache`); dalle volte dopo c'è solo l'immagine, identica. Se lo
 * snapshot non riesce resta la mappa, come prima.
 */
export function RouteThumb({
  thumb,
  size = 56,
  fallback,
  carColor,
  ink,
}: {
  thumb: Array<[number, number]>;
  size?: number;
  /** Dove centrare se la guida non ha punti (la sede). */
  fallback?: { lat: number; lng: number } | null;
  /**
   * Giro «memorabile»: se la guida non ha un percorso da disegnare, al posto
   * di un francobollo di mappa tutto uguale c'è l'auto 3D nel colore del
   * veicolo. `undefined` = sempre la mappa (comportamento di prima).
   */
  carColor?: string | null;
  /** R4: colore della linea (percorsi d'esame = viola); assente = nero. */
  ink?: string;
}) {
  const coords = useMemo(() => thumb.map(([lat, lng]) => ({ latitude: lat, longitude: lng })), [thumb]);
  const view = useMemo(() => {
    const region = trackRegion(thumb);
    if (region) return { region, track: true };
    const c = coords[0] ?? (fallback ? { latitude: fallback.lat, longitude: fallback.lng } : null);
    if (!c) return { region: regionFor([]), track: false, dot: false };
    return { region: { ...c, latitudeDelta: 0.006, longitudeDelta: 0.006 }, track: false, dot: true };
  }, [thumb, coords, fallback]);

  // R4: le miniature viola hanno il loro file (stessa mappa, linea di un altro colore).
  const key = useMemo(() => {
    const k = thumbKey(view.region, view.track ? thumb : null, size);
    return ink ? k.replace(/\.png$/, '-e.png') : k;
  }, [view, thumb, size, ink]);
  const [snap, setSnap] = useState<string | null>(() => (Platform.OS === 'ios' ? cachedThumbUri(key) : null));
  const mapRef = useRef<MapView>(null);
  const taken = useRef(false);
  const takeSnap = () => {
    if (Platform.OS !== 'ios' || taken.current || snap) return;
    taken.current = true;
    // `onMapLoaded` su iOS non arriva: si parte da `onMapReady`. Lo snapshot
    // (MKMapSnapshotter) scarica le sue tessere, non serve aspettare la vista.
    setTimeout(() => {
      mapRef.current
        ?.takeSnapshot({ width: size, height: size, format: 'png', result: 'file' })
        .then((file) => saveThumbSnapshot(key, file))
        .then((uri) => {
          if (uri) setSnap(uri);
        })
        .catch(() => {});
    }, 300);
  };

  if (carColor !== undefined && !view.track) {
    return (
      <View style={[s.carThumb, { width: size, height: size }]} pointerEvents="none">
        <Image source={car34Art(carColor)} style={{ width: size, height: Math.round((size * 65) / 80) }} resizeMode="contain" />
      </View>
    );
  }

  return (
    <View style={[s.thumb, { width: size, height: size }]} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, s.thumbClip]}>
        {snap ? (
          <Image source={{ uri: snap }} style={StyleSheet.absoluteFill} />
        ) : (
        <MapView
          ref={mapRef}
          onMapReady={takeSnap}
          style={StyleSheet.absoluteFill}
          region={view.region}
          mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
          customMapStyle={ANDROID_DAY_STYLE}
          showsPointsOfInterests={false}
          showsBuildings={false}
          showsCompass={false}
          showsScale={false}
          toolbarEnabled={false}
          scrollEnabled={false}
          zoomEnabled={false}
          rotateEnabled={false}
          pitchEnabled={false}
          liteMode={Platform.OS === 'android'}
          userInterfaceStyle="light"
        >
          {view.track ? <RoadTrack coordinates={coords} width={2.5} ink={ink} /> : null}
        </MapView>
        )}
        {/* Puntino al centro (la mappa è centrata sul punto): una View, niente Marker. */}
        {view.dot ? <View style={s.thumbDot} /> : null}
      </View>
    </View>
  );
}

/** «Oggi 11:00 · 5,9 km · ✓ 3 ↑ 2» (glifi, niente pillole). */
export function SessionNumbers({ session, withDay, style }: { session: RoadRecentSession; withDay?: boolean; style?: object }) {
  const head = withDay
    ? `${dayLabel(session.startedAt)} ${formatHm(session.lesson.startsAt)} · ${formatKm(session.distanceMeters)} km`
    : `${formatKm(session.distanceMeters)} km · ${formatMinutes(session.durationSec)} min`;
  // Giro «memorabile»: a parole, non con frecce colorate. «Da ripassare» è
  // quella che conta, in nero.
  const good = session.markerGood ? `${session.markerGood} ${session.markerGood === 1 ? 'fatta bene' : 'fatte bene'}` : '';
  const bad = session.markerBad ? <Text style={s.numsStrong}>{session.markerBad} da ripassare</Text> : null;
  // Nelle liste (REG-829): giorno, ora e km su una riga, le segnalazioni
  // sotto. Su una riga sola «da ripassare» veniva tagliato.
  if (withDay) {
    return (
      <View style={style}>
        <Text style={s.numsTx} numberOfLines={1}>
          {head}
        </Text>
        {good || bad ? (
          <Text style={[s.numsTx, s.numsSecond]} numberOfLines={1}>
            {good}
            {good && bad ? ' · ' : ''}
            {bad}
          </Text>
        ) : null}
      </View>
    );
  }
  return (
    <View style={[s.nums, style]}>
      <Text style={s.numsTx} numberOfLines={1}>
        {head}
        {good ? ` · ${good}` : ''}
        {bad ? <>{' · '}{bad}</> : null}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  nums: { flexDirection: 'row', alignItems: 'center' },
  numsTx: { flexShrink: 1, fontSize: 13.5, fontWeight: '400', color: CLAY.ink3, fontVariant: ['tabular-nums'] },
  numsStrong: { color: CLAY.ink, fontWeight: '500' },
  numsSecond: { marginTop: 2 },
  carThumb: { alignItems: 'center', justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 8 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(17,17,17,0.12)' },
  lineTx: { flex: 1, fontSize: 15.5, fontWeight: '400', color: CLAY.ink, letterSpacing: -0.2 },
  lineDetail: { color: CLAY.ink3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 9 },
  rowTitle: { fontSize: 16, fontWeight: '500', color: CLAY.ink, letterSpacing: -0.2 },
  rowDetail: { fontSize: 13.5, fontWeight: '400', color: CLAY.ink3, marginTop: 1 },
  // Miniatura: il ritaglio sta sul figlio, il bordo sottile sul contenitore.
  thumb: { borderRadius: 16, backgroundColor: '#F2F2F0', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(17,17,17,0.12)' },
  thumbClip: { borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  thumbDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: CLAY.ink,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
});
