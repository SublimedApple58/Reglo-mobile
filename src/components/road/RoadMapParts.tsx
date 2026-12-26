import React, { useEffect, useMemo, useState } from 'react';
import { V2 } from '../../theme/v2';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import { Marker, Polyline } from 'react-native-maps';
import { carTopArt, markerArt } from '../../road/markerArt';
import { sentimentColor, type Sentiment } from './RoadSentiment';
import { V2_FONT } from '../../theme/fonts';
import { ROUTE_DASH, ROUTE_HALO, ROUTE_INK } from '../../road/mapStyle';

/** Ombre calde dei segnaposti, come la Road web (`road-ui.tsx`, `rgba(60,44,12,…)`). */
const WARM = (a: number) => `rgba(60,44,12,${a})`;

/**
 * REG-638 Reglo Road — pezzi di mappa condivisi (Road dal vivo, riepilogo,
 * dettaglio guida allievo). Dal 26/12/2026 come la Road web: percorso grafite
 * `ROUTE_INK` con l'alone bianco, segnaposti bianchi con le ombre calde, lime
 * solo nell'arrivo e nella scelta (sempre staccato da un bordo bianco).
 */

type LatLng = { latitude: number; longitude: number };

/** Android rasterizza le view dei marker: si ridisegnano solo finché caricano. */
function useTracksViewChanges(deps: unknown[] = []) {
  const [tracks, setTracks] = useState(true);
  useEffect(() => {
    setTracks(true);
    const t = setTimeout(() => setTracks(false), 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return Platform.OS === 'android' ? tracks : undefined;
}

/** `night` (Ricca 7): linea chiara col bordo scuro, come la guida dal vivo di notte. */
export const RoadTrack = React.memo(function RoadTrack({
  coordinates,
  width = 7,
  night = false,
  ink,
  dashed = false,
}: {
  coordinates: LatLng[];
  width?: number;
  night?: boolean;
  /** Colore della linea passato da fuori (guide fantasma); assente = grafite/chiaro di Road. */
  ink?: string;
  /** Percorso d'esame: tratteggio grafite sull'alone bianco, come la Road web (26/12/2026). */
  dashed?: boolean;
}) {
  if (coordinates.length < 2) return null;
  if (dashed) {
    return (
      <>
        <Polyline coordinates={coordinates} strokeColor={night ? '#0A0A0A' : ROUTE_HALO} strokeWidth={width + 3.5} lineCap="round" lineJoin="round" zIndex={1} />
        <Polyline
          coordinates={coordinates}
          strokeColor={night ? '#F2F2F2' : ROUTE_DASH}
          strokeWidth={width}
          lineCap="butt"
          lineJoin="round"
          lineDashPattern={[width * 2.2, width * 1.5]}
          zIndex={2}
        />
      </>
    );
  }
  return (
    <>
      {/* Di giorno il percorso di Road è GRAFITE `ROUTE_INK` con l'alone bianco,
          come la Road web (26/12/2026; prima nero #222, tavola 92). Linee
          colorate passate da fuori (esame viola, guide fantasma) e notte restano
          come prima. */}
      <Polyline
        coordinates={coordinates}
        strokeColor={night ? '#0A0A0A' : ROUTE_HALO}
        strokeWidth={ink || night ? width + 5 : width + 4}
        lineCap="round"
        lineJoin="round"
        zIndex={1}
      />
      <Polyline
        coordinates={coordinates}
        strokeColor={ink ?? (night ? '#F2F2F2' : ROUTE_INK)}
        strokeWidth={width}
        lineCap="round"
        lineJoin="round"
        zIndex={2}
      />
    </>
  );
});

// Geometria del pin (come il prototipo): etichetta, 7 pt d'aria, puntino 18.
const TAG_H = 36;
const TAG_H_SMALL = 30;
const GAP = 7;
const DOT = 18;
const STOP_DOT = 24;
/** REG-723: la segnalazione piccola (disco tondo). */
const DISC = 30;
/** La segnalazione scelta: il disco più grande (web ×1,3) con l'anello lime. */
const DISC_SEL = 46;
/** Quanto la punta del fumetto scende sotto il fumetto (`pin.tail`). */
const TAIL_TIP = 6;

/** Memo: in guida la mappa si ridisegna a ogni fix GPS, i pin no. */
export const RoadMarkerPin = React.memo(function RoadMarkerPin({
  coordinate,
  kind,
  label,
  small = false,
  zIndex,
  sentiment,
  onPress,
  dot = true,
  hidden = false,
}: {
  coordinate: LatLng;
  kind: string;
  label: string;
  small?: boolean;
  zIndex?: number;
  /** Bordo verde/rosso: fatto bene / da migliorare. */
  sentiment?: Sentiment | null;
  /** Tocco sul pin (punti critici, REG-646). */
  onPress?: () => void;
  /**
   * Puntino sotto il fumetto (default). Senza (punti critici): un solo
   * segnaposto, la punta del fumetto sta sul punto.
   */
  dot?: boolean;
  /** Posto fisso vuoto (REG-652): resta montato ma non si vede. */
  hidden?: boolean;
}) {
  const tracksViewChanges = useTracksViewChanges([kind, label, small, sentiment ?? '', dot, hidden]);
  // REG-723: la segnalazione piccola è un disco tondo sul punto (come i luoghi
  // di Apple Mappe), non più il fumetto bianco con punta e puntino che copriva
  // la strada. Toccata, si ingrandisce sopra la mappa (`RoadPinBody`).
  if (small) {
    return (
      <Marker
        coordinate={coordinate}
        anchor={{ x: 0.5, y: 0.5 }}
        tracksViewChanges={tracksViewChanges}
        zIndex={zIndex ?? 3}
        opacity={hidden ? 0 : 1}
        onPress={hidden ? undefined : onPress}
      >
        {/* Anche la vista: su iOS l'`opacity` del Marker cambiata dopo il montaggio non si vede. */}
        <MarkerDiscView kind={kind} sentiment={sentiment} hidden={hidden} />
      </Marker>
    );
  }
  const tagH = TAG_H;
  // Senza puntino: il fumetto e la sua punta (quadrato ruotato, ~6 pt sotto il fumetto).
  const height = dot ? tagH + GAP + DOT : tagH + TAIL_TIP + 1;
  const pointY = dot ? height - DOT / 2 : tagH + TAIL_TIP;
  const anchorY = pointY / height;
  return (
    <Marker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: anchorY }}
      centerOffset={{ x: 0, y: -(pointY - height / 2) }}
      tracksViewChanges={tracksViewChanges}
      zIndex={zIndex ?? (small ? 3 : 5)}
      opacity={hidden ? 0 : 1}
      onPress={hidden ? undefined : onPress}
    >
      <View style={[pin.wrap, { height }]} pointerEvents="none">
        <View
          style={[
            pin.tag,
            sentiment ? { borderWidth: 2.5, borderColor: sentimentColor(sentiment) } : null,
          ]}
        >
          <Image source={markerArt(kind)} style={pin.img} resizeMode="contain" />
          <Text style={pin.label} numberOfLines={1}>{label}</Text>
          <View style={pin.tailRow}>
            <View style={pin.tail} />
          </View>
        </View>
        {dot ? <View style={pin.dot} /> : null}
      </View>
    </Marker>
  );
}, (a, b) =>
  a.coordinate.latitude === b.coordinate.latitude &&
  a.coordinate.longitude === b.coordinate.longitude &&
  a.kind === b.kind &&
  a.label === b.label &&
  a.small === b.small &&
  a.zIndex === b.zIndex &&
  a.sentiment === b.sentiment &&
  a.onPress === b.onPress &&
  a.dot === b.dot &&
  a.hidden === b.hidden,
);

/**
 * La segnalazione piccola (disco bianco col simbolo 3D, bordo verde/rosso col
 * giudizio) senza `Marker`: la usano `RoadMarkerPin` e le mappe MapLibre.
 */
export function MarkerDiscView({ kind, sentiment, hidden = false }: { kind: string; sentiment?: Sentiment | null; hidden?: boolean }) {
  // Come la Road web (`.road-sg`): disco bianco con l'ombra calda; il giudizio è
  // il puntino verde/rosso con l'anello bianco nell'angolo, non più il bordo.
  return (
    <View style={[pin.discWrap, hidden ? pin.gone : null]} pointerEvents="none">
      <View style={pin.disc}>
        <Image source={markerArt(kind)} style={pin.discImg} resizeMode="contain" />
        {sentiment ? <View style={[pin.judge, { backgroundColor: sentimentColor(sentiment) }]} /> : null}
      </View>
    </View>
  );
}

/**
 * Mappe MapLibre: la segnalazione SCELTA, al posto del fumetto con
 * l'etichetta (sulle mappe di Road nessuna scritta). Come la Road web
 * (`.road-sg.sel`): lo stesso disco bianco più grande con l'anello lime;
 * il lime tocca solo il bianco.
 */
export function MarkerDiscSelectedView({ kind, sentiment }: { kind: string; sentiment?: Sentiment | null }) {
  return (
    <View style={pin.discWrap} pointerEvents="none">
      <View style={pin.discSel}>
        <Image source={markerArt(kind)} style={pin.discSelImg} resizeMode="contain" />
        {sentiment ? <View style={[pin.judge, pin.judgeSel, { backgroundColor: sentimentColor(sentiment) }]} /> : null}
      </View>
    </View>
  );
}

/**
 * REG-715 — il segnaposto grande (fumetto con etichetta + puntino) come vista
 * normale, FUORI dalla mappa: la segnalazione scelta si disegna sopra la
 * MapView invece di cambiare i props di un Marker montato (su iOS, New
 * Architecture, `AIRMap insertReactSubview` andava fuori indice e i segnaposti
 * sparivano o l'app si chiudeva). Il punto sulla coordinata è a `ROAD_PIN_POINT_Y`.
 */
export const ROAD_PIN_POINT_Y = TAG_H + GAP + DOT / 2;
/** Altezza del segnaposto grande (il punto è a metà del puntino in fondo). */
export const ROAD_PIN_BODY_H = TAG_H + GAP + DOT;
export function RoadPinBody({ kind, label, sentiment }: { kind: string; label: string; sentiment?: Sentiment | null }) {
  return (
    <View style={[pin.wrap, { height: TAG_H + GAP + DOT }]} pointerEvents="none">
      <View style={[pin.tag, sentiment ? { borderWidth: 2.5, borderColor: sentimentColor(sentiment) } : null]}>
        <Image source={markerArt(kind)} style={pin.img} resizeMode="contain" />
        <Text style={pin.label} numberOfLines={1}>{label}</Text>
        <View style={pin.tailRow}>
            <View style={pin.tail} />
          </View>
      </View>
      <View style={pin.dot} />
    </View>
  );
}

/**
 * REG-723 — i capi del percorso: partenza = cerchio bianco con il centro nero,
 * arrivo = bandierina a scacchi in un disco. `opacity` 0 = posto fisso vuoto.
 */
export function RoadEndpointDot({
  coordinate,
  kind = 'start',
  opacity = 1,
  look = 'classic',
}: {
  coordinate: LatLng;
  kind?: 'start' | 'end';
  opacity?: number;
  /** `route` = segni delle mappe del percorso (tavola 92 V1); `classic` = guida in corso. */
  look?: 'classic' | 'route';
}) {
  const tracksViewChanges = useTracksViewChanges([kind, look]);
  return (
    // Tiziano 26/12/2026: nelle mappe del percorso partenza e arrivo stanno SOPRA le segnalazioni
    // (guide che tornano in sede), sotto solo la scelta.
    <Marker coordinate={coordinate} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={tracksViewChanges} zIndex={look === 'route' ? 6 : 4} opacity={opacity}>
      {look === 'route' ? <RouteEndView kind={kind} /> : <EndpointView kind={kind} />}
    </Marker>
  );
}

/** Il capo del percorso senza `Marker` (anche per le mappe MapLibre). */
export function EndpointView({ kind = 'start' }: { kind?: 'start' | 'end' }) {
  return (
    <>
      {kind === 'start' ? (
        <View style={pin.start} pointerEvents="none">
          <View style={pin.startCore} />
        </View>
      ) : (
        <View style={pin.end} pointerEvents="none">
          <View style={pin.checker}>
            {CHECKER.map((on, i) => (
              <View key={i} style={[pin.cell, on ? pin.cellInk : null]} />
            ))}
          </View>
        </View>
      )}
    </>
  );
}

/**
 * I capi del percorso sulle mappe di Road (copertina, mappa a tutto schermo,
 * miniature), come la Road web dal 26/12/2026 (`.road-start`/`.road-end`):
 * partenza = tondo bianco con l'anello grafite e il filo bianco fuori; arrivo =
 * tondo lime col bordo bianco, che lo stacca dalla grafite. Entrambi centrati
 * sul punto (prima: tondo lime e goccia nera con la bandierina, tavola 92).
 */
export function RouteEndView({ kind = 'start' }: { kind?: 'start' | 'end' }) {
  if (kind === 'start') {
    return (
      <View style={pin.routeStartWrap} pointerEvents="none">
        <View style={pin.routeStart} />
      </View>
    );
  }
  return (
    <View style={pin.routeEndWrap} pointerEvents="none">
      <View style={pin.routeEnd} />
    </View>
  );
}

/** 3×3 a scacchi (angoli neri). */
const CHECKER = [1, 0, 1, 0, 1, 0, 1, 0, 1].map(Boolean);

// ─── REG-723: il verso di marcia lungo la linea ─────────────────────────────

/** `seg` = indice del punto del percorso dopo la freccia. */
type Arrow = { at: LatLng; bearing: number; seg: number };

/**
 * Punti (con la direzione) ogni `spacingM` metri lungo il percorso, dopo
 * `skipM` dalla partenza e prima di `skipM` dall'arrivo.
 */
export function arrowsAlong(coords: LatLng[], spacingM: number, skipM = spacingM / 2): Arrow[] {
  const out: Arrow[] = [];
  if (coords.length < 2) return out;
  const R = 6_371_000;
  const rad = Math.PI / 180;
  const seg = (a: LatLng, b: LatLng) => {
    const x = (b.longitude - a.longitude) * rad * Math.cos(((a.latitude + b.latitude) / 2) * rad);
    const y = (b.latitude - a.latitude) * rad;
    return { len: Math.hypot(x, y) * R, bearing: (Math.atan2(x, y) / rad + 360) % 360 };
  };
  let total = 0;
  for (let i = 1; i < coords.length; i++) total += seg(coords[i - 1], coords[i]).len;
  let next = skipM;
  let walked = 0;
  for (let i = 1; i < coords.length && next <= total - skipM; i++) {
    const a = coords[i - 1];
    const b = coords[i];
    const { len, bearing } = seg(a, b);
    while (len > 0 && next <= walked + len && next <= total - skipM) {
      const f = (next - walked) / len;
      out.push({ at: { latitude: a.latitude + (b.latitude - a.latitude) * f, longitude: a.longitude + (b.longitude - a.longitude) * f }, bearing, seg: i });
      next += spacingM;
    }
    walked += len;
  }
  return out;
}

/**
 * La linea ripassa più avanti sopra questa freccia (andata e ritorno, giri):
 * allora la freccia è di un passaggio vecchio e si nasconde. «Sopra» = un punto
 * dopo la freccia entro `nearM`, una volta che la linea se n'era allontanata.
 */
export function arrowCovered(coords: LatLng[], a: Arrow, nearM = 12, leaveM = 40): boolean {
  const kLat = 111_320;
  const kLng = 111_320 * Math.cos((a.at.latitude * Math.PI) / 180);
  let left = false;
  for (let j = a.seg; j < coords.length; j++) {
    const d = Math.hypot((coords[j].latitude - a.at.latitude) * kLat, (coords[j].longitude - a.at.longitude) * kLng);
    if (!left) {
      if (d > leaveM) left = true;
    } else if (d < nearM) {
      return true;
    }
  }
  return false;
}

/** Freccia «›» come linea sulla mappa (gira con la mappa, niente ridisegni): punta in avanti. */
export function chevronCoords(a: Arrow, halfM: number, backM: number): LatLng[] {
  const rad = Math.PI / 180;
  const mLat = 1 / 111_320;
  const mLng = 1 / (111_320 * Math.cos(a.at.latitude * rad));
  const off = (fwd: number, side: number) => {
    const b = a.bearing * rad;
    // avanti = (sin b, cos b) in (est, nord); di lato = (cos b, -sin b)
    const e = fwd * Math.sin(b) + side * Math.cos(b);
    const n = fwd * Math.cos(b) - side * Math.sin(b);
    return { latitude: a.at.latitude + n * mLat, longitude: a.at.longitude + e * mLng };
  };
  return [off(-backM / 2, -halfM), off(backM / 2, 0), off(-backM / 2, halfM)];
}

/**
 * REG-665 — sosta di almeno 5 minuti sul percorso. Miniatura: un punto nero
 * bordato di bianco (come i capi del percorso ma pieno). Mappa grande
 * (`labeled`): sopra il punto la capsula «Sosta 7 min».
 */
export function RoadStopMarker({ coordinate, minutes, labeled }: { coordinate: LatLng; minutes: number; labeled?: boolean }) {
  const tracksViewChanges = useTracksViewChanges([minutes, labeled ? 1 : 0]);
  if (!labeled) {
    return (
      <Marker coordinate={coordinate} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={tracksViewChanges} zIndex={3}>
        <StopGlyph />
      </Marker>
    );
  }
  return (
    <Marker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: 1 - STOP_DOT / 2 / (TAG_H_SMALL + GAP + STOP_DOT) }}
      tracksViewChanges={tracksViewChanges}
      zIndex={3}
    >
      <View style={pin.wrap} pointerEvents="none">
        <View style={[pin.tag, pin.stopTag]}>
          <Text style={pin.label}>Sosta {minutes} min</Text>
          <View style={pin.tailRow}>
            <View style={pin.tail} />
          </View>
        </View>
        <StopGlyph style={{ marginTop: GAP }} />
      </View>
    </Marker>
  );
}

/** Il segno della sosta: puntino bianco con l'ombra calda, come la Road web (`.road-stop`). */
export function StopGlyph({ style }: { style?: object }) {
  return (
    <View style={[pin.stopWrap, style]} pointerEvents="none">
      <View style={pin.stop} />
    </View>
  );
}

/**
 * Auto vista dall'alto, ruotata nella direzione di marcia. `rotation` è già
 * relativa alla camera (Apple Maps non ruota i marker da sé).
 */
export function RoadCarMarker({
  coordinate,
  rotation,
  color,
}: {
  coordinate: LatLng;
  rotation: number;
  /** `carColor` della guida: auto nel colore del veicolo. */
  color?: string | null;
}) {
  const tracksViewChanges = useTracksViewChanges([Math.round(rotation / 5), color ?? '']);
  return (
    <Marker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={tracksViewChanges}
      zIndex={10}
    >
      {/* Ombra dell'auto sulla sua sagoma (PNG): resta `shadow*`, ma il layer
          si rasterizza, così mentre la camera si muove non si ricalcola. */}
      <View style={car.wrap} pointerEvents="none" shouldRasterizeIOS>
        <View style={car.haloOuter} />
        <View style={car.haloInner} />
        <Image
          source={carTopArt(color)}
          style={[car.img, { transform: [{ rotate: `${rotation}deg` }] }]}
          resizeMode="contain"
        />
      </View>
    </Marker>
  );
}

const pin = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'flex-start', paddingHorizontal: 6 },
  tag: {
    height: TAG_H,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 5,
    paddingRight: 13,
    borderRadius: TAG_H / 2,
    backgroundColor: '#FFFFFF',
    // `boxShadow` (clay §0.3): le `shadow*` sui marker si ricalcolano fuori
    // schermo a ogni movimento della mappa.
    boxShadow: '0px 6px 10px rgba(0,0,0,0.16)',
  },
  img: { width: 28, height: 28 },
  // Posto per l'ombra attorno al disco (il marker si ritaglia sulla sua vista).
  discWrap: { padding: 7 },
  disc: {
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: `0px 2px 7px ${WARM(0.28)}`,
  },
  discImg: { width: 20, height: 20 },
  discSel: {
    width: DISC_SEL,
    height: DISC_SEL,
    borderRadius: DISC_SEL / 2,
    backgroundColor: '#FFFFFF',
    borderWidth: 4,
    borderColor: V2.brand,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: `0px 4px 12px ${WARM(0.3)}`,
  },
  discSelImg: { width: 24, height: 24 },
  /** Il giudizio (fatto bene / da migliorare), come `.road-sg.good::after`. */
  judge: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  judgeSel: { right: -6, bottom: -6 },
  gone: { opacity: 0 },
  label: { fontSize: 13.5, fontFamily: V2_FONT.semibold, color: '#111111', letterSpacing: -0.1 },
  // REG-723: la punta sta in una riga larga quanto il fumetto e si centra da
  // sola. Prima `left: '50%'` su un fumetto senza larghezza fissa: fuori dai
  // Marker (segnaposto grande sopra la mappa) finiva di lato, un quadratino
  // bianco accanto al fumetto.
  tailRow: { position: 'absolute', left: 0, right: 0, bottom: -4, alignItems: 'center' },
  tail: {
    width: 10,
    height: 10,
    backgroundColor: '#FFFFFF',
    borderBottomRightRadius: 3,
    transform: [{ rotate: '45deg' }],
  },
  dot: {
    marginTop: GAP,
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    backgroundColor: '#111111',
    borderWidth: 3.5,
    borderColor: '#FFFFFF',
    boxShadow: '0px 2px 3px rgba(0,0,0,0.25)',
  },
  // Il puntino sta al centro di un quadrato di STOP_DOT: posto per l'ombra, ancora invariata.
  stopWrap: { width: STOP_DOT, height: STOP_DOT, alignItems: 'center', justifyContent: 'center' },
  stop: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    boxShadow: `0px 1px 5px ${WARM(0.45)}`,
  },
  stopTag: { height: TAG_H_SMALL, borderRadius: TAG_H_SMALL / 2, paddingLeft: 12, paddingRight: 12 },
  start: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 1px 3px rgba(0,0,0,0.3)',
  },
  startCore: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#111111' },
  end: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#111111',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    boxShadow: '0px 1px 3px rgba(0,0,0,0.3)',
  },
  checker: { width: 12, height: 12, flexDirection: 'row', flexWrap: 'wrap' },
  // Posto per l'ombra attorno ai capi (il marker si ritaglia sulla sua vista).
  routeStartWrap: { padding: 6 },
  routeStart: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: ROUTE_INK,
    // Il filo bianco fuori dall'anello (web `0 0 0 2px #fff`) + ombra calda.
    boxShadow: `0px 0px 0px 2px #FFFFFF, 0px 1px 5px 2px ${WARM(0.3)}`,
  },
  routeEndWrap: { padding: 6 },
  routeEnd: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: V2.brand,
    // Bordo bianco, mai nero: il lime non tocca la grafite (Tiziano 13/12/2026).
    borderWidth: 4,
    borderColor: '#FFFFFF',
    boxShadow: `0px 1px 6px ${WARM(0.42)}`,
  },
  cell: { width: 4, height: 4 },
  cellInk: { backgroundColor: '#111111' },
});

const car = StyleSheet.create({
  wrap: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center' },
  haloOuter: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(17,17,17,0.05)',
  },
  haloInner: {
    position: 'absolute',
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(17,17,17,0.07)',
  },
  img: {
    width: 30,
    height: 46,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 4 },
  },
});

/**
 * REG-666 — segnaposto di un punto critico (mappa dei punti critici, dettaglio
 * del punto). v2 (13/12/2026, tavola 46 A): come `HomeHotspotPin` — disco
 * bianco col simbolo 3D; lo SCELTO è la pillola lime (`HomeHotspotDisc`, 26/12) e
 * sotto il nome con gli errori («Pedoni · 43 errori») in nero 13/600 con
 * l'alone bianco. Niente aloni colorati sotto. Posto fisso vuoto = `hidden`.
 */
export const HotspotPin = React.memo(function HotspotPin({
  coordinate,
  kind,
  name,
  errors,
  selected = false,
  size = HH_PIN,
  hidden = false,
  onPress,
}: {
  coordinate: LatLng;
  kind: string;
  /** Nome breve dell'errore («Pedoni»), solo sotto il punto scelto. */
  name: string;
  errors: number;
  selected?: boolean;
  /** Diametro del disco non scelto. */
  size?: number;
  hidden?: boolean;
  onPress?: () => void;
}) {
  const tracksViewChanges = useTracksViewChanges([kind, name, errors, selected ? 1 : 0, size, hidden ? 1 : 0]);
  const d = selected ? HH_SEL : size;
  const height = HH_PAD + d + HH_PAD + (selected ? HH_LABEL_GAP + HH_LABEL_H : 0);
  const pointY = HH_PAD + d / 2;
  return (
    <Marker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: pointY / height }}
      centerOffset={{ x: 0, y: -(pointY - height / 2) }}
      tracksViewChanges={tracksViewChanges}
      zIndex={selected ? 9 : 4}
      opacity={hidden ? 0 : 1}
      onPress={hidden ? undefined : onPress}
    >
      <View style={[hh.wrap, { height }]} pointerEvents="none">
        {selected ? (
          <HomeHotspotDisc kind={kind} selected />
        ) : (
          <View style={[hh.disc, { width: d, height: d, borderRadius: d / 2 }]}>
            <Image source={markerArt(kind)} style={{ width: Math.round(d * 0.66), height: Math.round(d * 0.66) }} resizeMode="contain" />
          </View>
        )}
        {selected ? (
          <Text style={hh.label} numberOfLines={1}>
            {name} · {errors} {errors === 1 ? 'errore' : 'errori'}
          </Text>
        ) : null}
      </View>
    </Marker>
  );
});

/**
 * v2 (13/12/2026, tavola 46 A approvata) — segnaposto di un punto critico
 * sulla mappa della home di Road, come il pin del viaggio di Airbnb: disco
 * bianco 36 con il simbolo 3D (24); lo SCELTO (il più segnalato) è un disco
 * la pillola lime col bordo bianco e il simbolo 30 (dal 26/12/2026), e sotto il nome in nero 13
 * con l'alone bianco («Precedenza · Via Roma»). Niente aloni colorati sotto.
 * Posto fisso vuoto = `hidden` (i figli della MapView non cambiano numero).
 */
export const HomeHotspotPin = React.memo(function HomeHotspotPin({
  coordinate,
  kind,
  label,
  selected = false,
  hidden = false,
}: {
  coordinate: LatLng;
  kind: string;
  /** Sotto il pin scelto; vuota = nessuna scritta (home di Road, Tiziano 13/12: «sporca»). */
  label?: string;
  selected?: boolean;
  hidden?: boolean;
}) {
  const tracksViewChanges = useTracksViewChanges([kind, label ?? '', selected ? 1 : 0, hidden ? 1 : 0]);
  const d = selected ? HH_SEL : HH_PIN;
  const withLabel = selected && !!label;
  const height = HH_PAD + d + HH_PAD + (withLabel ? HH_LABEL_GAP + HH_LABEL_H : 0);
  const pointY = HH_PAD + d / 2;
  return (
    <Marker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: pointY / height }}
      centerOffset={{ x: 0, y: -(pointY - height / 2) }}
      tracksViewChanges={tracksViewChanges}
      zIndex={selected ? 9 : 4}
      opacity={hidden ? 0 : 1}
    >
      <View style={[hh.wrap, { height }]} pointerEvents="none">
        <HomeHotspotDisc kind={kind} selected={selected} />
        {withLabel ? (
          <Text style={hh.label} numberOfLines={1}>
            {label}
          </Text>
        ) : null}
      </View>
    </Marker>
  );
});

/**
 * Il solo disco del pin della home (senza `Marker`): lo usano `HomeHotspotPin`
 * (react-native-maps) e la copertina MapLibre (`RoadVectorMap`, piano 002).
 */
export function HomeHotspotDisc({ kind, selected = false }: { kind: string; selected?: boolean }) {
  // Scelto (Tiziano 26/12/2026, come `.road-hs.sel` del web): il simbolo più grande sulla
  // pillola lime col bordo bianco e l'ombra calda; via il disco nero. Il lime tocca solo il bianco.
  return selected ? (
    <View style={hh.pill}>
      <Image source={markerArt(kind)} style={hh.selImg} resizeMode="contain" />
    </View>
  ) : (
    <View style={hh.disc}>
      <Image source={markerArt(kind)} style={hh.img} resizeMode="contain" />
    </View>
  );
}

const HH_PIN = 36;
const HH_SEL = 48;
const HH_PAD = 6;
const HH_LABEL_GAP = 4;
const HH_LABEL_H = 18;

const hh = StyleSheet.create({
  wrap: { alignItems: 'center', paddingTop: HH_PAD, paddingHorizontal: 10, maxWidth: 240 },
  disc: {
    width: HH_PIN,
    height: HH_PIN,
    borderRadius: HH_PIN / 2,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 2px 8px rgba(0,0,0,0.18)',
  },
  img: { width: 24, height: 24 },
  // Pillola della scelta: 76×46 col bordo bianco 4 (web: alone 80×36 lime con l'anello bianco 4), alta come il disco scelto di prima.
  pill: {
    width: 76,
    height: HH_SEL - 2,
    borderRadius: (HH_SEL - 2) / 2,
    backgroundColor: V2.brand,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: `0px 5px 14px ${WARM(0.26)}`,
  },
  selImg: { width: 30, height: 30 },
  label: {
    marginTop: HH_LABEL_GAP,
    height: HH_LABEL_H,
    fontSize: 13,
    lineHeight: HH_LABEL_H,
    fontFamily: V2_FONT.semibold,
    color: V2.ink,
    textShadowColor: 'rgba(255,255,255,1)',
    textShadowRadius: 3,
    textShadowOffset: { width: 0, height: 0 },
  },
});

/**
 * v2 — «sei qui» sulla mappa della home di Road (DS §1.1.2): pallino lime 18
 * con il bordo bianco 3 e il filo `limeInk` fuori, come il punto blu di
 * Mappe ma nel colore del marchio.
 */
export const MeDot = React.memo(function MeDot({ coordinate }: { coordinate: LatLng }) {
  const tracksViewChanges = useTracksViewChanges([]);
  return (
    <Marker coordinate={coordinate} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={tracksViewChanges} zIndex={6}>
      <MeDotView />
    </Marker>
  );
});

/** Il solo pallino «sei qui» (senza `Marker`), anche per la copertina MapLibre. */
export function MeDotView() {
  return (
    <View style={md.box} pointerEvents="none">
      <View style={md.dot} />
    </View>
  );
}

const md = StyleSheet.create({
  box: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: V2.brand,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    boxShadow: `0px 0px 0px 1.5px ${V2.onBrand}, 0px 2px 6px rgba(0,0,0,0.25)`,
  },
});
