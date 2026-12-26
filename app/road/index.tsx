import { BusyLabel } from '../../src/components/v2/LoadingDots';
import { V2, V2_SHADOW } from '../../src/theme/v2';
import { withAlpha } from '../../src/theme/brand';
import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  Alert,
  AppState,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type ViewStyle,
} from 'react-native';
import MapView, { Polyline, type Camera } from 'react-native-maps';
import { useKeepAwake } from 'expo-keep-awake';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { router, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withDelay, withTiming, Easing, ReduceMotion, ZoomIn, FadeIn, FadeOut } from 'react-native-reanimated';
import * as Location from 'expo-location';

import * as Haptics from '../../src/utils/haptics';
import { minimizeRoad, ROAD_COVER_MS, ROAD_SWITCH_MS, useRoadMinimized } from '../../src/road/miniStore';
import { lessonStudentName, roadStore, useRoadSelector, type RoadLocalMarker } from '../../src/road/roadStore';
import { openRoadMarkerSheet } from '../../src/road/markerEdit';
import { extentPref } from '../../src/road/extentPref';
import { ExamPanel, ExamTopCard } from '../../src/components/road/ExamLive';
import { examRoutesStore, useExamRouteGroups } from '../../src/road/examRoutesStore';
import { markerExtent } from '../../src/road/markerExtent';
import { ROAD_MARKER_EXTENTS } from '../../src/types/regloApi';

// R7: la lunghezza proposta per la «zona» (l'ultima usata) si legge una volta sola.
void extentPref.load();
import { endRoad, extendRoad, recordHotspotCheck, setRoadMarkerExtent, swapRoadMarkerPlace, tryExamRoute, undoHotspotCheck, undoRoadFree, undoRoadMarker } from '../../src/road/roadActions';
import { roadFreeStarted } from '../../src/road/freeStartStore';
import { ROAD_EXIT, ROAD_TEXT_IN } from '../../src/road/motion';
import { PLAN_ALERT_MS, PLAN_REACHED_MS } from '../../src/road/planAlerts';
import { openGroupPagellino, openRoadPagellino } from '../../src/road/pagellino';
import { YardLive } from '../../src/components/road/YardLive';
import { GroupAvatarStack } from '../../src/components/road/GroupParts';
import { allieviLabel, currentDriverId, firstNameOf, openTurnSeconds, presentOf } from '../../src/road/group';
import { openRoadNotes, prefetchRoadNotes } from '../../src/road/roadNotes';
import { markerArt } from '../../src/road/markerArt';
import { formatHm, formatKm, formatMinutes, formatRange } from '../../src/road/format';
import { createLiveMotion, headingDelta, type MotionFix, type MotionSample } from '../../src/road/liveMotion';
import {
  AUTO_RETURN_MS,
  RETURN_MS,
  blendPose,
  cameraTarget,
  createLiveCamera,
  easeInOut,
  zoomForAltitude,
  type CamPose,
} from '../../src/road/liveCamera';
import {
  HOTSPOT_DECIDE_MS,
  createLineSnap,
  measureLine,
  navState,
  placeSteps,
  placeStops,
  type NavState,
} from '../../src/road/navGuide';
import { SentimentBadge, sentimentColor } from '../../src/components/road/RoadSentiment';
import { Button, Face } from '../../src/components/v2';
import {
  arrowCovered,
  arrowsAlong,
  chevronCoords,
  RoadEndpointDot,
  RoadMarkerPin,
} from '../../src/components/road/RoadMapParts';
import { OsmCredit } from '../../src/components/road/OsmCredit';
import { RoadGuideOverlay } from '../../src/components/road/RoadGuideOverlay';
import { CAR_DISC, RoadLiveCar, RoadLiveCarMarker } from '../../src/components/road/RoadLiveCar';
import { RoadMotoDial } from '../../src/components/road/RoadMotoDial';
import { isMotoRoadLesson } from '../../src/road/moto';
import { RoadNavCard } from '../../src/components/road/RoadNavCard';
import { ExpandableText } from '../../src/components/road/ExpandableText';
import { RoadHotspotCard } from '../../src/components/road/RoadHotspotCard';
import { RoadCompass } from '../../src/components/road/RoadCompass';
import { fetchReroute, loadRoadGuide } from '../../src/road/roadGuide';
import { REROUTE_OFF_MS } from '../../src/road/reroute';
import { liveStatus, liveStatusLine, useLiveStatus } from '../../src/road/liveStatus';
import { deltaLabel, END_WARN_MS, estimateReturn, lessonDriveEnd, returnView, roadEta } from '../../src/road/returnEta';
import { fixHistory } from '../../src/road/fixHistory';
import { AUTO_END_CONFIRM_MS, endCardFrom, endCardSnooze, roadAutoEndMs } from '../../src/road/autoEnd';
import { NIGHT, roadAlertStyle, roadMapStyle, useRoadNight } from '../../src/road/night';
import { roadSounds, useRoadSoundMuted } from '../../src/road/sounds';
import { HISTORY_SLOTS, historyColor, roadHistoryToggle, useRoadHistory, useRoadHistoryShown, type HistoryLine, type HistoryPt } from '../../src/road/roadHistory';
import type { RoadHotspotOutcome } from '../../src/types/regloApi';
import { V2_FONT } from '../../src/theme/fonts';

/**
 * REG-638 Reglo Road — la guida in diretta, a tutto schermo.
 * REG-678…681 (redesign della guida live, Tiziano 30/10/2026):
 * - l'auto si muove fluida: la camera la segue fotogramma per fotogramma con
 *   la posizione stimata fra un punto GPS e l'altro (`liveMotion.ts`); l'auto è
 *   una vista ferma sullo schermo animata sul thread UI (`RoadLiveCar`);
 * - la mappa non si ridisegna a ogni punto GPS: ogni pezzo (linea, traccia,
 *   card, pannello) legge solo la sua parte dello stato Road;
 * - pan, zoom e rotazione nativi: un gesto sgancia la camera, «Ricentra» la
 *   riaggancia, la bussola rimette il nord;
 * - in alto la prossima svolta e la prossima tappa; i punti critici
 *   dell'allievo avvisano 180 m prima e sul punto si segna «Meglio» / «Ancora no».
 * REG-683 (piano 008 fase 1, 31/10/2026): il tocco sgancia la camera subito
 * (ref letto dal loop, niente più «mappa inchiodata»), dopo 10 s senza tocchi
 * torna da sola sull'auto con una fusione morbida, GPS da una sola fonte con
 * l'ora del fix, camera a ogni fotogramma con zoom e inclinazione automatici
 * (`liveCamera.ts`), auto agganciata alla linea del giro, traccia a pezzi.
 * Lo schermo resta acceso finché si è qui.
 */

// Spazio sopra/sotto in cui la mappa centra l'auto: la tiene sotto la metà
// dello schermo, con più strada davanti.
const MAP_PADDING_TOP = 330;
/** Il «Segnato» del ripasso resta 5 s (come il toast delle segnalazioni), poi la card si chiude. */
const CHECK_DONE_MS = 5_000;

/** Il primo fix GPS della guida (o null dopo 60 s): la linea parte da lì. */
function waitFirstFix(): Promise<{ lat: number; lng: number } | null> {
  const now = roadStore.get().fix;
  if (now) return Promise.resolve({ lat: now.lat, lng: now.lng });
  return new Promise((resolve) => {
    const done = (v: { lat: number; lng: number } | null) => {
      clearTimeout(t);
      off();
      resolve(v);
    };
    const off = roadStore.subscribe(() => {
      const f = roadStore.get().fix;
      if (f) done({ lat: f.lat, lng: f.lng });
    });
    const t = setTimeout(() => done(null), 60_000);
  });
}

const EMPTY_STOPS: never[] = [];
const EMPTY_HOTSPOTS: never[] = [];

function useNow(everyMs: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

/**
 * Comparsa delle card: animazione esplicita (le `entering` di Reanimated non
 * partono se lo schermo è ancora coperto dal form sheet che si sta chiudendo).
 */
function RoadToastFrame({ children, style }: { children: React.ReactNode; style: object }) {
  const p = useSharedValue(0);
  useEffect(() => {
    // «Riduci movimento» non spegne niente (regola fissa).
    p.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
  }, [p]);
  const anim = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: (1 - p.value) * -12 }],
  }));
  // In uscita si dissolve (niente sparizioni di botto, §8).
  return <Animated.View exiting={ROAD_EXIT} style={[style, anim]}>{children}</Animated.View>;
}

// ─── Pezzi della mappa: ognuno legge solo la sua parte di stato ──────────────

const STILL = (c: { lat: number; lng: number }) => [
  { latitude: c.lat, longitude: c.lng },
  { latitude: c.lat, longitude: c.lng },
];

/**
 * La traccia fatta. Ricca 9 (07/11): nera piena col bordo bianco come nel
 * riepilogo (di notte chiara col bordo scuro); prima era grigia al 30% e si
 * perdeva fra le strade. REG-687: a pezzi. I pezzi chiusi non
 * cambiano più (stesso array → la mappa non li ridisegna) e a ogni punto GPS
 * si rimanda solo la coda; prima a ogni punto ripartiva verso la mappa TUTTA la
 * traccia, migliaia di punti a fine guida. Posti fissi, sempre montati (crash
 * AIRMap aggiungendo figli, vedi RoadGuideOverlay): TRACK_SLOTS pezzi + la coda.
 * Se i pezzi non bastano raddoppiano di lunghezza (si ricalcolano una volta).
 */
const TRACK_SLOTS = 10;
const TRACK_CHUNK = 300;
type TrackPt = { latitude: number; longitude: number };

function useTrackChunks(track: TrackPt[]) {
  const cache = useRef<{ first: TrackPt | null; size: number; chunks: TrackPt[][] }>({ first: null, size: TRACK_CHUNK, chunks: [] });
  const c = cache.current;
  let size = c.size;
  while (Math.floor(Math.max(0, track.length - 1) / size) > TRACK_SLOTS) size *= 2;
  // Traccia ricominciata o ricaricata dal server (punti aggiunti in testa): da capo.
  if (c.first !== (track[0] ?? null) || size !== c.size || c.chunks.length * c.size >= track.length) {
    cache.current = { first: track[0] ?? null, size, chunks: [] };
  }
  const cc = cache.current;
  // Ogni pezzo chiuso ripete l'ultimo punto del precedente: la linea resta continua.
  while ((cc.chunks.length + 1) * size < track.length) {
    const i = cc.chunks.length;
    cc.chunks.push(track.slice(i * size, (i + 1) * size + 1));
  }
  const tail = track.slice(cc.chunks.length * size);
  return { chunks: cc.chunks, tail };
}

// v2 (13/12/2026, DS §1.1.2): di giorno la traccia è del colore brand col bordo nella sua
// tinta scura (`V2.brand` / `V2.onBrand`), come il percorso nei fogli Road.
const TRACK_INK = withAlpha(V2.brand, 1);
/**
 * R4 Road Exam: la linea registrata e il percorso d'esame provato sono il
 * tratteggio grafite dei percorsi d'esame della Road web (Tiziano 26/12/2026:
 * via il viola), sull'alone bianco. Di notte il tratteggio è chiaro.
 */
// = `ROUTE_DASH` (#8A857B) in rgba: `inkAlpha` sfuma la coda vecchia cambiando l'alfa.
const EXAM_INK = 'rgba(138,133,123,1)';
const TRACK_W_EXAM = 3.5;
const EXAM_DASH = [TRACK_W_EXAM * 2.2, TRACK_W_EXAM * 1.5];
const TRACK_CASE = 'rgba(61,90,11,1)';
/** Bordo del tratteggio dell'esame: resta bianco. */
const TRACK_CASE_EXAM = 'rgba(255,255,255,1)';
// Di notte si inverte come la linea del giro (REG-697): chiara col bordo scuro.
const TRACK_INK_NIGHT = 'rgba(242,242,242,0.95)';
const TRACK_CASE_NIGHT = 'rgba(10,10,10,1)';
const TRACK_W = 5;
const TRACK_CASE_W = 8;
const NO_INK = 'rgba(17,17,17,0)';
const inkAlpha = (rgba: string, k: number) => rgba.replace(/[\d.]+\)$/, (a) => `${(parseFloat(a) * k).toFixed(3)})`);
/** `k` < 1 = la coda provvisoria vecchia che sfuma (REG-722). */
const TrackPiece = React.memo(function TrackPiece({
  pts,
  still,
  night,
  k = 1,
  exam = false,
}: {
  pts: TrackPt[] | null;
  still: TrackPt[];
  night: boolean;
  k?: number;
  /** R4 Road Exam: tratteggio grafite (`EXAM_INK`), fisso per tutta la guida. */
  exam?: boolean;
}) {
  const on = !!pts && pts.length >= 2 && k > 0;
  const core = exam ? (night ? TRACK_INK_NIGHT : EXAM_INK) : night ? TRACK_INK_NIGHT : TRACK_INK;
  const edge = night ? TRACK_CASE_NIGHT : exam ? TRACK_CASE_EXAM : TRACK_CASE;
  // Bordo e linea: due Polyline per posto, i bordi sotto tutte le linee (zIndex).
  return (
    <>
      <Polyline
        coordinates={on ? pts! : still}
        strokeColor={on ? inkAlpha(edge, k) : NO_INK}
        strokeWidth={exam ? TRACK_W_EXAM + 4 : TRACK_CASE_W}
        lineCap="round"
        lineJoin="round"
        zIndex={1}
      />
      <Polyline
        coordinates={on ? pts! : still}
        strokeColor={on ? inkAlpha(core, k) : NO_INK}
        strokeWidth={exam ? TRACK_W_EXAM : TRACK_W}
        lineCap={exam ? 'butt' : 'round'}
        lineJoin="round"
        lineDashPattern={exam ? EXAM_DASH : undefined}
        zIndex={2}
      />
    </>
  );
});

/**
 * REG-722: la traccia è quella agganciata alle strade (calamita OSM). I pezzi
 * fissi prendono la parte confermata, che cresce solo in coda; l'ultimo posto
 * prende il resto confermato più gli ultimi ~4 s provvisori. Quando la coda
 * provvisoria cambia forma (la calamita ha deciso un'altra strada all'incrocio)
 * la forma vecchia sfuma in 240 ms in un posto fisso in più, senza salti.
 */
const TAIL_FADE_MS = 240;
const TAIL_FADE_STEPS = 4;
const TAIL_SAME_M = 1.5;

function joinTail(rest: TrackPt[], provisional: TrackPt[]): TrackPt[] {
  const last = rest[rest.length - 1];
  const first = provisional[0];
  const same = last && first && last.latitude === first.latitude && last.longitude === first.longitude;
  return [...rest, ...(same ? provisional.slice(1) : provisional)];
}

/** Ogni punto della coda vecchia (tranne la punta) sta ancora sulla nuova? */
function tailStillOn(old: TrackPt[], next: TrackPt[]): boolean {
  if (old.length < 3 || next.length < 2) return true;
  const ky = 110_574;
  const kx = 111_320 * Math.cos((old[0].latitude * Math.PI) / 180);
  const xy = (p: TrackPt) => [p.longitude * kx, p.latitude * ky] as const;
  const line = next.map(xy);
  return old.slice(0, -1).every((p) => {
    const [x, y] = xy(p);
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, ay] = line[i];
      const dx = line[i + 1][0] - ax, dy = line[i + 1][1] - ay;
      const f = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1e-9)));
      if (Math.hypot(x - ax - f * dx, y - ay - f * dy) <= TAIL_SAME_M) return true;
    }
    return false;
  });
}

function useTailFade(shown: TrackPt[]) {
  const last = useRef<TrackPt[]>([]);
  const [ghost, setGhost] = useState<{ pts: TrackPt[]; k: number } | null>(null);
  useEffect(() => {
    const old = last.current;
    last.current = shown;
    if (tailStillOn(old, shown)) return;
    const t0 = Date.now();
    let step = 0;
    let raf = 0;
    setGhost({ pts: old, k: 1 });
    const frame = () => {
      const x = Math.min(1, (Date.now() - t0) / TAIL_FADE_MS);
      const next = Math.ceil(x * TAIL_FADE_STEPS);
      if (next !== step) {
        step = next;
        const p = step / TAIL_FADE_STEPS;
        setGhost(x >= 1 ? null : { pts: old, k: (1 - p) * (1 - p) });
      }
      if (x < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [shown]);
  return ghost;
}

const LiveTrack = React.memo(function LiveTrack({
  center,
  night,
  exam,
}: {
  center: { lat: number; lng: number };
  night: boolean;
  exam?: boolean;
}) {
  const track = useRoadSelector((s) => s.snapTrack);
  const provisional = useRoadSelector((s) => s.snapTail);
  const still = useMemo(() => STILL(center), [center]);
  const { chunks, tail } = useTrackChunks(track);
  // `tail` è una copia nuova a ogni disegno: la forma cambia solo con `track` e la coda
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shown = useMemo(() => joinTail(tail, provisional), [track, provisional]);
  const ghost = useTailFade(shown);
  return (
    <>
      {Array.from({ length: TRACK_SLOTS }, (_, i) => (
        <TrackPiece key={i} pts={chunks[i] ?? null} still={still} night={night} exam={exam} />
      ))}
      <TrackPiece pts={ghost?.pts ?? null} still={still} night={night} k={ghost?.k ?? 0} exam={exam} />
      <TrackPiece pts={shown} still={still} night={night} exam={exam} />
    </>
  );
});

/**
 * Road novembre R7 — i tratti delle segnalazioni «zona» sulla linea dal vivo:
 * alone rosso leggero e linea piena, centrati sul punto e lunghi 50/100/200 m.
 * La metà davanti si allunga mentre si guida (il tratto si ricava dalla
 * linea agganciata, che cresce). Posti fissi (crash AIRMap aggiungendo figli):
 * le ultime EXTENT_SLOTS zone; gli altri posti restano fermi e invisibili.
 * In guida la linea non ha le ore: il tratto si àncora nello spazio, cercando
 * prima nell'ultimo pezzo percorso (una strada fatta due volte non confonde).
 */
const EXTENT_SLOTS = 6;
const EXTENT_RECENT_PTS = 600;
const EXTENT_HALO = 'rgba(220,38,38,0.22)';
const EXTENT_CORE = 'rgba(220,38,38,0.9)';

const LiveExtents = React.memo(function LiveExtents({ center }: { center: { lat: number; lng: number } }) {
  const markers = useRoadSelector((s) => s.markers);
  const track = useRoadSelector((s) => s.snapTrack);
  const tail = useRoadSelector((s) => s.snapTail);
  const still = useMemo(() => STILL(center), [center]);
  const lines = useMemo(() => {
    const zones = markers.filter((m) => m.extentM).slice(-EXTENT_SLOTS);
    if (!zones.length) return [];
    const all = [...track, ...tail].map((p) => [p.latitude, p.longitude] as [number, number]);
    const recent = all.slice(-EXTENT_RECENT_PTS);
    // iOS ridisegna in cima l'overlay che cambia: la traccia che cresce coprirebbe
    // un tratto fermo. Un punto doppio in coda, a turno, fa cambiare anche il
    // tratto a ogni passo della traccia (stessa linea), così resta sopra.
    const nudge = all.length % 2 === 1;
    return zones.map((m) => {
      const at = { lat: m.lat, lng: m.lng, recordedAtMs: null, extentM: m.extentM };
      const line = markerExtent(recent, at) ?? (all.length > recent.length ? markerExtent(all, at) : null);
      if (!line) return null;
      const pts = line.map(([latitude, longitude]) => ({ latitude, longitude }));
      return nudge ? [...pts, pts[pts.length - 1]] : pts;
    });
  }, [markers, track, tail]);
  return (
    <>
      {Array.from({ length: EXTENT_SLOTS }, (_, i) => {
        const pts = lines[i] ?? null;
        const on = !!pts && pts.length >= 2;
        return (
          <React.Fragment key={i}>
            <Polyline coordinates={on ? pts! : still} strokeColor={on ? EXTENT_HALO : NO_INK} strokeWidth={16} lineCap="round" lineJoin="round" zIndex={3} />
            <Polyline coordinates={on ? pts! : still} strokeColor={on ? EXTENT_CORE : NO_INK} strokeWidth={5} lineCap="round" lineJoin="round" zIndex={3} />
          </React.Fragment>
        );
      })}
    </>
  );
});

/**
 * REG-723 — partenza e verso di marcia sulla linea dal vivo. Posti fissi
 * (crash AIRMap aggiungendo figli): il segnaposto di partenza e ARROW_SLOTS
 * frecce «›» disegnate come linee sulla mappa (girano con lei, niente
 * ridisegni a ogni fotogramma). Una freccia ogni 200 m; se non bastano i posti
 * la distanza raddoppia. Le frecce già messe non cambiano più.
 */
const ARROW_SLOTS = 24;
const ARROW_EVERY_M = 200;
/** La freccia: mezza larghezza e lunghezza in metri (~1 m a punto allo zoom di guida). */
const ARROW_HALF_M = 2.3;
const ARROW_LEN_M = 3.4;
const ARROW_INK = 'rgba(255,255,255,0.9)';
const ARROW_INK_NIGHT = 'rgba(10,10,10,0.8)';

function useLiveArrows(track: TrackPt[]) {
  const cache = useRef<{ first: TrackPt | null; every: number; arrows: ReturnType<typeof arrowsAlong>; lines: TrackPt[][] }>({
    first: null,
    every: ARROW_EVERY_M,
    arrows: [],
    lines: [],
  });
  return useMemo(() => {
    let c = cache.current;
    if (c.first !== (track[0] ?? null)) c = cache.current = { first: track[0] ?? null, every: ARROW_EVERY_M, arrows: [], lines: [] };
    let found = arrowsAlong(track, c.every, c.every / 2);
    while (found.length > ARROW_SLOTS) {
      c = cache.current = { first: c.first, every: c.every * 2, arrows: [], lines: [] };
      found = arrowsAlong(track, c.every, c.every / 2);
    }
    for (let i = c.lines.length; i < found.length; i++) {
      c.arrows.push(found[i]);
      c.lines.push(chevronCoords(found[i], ARROW_HALF_M, ARROW_LEN_M));
    }
    // REG-723: dove la linea ripassa sopra (andata e ritorno) resta solo la
    // freccia del passaggio più nuovo: niente «^» e «v» alternate.
    return c.lines.map((l, i) => (arrowCovered(track, c.arrows[i]) ? null : l));
    // Ricalcolo solo quando la linea si allunga.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track.length, track[0]]);
}

const ArrowPiece = React.memo(function ArrowPiece({ pts, still, night }: { pts: TrackPt[] | null; still: TrackPt[]; night: boolean }) {
  return (
    <Polyline
      coordinates={pts ?? still}
      strokeColor={pts ? (night ? ARROW_INK_NIGHT : ARROW_INK) : 'rgba(17,17,17,0)'}
      strokeWidth={2}
      lineCap="round"
      lineJoin="round"
      zIndex={3}
    />
  );
});

const LiveEnds = React.memo(function LiveEnds({ center, night }: { center: { lat: number; lng: number }; night: boolean }) {
  // Sulla linea agganciata (REG-722), la stessa disegnata.
  const track = useRoadSelector((s) => s.snapTrack);
  const still = useMemo(() => STILL(center), [center]);
  const lines = useLiveArrows(track);
  const first = track[0] ?? null;
  return (
    <>
      <RoadEndpointDot coordinate={first ?? still[0]} kind="start" opacity={first ? 1 : 0} />
      {Array.from({ length: ARROW_SLOTS }, (_, i) => (
        <ArrowPiece key={i} pts={lines[i] ?? null} still={still} night={night} />
      ))}
    </>
  );
});

/**
 * Ricca 8 — le ultime tracce dell'allievo (tasto «Storico»), sotto il giro e
 * la traccia in corso (che resta nera col bordo bianco, la più evidente). Un
 * colore per guida come sul web (`historyColor`), più sottili e un po'
 * trasparenti, con un filo di bordo. HISTORY_SLOTS × 2 posti fissi sempre
 * montati (crash AIRMap); accese e spente cambiando solo il colore, in una
 * dissolvenza di 240 ms a 4 passi come la coda della traccia.
 */
const HISTORY_ALPHA = 0.82;
const HISTORY_CASE = 'rgba(255,255,255,0.75)';
const HISTORY_CASE_NIGHT = 'rgba(10,10,10,0.7)';
const HISTORY_W = 3.5;
const HISTORY_CASE_W = 6.5;
const hexAlpha = (hex: string, a: number) =>
  `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;

function useStepFade(on: boolean) {
  const [k, setK] = useState(on ? 1 : 0);
  const kRef = useRef(k);
  kRef.current = k;
  useEffect(() => {
    const from = kRef.current;
    const to = on ? 1 : 0;
    if (from === to) return;
    const t0 = Date.now();
    let step = 0;
    let raf = 0;
    const frame = () => {
      const x = Math.min(1, (Date.now() - t0) / TAIL_FADE_MS);
      const next = Math.ceil(x * TAIL_FADE_STEPS);
      if (next !== step) {
        step = next;
        setK(from + (to - from) * (step / TAIL_FADE_STEPS));
      }
      if (x < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [on]);
  return k;
}

const LiveHistory = React.memo(function LiveHistory({
  center,
  night,
  lines,
  shown,
}: {
  center: { lat: number; lng: number };
  night: boolean;
  lines: HistoryLine[];
  shown: boolean;
}) {
  const still = useMemo(() => STILL(center), [center]);
  const k = useStepFade(shown && lines.length > 0);
  const edge = night ? HISTORY_CASE_NIGHT : HISTORY_CASE;
  // Due Polyline fisse per traccia (bordo e linea), dalla più vecchia alla più
  // recente: a parità di zIndex l'ultima disegnata sta sopra.
  return (
    <>
      {Array.from({ length: HISTORY_SLOTS * 2 }, (_, j) => {
        const i = HISTORY_SLOTS - 1 - (j >> 1);
        const isCase = (j & 1) === 0;
        const pts = lines[i]?.pts;
        const on = !!pts && k > 0;
        const ink = hexAlpha(historyColor(i, night), HISTORY_ALPHA);
        return (
          <Polyline
            key={j}
            coordinates={pts ?? still}
            strokeColor={on ? inkAlpha(isCase ? edge : ink, k) : NO_INK}
            strokeWidth={isCase ? HISTORY_CASE_W : HISTORY_W}
            lineCap="round"
            lineJoin="round"
            zIndex={0}
          />
        );
      })}
    </>
  );
});

const LiveGuide = React.memo(function LiveGuide({ center, night }: { center: { lat: number; lng: number }; night: boolean }) {
  const guide = useRoadSelector((s) => s.guide);
  const passed = useRoadSelector((s) => s.guidePassed);
  const reached = useRoadSelector((s) => s.planProgress.reached);
  const skipped = useRoadSelector((s) => s.reroute.skipped);
  return (
    <RoadGuideOverlay
      line={guide?.line ?? null}
      passed={passed}
      stops={guide?.stops ?? EMPTY_STOPS}
      reached={reached}
      skipped={skipped}
      end={guide?.end ?? null}
      hotspots={guide?.hotspots ?? EMPTY_HOTSPOTS}
      center={center}
      night={night}
    />
  );
});

const LivePins = React.memo(function LivePins({ onPin, openId }: { onPin: (clientId: string) => void; openId: string | null }) {
  const markers = useRoadSelector((s) => s.markers);
  const lastId = markers.length ? markers[markers.length - 1].clientId : null;
  // REG-723: segnalazioni toccabili. Una callback stabile per segnalazione: i
  // props dei Marker non cambiano a ogni render.
  const onPinRef = useRef(onPin);
  onPinRef.current = onPin;
  const handlers = useRef(new Map<string, () => void>());
  const handlerFor = (id: string) => {
    let fn = handlers.current.get(id);
    if (!fn) {
      fn = () => onPinRef.current(id);
      handlers.current.set(id, fn);
    }
    return fn;
  };
  return (
    <>
      {markers.map((m) => (
        <RoadMarkerPin
          key={m.clientId}
          coordinate={{ latitude: m.lat, longitude: m.lng }}
          kind={m.kind}
          label={m.label}
          small={m.clientId !== lastId}
          sentiment={m.sentiment}
          onPress={handlerFor(m.clientId)}
          // REG-723: la segnalazione aperta si disegna grande sopra la mappa.
          hidden={m.clientId === openId}
        />
      ))}
    </>
  );
});

/**
 * L'auto come marker, visibile solo con la mappa libera (ultimo figlio della
 * mappa). REG-689: prende la posizione stimata 10 volte al secondo, così non
 * salta più da un punto GPS all'altro.
 */
const FREE_CAR_MS = 50;
const LiveCarMarker = React.memo(function LiveCarMarker({
  following,
  color,
  moto,
  epoch,
  liveRef,
  mapHeadRef,
}: {
  following: boolean;
  color?: string | null;
  moto?: boolean;
  epoch: number;
  liveRef: React.MutableRefObject<MotionSample | null>;
  /** La direzione della mappa adesso (il marker ruota rispetto allo schermo). */
  mapHeadRef: React.MutableRefObject<number>;
}) {
  const read = () => {
    const f = liveRef.current ?? roadStore.get().fix;
    return f ? { lat: f.lat, lng: f.lng, rot: (f.heading ?? 0) - mapHeadRef.current } : null;
  };
  const [shown, setShown] = useState(read);
  useEffect(() => {
    if (following) return;
    setShown(read());
    const t = setInterval(() => setShown(read()), FREE_CAR_MS);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [following]);
  const fix = shown ?? read();
  if (!fix) return null;
  return (
    <RoadLiveCarMarker
      key={`car-${epoch}`}
      coordinate={{ latitude: fix.lat, longitude: fix.lng }}
      rotation={fix.rot}
      color={color}
      moto={moto}
      opacity={following ? 0 : 1}
    />
  );
});

/**
 * REG-687: la mappa in un pezzo a sé, con props stabili. Si ridisegna solo
 * quando cambia davvero qualcosa (sgancio/ritorno, bussola, pannello), non a
 * ogni render della schermata.
 */
const LiveMap = React.memo(function LiveMap({
  mapRef,
  center,
  panelH,
  following,
  carColor,
  moto,
  carEpoch,
  liveRef,
  mapHeadRef,
  onPanDrag,
  onRegionDone,
  onPin,
  onMapPress,
  openPinId,
  night,
  exam,
  history,
  historyShown,
}: {
  openPinId: string | null;
  /** REG-697: mappa notte (MapKit scura su iOS, stile in grigi su Android). */
  night: boolean;
  /** REG-723: tocco su una segnalazione / sulla mappa fuori dalle segnalazioni. */
  onPin: (clientId: string) => void;
  onMapPress: () => void;
  mapRef: React.RefObject<MapView | null>;
  center: { lat: number; lng: number; heading: number };
  panelH: number;
  following: boolean;
  carColor?: string | null;
  /** REG-753: guida moto, la moto 3D al posto dell'auto. */
  moto?: boolean;
  carEpoch: number;
  liveRef: React.MutableRefObject<MotionSample | null>;
  mapHeadRef: React.MutableRefObject<number>;
  onPanDrag: () => void;
  onRegionDone: () => void;
  /** Ricca 8: tracce delle ultime guide dell'allievo e se mostrarle. */
  history: HistoryLine[];
  historyShown: boolean;
  /** R4: Road Exam = tratteggio grafite dell'esame. */
  exam?: boolean;
}) {
  const where = useMemo(() => ({ lat: center.lat, lng: center.lng }), [center]);
  // REG-723: di notte la mappa è scura su tutte e due (iOS: stile notte nativo,
  // senza più il velo nero sopra), quindi linee chiare su tutte e due.
  const darkMap = night;
  const initialCamera = useMemo(() => {
    const t = cameraTarget(0, null);
    return {
      center: { latitude: center.lat, longitude: center.lng },
      heading: center.heading,
      pitch: t.pitch,
      altitude: t.altitude,
      zoom: zoomForAltitude(t.altitude),
    };
  }, [center]);
  const padding = useMemo(() => ({ top: MAP_PADDING_TOP, right: 0, bottom: 8 + panelH, left: 0 }), [panelH]);
  const legal = useMemo(() => ({ top: 0, right: 0, bottom: 8 + panelH + 14, left: 18 }), [panelH]);
  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      initialCamera={initialCamera}
      mapPadding={padding}
      legalLabelInsets={legal}
      mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
      customMapStyle={roadMapStyle(night)}
      showsPointsOfInterests={false}
      // Niente edifici 3D: su Apple Maps coprono il percorso, che è il dato di Road.
      showsBuildings={false}
      showsCompass={false}
      showsScale={false}
      showsTraffic={false}
      showsUserLocation={false}
      toolbarEnabled={false}
      // REG-679: pan, zoom e rotazione nativi (prima rotazione e inclinazione erano spente).
      rotateEnabled
      pitchEnabled
      zoomEnabled
      scrollEnabled
      userInterfaceStyle={night ? 'dark' : 'light'}
      onPanDrag={onPanDrag}
      onRegionChangeComplete={onRegionDone}
      onPress={(e) => {
        // Il tocco su una segnalazione arriva anche alla mappa: si ignora.
        if ((e.nativeEvent as { action?: string }).action === 'marker-press') return;
        onMapPress();
      }}
    >
      {/* REG-652: posti fissi, PRIMA degli altri figli (crash AIRMap, vedi RoadGuideOverlay) */}
      <LiveGuide center={where} night={darkMap} />
      {/* Ricca 8: le guide passate, posti fissi sotto la traccia in corso. */}
      <LiveHistory center={where} night={darkMap} lines={history} shown={historyShown} />
      <LiveTrack center={where} night={darkMap} exam={exam} />
      <LiveExtents center={where} />
      {exam ? null : <LiveExamTry center={where} />}
      {/* REG-723: partenza e frecce del verso, posti fissi subito dopo la traccia. */}
      <LiveEnds center={where} night={darkMap} />
      <LivePins onPin={onPin} openId={openPinId} />
      <LiveCarMarker following={following} color={carColor} moto={moto} epoch={carEpoch} liveRef={liveRef} mapHeadRef={mapHeadRef} />
    </MapView>
  );
});

// ─── Navigazione: prossima svolta e tappa ───────────────────────────────────

function useNav(): NavState {
  const guide = useRoadSelector((s) => s.guide);
  const fix = useRoadSelector((s) => s.fix);
  const reached = useRoadSelector((s) => s.planProgress.reached);
  const skipped = useRoadSelector((s) => s.reroute.skipped);
  const offSince = useRoadSelector((s) => s.reroute.offSince);
  const measured = useMemo(() => (guide?.line && guide.line.length >= 2 ? measureLine(guide.line) : null), [guide?.line]);
  const steps = useMemo(() => (measured && guide?.steps?.length ? placeSteps(measured, guide.steps) : []), [measured, guide?.steps]);
  const stops = guide?.stops ?? EMPTY_STOPS;
  const stopAlong = useMemo(() => (measured ? placeStops(measured, stops) : []), [measured, stops]);
  const along = useRef(0);
  const lineRef = useRef(measured);
  if (lineRef.current !== measured) {
    lineRef.current = measured;
    along.current = 0;
  }
  const done = useMemo(() => [...reached, ...skipped], [reached, skipped]);
  return useMemo(() => {
    if (!fix) return { step: null, then: null, stop: null, left: null, offLine: false };
    const offConfirmed = offSince != null && fix.t - offSince >= REROUTE_OFF_MS;
    const r = navState({ m: measured, steps, stops, stopAlong, done, p: fix, prevAlong: along.current, offConfirmed });
    along.current = r.along;
    return r;
  }, [fix, measured, steps, stops, stopAlong, done, offSince]);
}

// ─── Schermata ──────────────────────────────────────────────────────────────

type CamMode = 'follow' | 'free' | 'returning';
/** Un trascinamento oltre questi punti sgancia la camera (prima 8: più reattivo). */
const DRAG_RELEASE_PT = 4;
/** Il GPS dell'ascolto è fermo da tanto: i punti del tracking tornano buoni. */
const WATCH_STALE_MS = 3000;
/** Un fix più vecchio di così rispetto a ora: l'orologio non torna, vale l'arrivo. */
const FIX_MAX_AGE_MS = 3000;
/** Il loop non chiede la camera più spesso di così (schermi a 120 Hz). */
const MIN_FRAME_MS = 15;
/** REG-696: quanto resta il toast della segnalazione. */
const TOAST_MS = 8_000;
/** REG-699: quanto resta l'avviso di fine guida. */
const END_ALERT_SHOW_MS = 8_000;
/** REG-698: dopo ~1 s di camera ferma il loop rallenta (auto ferma al semaforo). */
const IDLE_AFTER_FRAMES = 60;
const IDLE_FRAME_MS = 100;

/** Due pose che a schermo non si distinguono (meno di 2 cm, 0,05°, 0,2 m). */
function samePose(a: CamPose, b: CamPose) {
  return (
    Math.abs(a.lat - b.lat) < 2e-7 &&
    Math.abs(a.lng - b.lng) < 2e-7 &&
    Math.abs(headingDelta(a.heading, b.heading)) < 0.05 &&
    Math.abs(a.pitch - b.pitch) < 0.05 &&
    Math.abs(a.altitude - b.altitude) < 0.2
  );
}

const altitudeForZoom = (zoom: number) => 900 * Math.pow(2, 16.4 - zoom);

/**
 * REG-801: in piazzale (gruppo moto in Birilli) niente mappa né GPS: è un'altra
 * schermata. Tutto il resto è la mappa dal vivo.
 */
export default function RoadScreen() {
  const yard = useRoadSelector((s) => s.session?.surface === 'yard');
  return yard ? <YardLive /> : <RoadMapScreen />;
}

function RoadMapScreen() {
  useKeepAwake('reglo-road');
  // REG-697: dal tramonto all'alba mappa e superfici scure (solo grigi e nero).
  const night = useRoadNight();
  // REG-723: passaggio con la barra «Torna in Road» senza scatti. Sotto il velo
  // che sale (RoadController) Road si stringe appena quando si riduce, e
  // arrivando si allarga dal 98,5% mentre il velo scende.
  const minimized = useRoadMinimized();
  const switchScale = useSharedValue(SWITCH_SCALE_IN);
  useEffect(() => {
    switchScale.value = withTiming(minimized ? SWITCH_SCALE_OUT : 1, {
      duration: minimized ? ROAD_COVER_MS : ROAD_SWITCH_MS + 40,
      easing: Easing.out(Easing.cubic),
      reduceMotion: ReduceMotion.Never,
    });
  }, [minimized, switchScale]);
  const switchStyle = useAnimatedStyle(() => ({ transform: [{ scale: switchScale.value }] }));
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const session = useRoadSelector((s) => s.session);
  const lesson = session?.lesson ?? null;
  // R4: Road Exam (solo tracciato) = card e pannello d'esame, tratteggio grafite.
  const exam = session?.mode === 'exam';
  // REG-753: guida moto (istruttore nell'auto al seguito) = quadrante e moto 3D.
  // REG-801: guida di gruppo = testata del gruppo, segnalazioni per allievo.
  const group = session?.mode === 'group';
  const moto = !exam && (isMotoRoadLesson(lesson) || lesson?.group?.kind === 'moto');
  // Ricca 8: le ultime tracce dell'allievo, chieste una volta dopo l'avvio.
  const history = useRoadHistory(session?.id ?? null, lesson?.student?.id ?? null);
  const historyShown = useRoadHistoryShown();
  const mapRef = useRef<MapView>(null);
  const [following, setFollowing] = useState(true);
  const [panelH, setPanelHRaw] = useState(220);
  // REG-698: la mappa si risposta solo per cambi veri del pannello (non per mezzo punto di layout).
  const setPanelH = useCallback((h: number) => setPanelHRaw((cur) => (Math.abs(cur - h) > 4 ? h : cur)), []);
  const [topH, setTopH] = useState(0);
  const [mapHeading, setMapHeading] = useState(0);
  const [ending, setEnding] = useState(false);
  // REG-673: al ritorno dal background il marker si rimonta da zero.
  const [carEpoch, setCarEpoch] = useState(0);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);

  // ── Movimento fluido (REG-678) ──
  const motion = useRef(createLiveMotion(null)).current;
  const liveCam = useRef(createLiveCamera()).current;
  const carRot = useSharedValue(0);
  const carHalo = useSharedValue(CAR_DISC);
  const carVisible = useSharedValue(1);
  /** L'ultimo campione del movimento: lo legge il marker a mappa libera. */
  const liveRef = useRef<MotionSample | null>(null);
  /** Metri alla prossima svolta (dalla card in alto): lo zoom automatico scende lì (REG-688). */
  const turnRef = useRef<number | null>(null);

  // ── Chi comanda la camera (REG-684/685) ──
  // Un ref e non uno stato: il loop lo legge a ogni fotogramma, quindi lo
  // sgancio vale dal tocco stesso. Prima era uno stato React: il loop si
  // fermava solo dopo il ridisegno di tutta la schermata e nel frattempo
  // rimetteva la camera sull'auto, mangiando i primi 100–300 ms di ogni
  // trascinamento («la mappa resta inchiodata»).
  const mode = useRef<CamMode>('follow');
  const lastTouch = useRef(0);
  const back = useRef<{ from: CamPose; t0: number } | null>(null);
  /** La direzione della camera adesso (marker a mappa libera, bussola). */
  const mapHeadRef = useRef(0);

  const release = useCallback(() => {
    lastTouch.current = Date.now();
    if (mode.current === 'free') return;
    mode.current = 'free';
    back.current = null;
    setFollowing(false);
    setMapHeading(mapHeadRef.current);
  }, []);

  // Ritorno morbido sull'auto: il loop stesso mescola la camera lasciata
  // dall'utente con quella che segue (niente animateCamera con frenata, niente
  // scatto quando riparte il fotogramma per fotogramma).
  const startReturn = useCallback(() => {
    if (mode.current !== 'free' || !liveRef.current) return;
    mode.current = 'returning';
    const begin = (c: Camera | null) => {
      if (mode.current !== 'returning') return; // un tocco nel frattempo
      motion.alignCamera();
      const smp = liveRef.current;
      if (!smp) return;
      const altitude = c?.altitude ?? (c?.zoom != null ? altitudeForZoom(c.zoom) : 900);
      back.current = {
        from: c
          ? {
              lat: c.center.latitude,
              lng: c.center.longitude,
              heading: c.heading ?? 0,
              pitch: c.pitch ?? cameraTarget(0, null).pitch,
              altitude,
              zoom: c.zoom ?? zoomForAltitude(altitude),
            }
          : { lat: smp.lat, lng: smp.lng, heading: smp.heading, pitch: cameraTarget(0, null).pitch, altitude, zoom: zoomForAltitude(altitude) },
        t0: Date.now(),
      };
    };
    const map = mapRef.current;
    if (!map) return begin(null);
    map.getCamera().then(begin, () => begin(null));
  }, [motion]);

  // ── GPS: una sola fonte, con l'ora del fix (REG-686) ──
  // Prima il movimento prendeva i punti sia dal tracking (in ritardo, a
  // gruppi) sia dall'ascolto da 1 s, timbrati con l'ora d'arrivo: un punto
  // vecchio arrivato dopo uno nuovo tirava l'auto indietro.
  const lastFixTs = useRef(0);
  const lastWatchAt = useRef(0);
  const feed = useCallback(
    (f: MotionFix, ts: number) => {
      if (ts <= lastFixTs.current) return;
      lastFixTs.current = ts;
      const now = Date.now();
      const age = now - ts;
      motion.push(f, age >= 0 && age < FIX_MAX_AGE_MS ? ts : now);
    },
    [motion],
  );

  // I punti del tracking servono solo finché l'ascolto non parte (o se tace).
  useEffect(() => {
    let last = roadStore.get().fix;
    if (last) feed(last, last.t);
    return roadStore.subscribe(() => {
      const f = roadStore.get().fix;
      if (!f || f === last) return;
      last = f;
      if (Date.now() - lastWatchAt.current > WATCH_STALE_MS) {
        feed(f, f.t);
        // REG-693: anche lo stato del segnale e la velocità seguono il tracking se l'ascolto tace.
        liveStatus.reportFix({ accuracy: f.accuracy, speed: f.speed });
      }
    });
  }, [feed]);

  // REG-693: stato del segnale e watchdog del tracking finché si è in guida.
  // REG-836: SOLO a guida in corso. Prima restavano accesi anche col riepilogo
  // aperto (stessa schermata sotto il foglio): dopo 30 s il watchdog riaccendeva
  // il GPS di una guida già chiusa.
  const roadPhase = useRoadSelector((st) => st.phase);
  const driving = roadPhase === 'active' || roadPhase === 'ending';
  useEffect(() => {
    roadSounds.prepare();
  }, []);
  useEffect(() => {
    if (!driving) return;
    liveStatus.start();
    return () => liveStatus.stop();
  }, [driving]);

  // L'ascolto della schermata: un punto al secondo, la fonte del movimento.
  // REG-698: provato a usare solo il task di tracking, ma su iOS consegna i fix
  // in ritardo e a gruppi (anche 20 s): per la mappa serve l'ascolto diretto.
  useEffect(() => {
    // REG-836: a guida chiusa (riepilogo sopra) niente più ascolto della posizione.
    if (!driving) return;
    let sub: Location.LocationSubscription | null = null;
    let alive = true;
    Location.watchPositionAsync(
      { accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 0, timeInterval: 1000 },
      (l) => {
        const c = l.coords;
        // REG-693: anche i fix scartati dicono qualcosa (GPS debole).
        liveStatus.reportFix({ accuracy: c.accuracy ?? null, speed: c.speed != null && c.speed >= 0 ? c.speed : null });
        if (c.accuracy != null && c.accuracy > 50) return;
        lastWatchAt.current = Date.now();
        fixHistory.push(c.latitude, c.longitude, l.timestamp);
        feed(
          {
            lat: c.latitude,
            lng: c.longitude,
            speed: c.speed != null && c.speed >= 0 ? c.speed : null,
            heading: c.heading != null && c.heading >= 0 ? c.heading : null,
            accuracy: c.accuracy ?? null,
          },
          l.timestamp,
        );
      },
    )
      .then((s) => {
        if (alive) sub = s;
        else s.remove();
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      sub?.remove();
    };
  }, [feed, driving]);

  // REG-689: l'auto si aggancia alla linea del giro (anche dopo un riaggancio).
  useEffect(() => {
    let line: unknown = undefined;
    const apply = () => {
      const g = roadStore.get().guide?.line ?? null;
      if (g === line) return;
      line = g;
      motion.setSnap(g && g.length >= 2 ? createLineSnap(measureLine(g)) : null);
    };
    apply();
    const off = roadStore.subscribe(apply);
    return () => {
      off();
      motion.setSnap(null);
    };
  }, [motion]);

  // La camera segue l'auto a ogni fotogramma (REG-686: prima 30 al secondo,
  // con l'auto a 60: la strada «tremava» sotto l'auto).
  useEffect(() => {
    let raf = 0;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;
    let lastCam = 0;
    // REG-698: ultima posa mandata alla mappa e fotogrammi «uguali» di fila.
    let sent: CamPose | null = null;
    let still = 0;
    const schedule = () => {
      // Auto ferma e camera assestata da 1 s: 10 controlli al secondo invece di 60.
      if (still > IDLE_AFTER_FRAMES) idleTimer = setTimeout(tick, IDLE_FRAME_MS);
      else raf = requestAnimationFrame(tick);
    };
    const tick = () => {
      schedule();
      const now = Date.now();
      const smp = motion.sample(now);
      if (!smp) return;
      liveRef.current = smp;
      const frame = liveCam.step(now, smp.speed, turnRef.current);
      if (mode.current === 'free') {
        // REG-685: 10 s senza toccare la mappa → si torna da soli sull'auto.
        // REG-698: a mappa libera la camera è dell'utente: basta controllare a 10 Hz.
        still = IDLE_AFTER_FRAMES + 1;
        sent = null;
        // REG-723: con una segnalazione aperta si resta lì finché non la si chiude.
        if (now - lastTouch.current >= AUTO_RETURN_MS && !pinIdRef.current) startReturn();
        return;
      }
      const rot = headingDelta(smp.camHeading, smp.heading);
      if (Math.abs(rot - carRot.value) > 0.05) carRot.value = rot;
      const acc = smp.accuracy ?? 10;
      const halo = Math.max(CAR_DISC, Math.min(120, acc * 3.2));
      if (Math.abs(halo - carHalo.value) > 0.5) carHalo.value = halo;
      if (now - lastCam < MIN_FRAME_MS) return;
      const to: CamPose = {
        lat: smp.lat,
        lng: smp.lng,
        heading: smp.camHeading,
        pitch: frame.pitch,
        altitude: frame.altitude,
        zoom: frame.zoom,
      };
      let pose = to;
      if (mode.current === 'returning') {
        const r = back.current;
        if (!r) return; // si aspetta la camera di partenza
        const k = Math.min(1, (now - r.t0) / RETURN_MS);
        pose = blendPose(r.from, to, easeInOut(k));
        if (k >= 1) {
          mode.current = 'follow';
          back.current = null;
          setFollowing(true);
          setMapHeading(0);
        }
      }
      // REG-698: da fermi la posa non cambia: niente comandi inutili alla mappa.
      if (mode.current === 'follow' && sent && samePose(sent, pose)) {
        still++;
        return;
      }
      still = 0;
      sent = pose;
      lastCam = now;
      mapHeadRef.current = pose.heading;
      mapRef.current?.setCamera({
        center: { latitude: pose.lat, longitude: pose.lng },
        heading: pose.heading,
        pitch: pose.pitch,
        altitude: pose.altitude,
        zoom: pose.zoom,
      });
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (idleTimer) clearTimeout(idleTimer);
    };
  }, [motion, liveCam, carRot, carHalo, startReturn]);

  // L'auto ferma sullo schermo c'è solo mentre si segue; a mappa libera e
  // durante il ritorno c'è il marker (sta sul punto vero della mappa).
  useEffect(() => {
    carVisible.value = withTiming(following ? 1 : 0, { duration: 150, reduceMotion: ReduceMotion.Never });
  }, [following, carVisible]);

  // REG-652: linea suggerita, tappe e punti dell'allievo, una volta per sessione.
  const sessionId = session?.id;
  useEffect(() => {
    const cur = roadStore.get().session;
    if (!cur || cur.id !== sessionId || !cur.lesson) return;
    void loadRoadGuide(cur, waitFirstFix, (g) => roadStore.setGuide(g));
  }, [sessionId]);

  // REG-654: fuori percorso, lo store chiede il riaggancio (al massimo uno ogni 45 s).
  useEffect(() => {
    roadStore.setRerouteHandler((req) => {
      void fetchReroute(req.start, req.stops).then((route) => roadStore.applyReroute(req.sessionId, route));
    });
    return () => roadStore.setRerouteHandler(null);
  }, []);

  // La nota della guida si carica subito: il foglio «Note» si apre senza attese.
  useEffect(() => {
    // REG-801: nei gruppi la nota è per allievo (si apre dal suo menu).
    if (!group) prefetchRoadNotes(lesson);
  }, [lesson, group]);

  // Ritorno dal background: marker rimontato (REG-673).
  useEffect(() => {
    let prev = AppState.currentState;
    const sub = AppState.addEventListener('change', (next) => {
      const back = next === 'active' && prev !== 'active';
      prev = next;
      if (back) setCarEpoch((n) => n + 1);
    });
    return () => sub.remove();
  }, []);

  // Prima del primo punto del tracking: centra sull'ultima posizione nota.
  useEffect(() => {
    if (roadStore.get().fix) return;
    let alive = true;
    Location.getLastKnownPositionAsync()
      .then((p) => {
        if (!alive || !p || motion.ready) return;
        const t = cameraTarget(0, null);
        mapRef.current?.setCamera({
          center: { latitude: p.coords.latitude, longitude: p.coords.longitude },
          heading: 0,
          pitch: t.pitch,
          altitude: t.altitude,
          zoom: zoomForAltitude(t.altitude),
        });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [motion]);

  // Un gesto sulla mappa (trascinare, pizzicare, ruotare) sgancia la camera
  // SUBITO (ref, vedi sopra). Su iOS react-native-maps non dice se il
  // movimento nasce da un gesto: si guardano i tocchi sul contenitore (un
  // tocco fermo non sgancia) e il pan nativo (`onPanDrag`).
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = useCallback(
    (e: GestureResponderEvent) => {
      const t = e.nativeEvent;
      touch.current = { x: t.pageX, y: t.pageY };
      if ((t.touches?.length ?? 1) > 1) release();
    },
    [release],
  );
  const onTouchMove = useCallback(
    (e: GestureResponderEvent) => {
      lastTouch.current = Date.now();
      if (mode.current === 'free' || !touch.current) return;
      const t = e.nativeEvent;
      if ((t.touches?.length ?? 1) > 1 || Math.hypot(t.pageX - touch.current.x, t.pageY - touch.current.y) > DRAG_RELEASE_PT) {
        release();
      }
    },
    [release],
  );
  const onTouchEnd = useCallback(() => {
    touch.current = null;
  }, []);
  // Ogni tocco sulla schermata (mappa, card, bottoni) fa ripartire i 10 s.
  const onAnyTouch = useCallback(() => {
    lastTouch.current = Date.now();
  }, []);

  // Con la mappa libera: la direzione della mappa (bussola, auto marker).
  // ─── REG-723: segnalazione toccata (si ingrandisce e mostra il dettaglio) ──
  const [pinSel, setPinSel] = useState<PinSel | null>(null);
  const pinIdRef = useRef<string | null>(null);
  const pinTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const showPin = useCallback(async () => {
    const id = pinIdRef.current;
    const m = id ? roadStore.get().markers.find((x) => x.clientId === id) : null;
    if (!m) return;
    const p = await mapRef.current?.pointForCoordinate({ latitude: m.lat, longitude: m.lng }).catch(() => null);
    if (!p || pinIdRef.current !== id) return;
    setPinSel({ m, x: p.x, y: p.y });
  }, []);
  const closePin = useCallback(() => {
    clearTimeout(pinTimer.current);
    if (!pinIdRef.current) return;
    pinIdRef.current = null;
    lastTouch.current = Date.now();
    setPinSel(null);
  }, []);
  const onPin = useCallback(
    (id: string) => {
      const m = roadStore.get().markers.find((x) => x.clientId === id);
      if (!m) return;
      Haptics.selectionAsync().catch(() => undefined);
      release();
      pinIdRef.current = id;
      setPinSel(null);
      // La camera va sulla segnalazione (stessa direzione e zoom), poi il pin grande.
      mapRef.current?.animateCamera({ center: { latitude: m.lat, longitude: m.lng } }, { duration: PIN_FLY_MS });
      clearTimeout(pinTimer.current);
      pinTimer.current = setTimeout(() => void showPin(), PIN_FLY_MS + 60);
    },
    [release, showPin],
  );
  // Road novembre R3: tocco sul fumetto = foglio «Segnalazione» (tipo, giudizio, nota, sposta, elimina).
  const onPinOpen = useCallback(
    (clientId: string) => {
      const sid = roadStore.get().session?.id;
      if (!sid) return;
      closePin();
      openRoadMarkerSheet({ sessionId: sid, clientId, live: true });
    },
    [closePin],
  );
  const onPanDrag = useCallback(() => {
    closePin();
    release();
  }, [closePin, release]);
  useEffect(() => {
    if (following) closePin();
  }, [following, closePin]);
  useEffect(() => () => clearTimeout(pinTimer.current), []);

  const onRegionDone = useCallback(() => {
    if (mode.current !== 'free') return;
    mapRef.current
      ?.getCamera()
      .then((c) => {
        mapHeadRef.current = c?.heading ?? 0;
        setMapHeading(mapHeadRef.current);
      })
      .catch(() => undefined);
  }, []);

  const onRecenter = useCallback(() => {
    Haptics.selectionAsync().catch(() => undefined);
    startReturn();
  }, [startReturn]);

  /**
   * Ricca 8 — «Storico»: acceso, la camera si allarga per inquadrare le
   * tracce (e l'auto) e una riga dice cosa si sta guardando; «Ricentra»
   * riporta sull'auto. Spento, le tracce sfumano e la camera resta dov'è.
   */
  const [historyNote, setHistoryNote] = useState<HistoryNote | null>(null);
  const onHistory = useCallback(() => {
    const next = !roadHistoryToggle.get();
    Haptics.selectionAsync().catch(() => undefined);
    roadHistoryToggle.set(next);
    if (!next || !history.length) {
      setHistoryNote(null);
      return;
    }
    const first = lessonStudentName(roadStore.get().session?.lesson ?? null).split(' ')[0];
    const n = history.length;
    setHistoryNote({
      id: Date.now(),
      text: n === 1 ? `Ultima guida di ${first}` : `Ultime ${n} guide di ${first}`,
      days: history.map((h) => dayMonthShort(h.startedAt)),
    });
    const pts: HistoryPt[] = [];
    for (const line of history) for (let i = 0; i < line.pts.length; i += 2) pts.push(line.pts[i]);
    const car = liveRef.current;
    if (car) pts.push({ latitude: car.lat, longitude: car.lng });
    if (pts.length < 2) return;
    closePin();
    release();
    mapHeadRef.current = 0;
    setMapHeading(0);
    // Mappa dritta (nord in alto, senza inclinazione), poi inquadra tracce e
    // auto. I margini si SOMMANO a `mapPadding` (330 in alto per la guida, il
    // pannello in basso): qui solo un respiro ai lati, se no inquadrava mezza città.
    const map = mapRef.current;
    map?.animateCamera({ heading: 0, pitch: 0 }, { duration: 0 });
    requestAnimationFrame(() =>
      map?.fitToCoordinates(pts, { edgePadding: { top: 0, right: 80, bottom: 24, left: 40 }, animated: true }),
    );
  }, [history, closePin, release]);

  const onNorth = useCallback(() => {
    Haptics.selectionAsync().catch(() => undefined);
    mapRef.current?.animateCamera({ heading: 0 }, { duration: 350 });
    mapHeadRef.current = 0;
    setMapHeading(0);
  }, []);

  const onTurn = useCallback((m: number | null) => {
    turnRef.current = m;
  }, []);

  // Il centro iniziale della mappa si fissa una volta (la mappa è memo).
  const centerRef = useRef<{ lat: number; lng: number; heading: number } | null>(null);
  if (!session || !lesson) {
    return <View style={s.root} />;
  }
  if (!centerRef.current) {
    const f = session.last ?? roadStore.get().fix;
    centerRef.current = f ? { lat: f.lat, lng: f.lng, heading: f.heading ?? 0 } : { lat: 45.0703, lng: 7.6869, heading: 0 };
  }
  const center = centerRef.current;

  const topStart = insets.top + 4;
  const ctlBottom = 8 + panelH + 12;
  // «Termina guida»: dal pannello e, da REG-836, dalla card di fine orario. Stesso avviso.
  const onTermina = () => {
    if (ending) return;
    const name = lessonStudentName(lesson);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
    const endMsg = group
      ? 'La guida di gruppo viene segnata come completata per chi è presente e il GPS si spegne.'
      : `La guida con ${name} viene segnata come completata e il GPS si spegne.`;
    Alert.alert('Terminare la guida?', endMsg, [
      { text: 'Annulla', style: 'cancel' },
      {
        text: 'Termina',
        onPress: async () => {
          setEnding(true);
          const ok = await endRoad();
          setEnding(false);
          if (ok) router.push('/road/riepilogo');
        },
      },
    ], roadAlertStyle());
  };
  // REG-687: dove sta l'auto mentre si segue = il centro dell'area della mappa
  // senza il padding (lì cade il centro della camera). Calcolato, non misurato:
  // prima la camera si fermava 260 ms per chiederlo alla mappa.
  const carPt = box ? { x: box.w / 2, y: MAP_PADDING_TOP + (box.h - MAP_PADDING_TOP - (8 + panelH)) / 2 } : null;

  return (
    <Animated.View style={[s.root, night && ns.root, switchStyle]} onTouchStart={onAnyTouch}>
      <View
        style={StyleSheet.absoluteFill}
        onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
      >
        <LiveMap
          mapRef={mapRef}
          center={center}
          panelH={panelH}
          following={following}
          carColor={lesson.carColor}
          moto={moto}
          carEpoch={carEpoch}
          liveRef={liveRef}
          mapHeadRef={mapHeadRef}
          onPanDrag={onPanDrag}
          onRegionDone={onRegionDone}
          onPin={onPin}
          onMapPress={closePin}
          openPinId={pinSel?.m.clientId ?? null}
          night={night}
          history={history}
          historyShown={historyShown}
          exam={exam}
        />
      </View>

      {/* REG-722: la linea agganciata viene dai dati OSM */}
      <View pointerEvents="none" style={[s.osmCredit, { bottom: 8 + panelH + 6 }]}>
        <OsmCredit night={night} />
      </View>

      {/* REG-723: la segnalazione toccata, grande, con il dettaglio. */}
      {pinSel ? <LivePinDetail key={pinSel.m.clientId} sel={pinSel} onPress={onPinOpen} /> : null}

      {carPt ? (
        <RoadLiveCar x={carPt.x} y={carPt.y} rotation={carRot} halo={carHalo} visible={carVisible} color={lesson.carColor} moto={moto} />
      ) : null}

      {exam ? <ExamTopCard top={topStart} /> : <LiveTop top={topStart} onLayoutTop={setTopH} topH={topH} onTurn={onTurn} night={night} onTermina={onTermina} />}

      <LiveControls
        bottom={ctlBottom}
        following={following}
        mapHeading={mapHeading}
        onRecenter={onRecenter}
        onNorth={onNorth}
        night={night}
        hasHistory={!exam && history.length > 0}
        historyShown={historyShown}
        onHistory={onHistory}
        historyNote={historyNote}
        onExamRoutes={exam ? undefined : () => router.push('/road/percorsi-esame')}
        moto={moto}
      />

      {exam ? (
        <ExamPanel
          onLayoutH={setPanelH}
          ending={ending}
          insetsBottom={insets.bottom}
          onTermina={() => {
            if (ending) return;
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
            Alert.alert('Terminare la registrazione?', 'Il percorso dell\'esame viene salvato e il GPS si spegne.', [
              { text: 'Annulla', style: 'cancel' },
              {
                text: 'Termina',
                onPress: async () => {
                  setEnding(true);
                  const ok = await endRoad();
                  setEnding(false);
                  if (ok) router.push('/road/riepilogo');
                },
              },
            ], roadAlertStyle());
          }}
        />
      ) : (
      <LivePanel
        lessonName={lessonStudentName(lesson)}
        onLayoutH={setPanelH}
        ending={ending}
        onSegnala={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
          router.push('/road/segnala');
        }}
        onTermina={onTermina}
        onNotes={() => void openRoadNotes(router, lesson)}
        onPagellino={() => {
          if (!group) return openRoadPagellino(router, lesson, { showStayChip: true });
          // REG-801: pagellino per allievo, si parte da chi guida (o dal primo presente).
          const st = roadStore.get();
          const first = currentDriverId(st.turns) ?? presentOf(st.participants)[0]?.studentId;
          if (first) openGroupPagellino(router, first, { showStayChip: true });
        }}
        insetsBottom={insets.bottom}
        night={night}
      />
      )}
    </Animated.View>
  );
}

// ─── In alto: svolta, punto critico, tappa, toast ───────────────────────────

/**
 * REG-699: avviso a 5 minuti dalla fine e a fine orario, una volta sola per
 * soglia, visibile 8 s (vibrazione di avviso). Se si entra in Road già oltre
 * una soglia, quella non si ripete.
 */
function useEndAlert(endsAt: string | null, endCard = false) {
  const [shown, setShown] = useState<{ key: string; title: string; sub: string } | null>(null);
  useEffect(() => {
    if (!endsAt) return;
    const end = new Date(endsAt).getTime();
    const hm = formatHm(end);
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (when: number, key: string, title: string, sub: string) => {
      const wait = when - Date.now();
      if (wait < 0) return;
      timers.push(
        setTimeout(() => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
          void roadSounds.play('chime');
          setShown({ key, title, sub });
          timers.push(setTimeout(() => setShown((cur) => (cur?.key === key ? null : cur)), END_ALERT_SHOW_MS));
        }, wait),
      );
    };
    at(end - END_WARN_MS, `warn-${end}`, 'Mancano 5 minuti', `La guida finisce alle ${hm}`);
    // REG-836: a fine orario c'è la card che resta («Si chiude da sola alle …»);
    // il toast di 8 secondi vale solo dove Road non si chiude da sola (server vecchio).
    if (!endCard) at(end, `end-${end}`, 'Orario della guida finito', `Era fino alle ${hm}: quando sei in sede, «Termina guida»`);
    return () => timers.forEach(clearTimeout);
  }, [endsAt, endCard]);
  return shown;
}

/**
 * REG-836: la card di fine orario. Compare alla fine della guida (mai prima) e
 * resta finché non si sceglie; dopo «Continua 15 min» torna 5 minuti prima
 * della nuova chiusura. `null` = non è ancora il momento, o Road qui non si
 * chiude da sola.
 */
function useEndCard(sessionId: string | null, endsAt: string | null, autoEndAt: number | null) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(false);
    if (!sessionId || !endsAt || autoEndAt == null) return;
    const from = endCardFrom({ endsAt: new Date(endsAt).getTime(), autoEndAt, snoozedFor: endCardSnooze.get(sessionId) });
    const show = () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
      void roadSounds.play('chime');
      setOn(true);
    };
    const wait = from - Date.now();
    // Già oltre (Road riaperta dopo la fine): la card c'è subito, senza suono.
    if (wait <= 0) {
      setOn(true);
      return;
    }
    const t = setTimeout(show, wait);
    return () => clearTimeout(t);
  }, [sessionId, endsAt, autoEndAt]);
  return on ? autoEndAt : null;
}

function LiveTop({
  top,
  topH,
  onLayoutTop,
  onTurn,
  night,
  onTermina,
}: {
  /** REG-836: «Termina guida» dalla card di fine orario (lo stesso avviso del pannello). */
  onTermina: () => void;
  night: boolean;
  top: number;
  topH: number;
  onLayoutTop: (h: number) => void;
  /** Metri alla prossima svolta, per lo zoom automatico (REG-688). */
  onTurn: (meters: number | null) => void;
}) {
  const nav = useNav();
  const turnM = nav.step?.meters ?? null;
  useEffect(() => {
    onTurn(turnM);
  }, [turnM, onTurn]);
  const watch = useRoadSelector((s) => s.hotspotWatch);
  const planAlert = useRoadSelector((s) => s.planAlert);
  const toast = useRoadSelector((s) => s.toast);
  const session = useRoadSelector((s) => s.session);
  const alert = watch.alert;
  const hasNav = !!(nav.step || nav.stop || nav.offLine);
  const below = hasNav ? top + topH + 10 : top;
  // Ricca 07/11: con «Mantieni la durata prenotata» la fine è quella spostata dall'anticipo.
  const driveEnd = session?.lesson ? lessonDriveEnd(session.lesson) : null;
  const autoEndAt = roadAutoEndMs(session?.lesson);
  const endAlert = useEndAlert(driveEnd, autoEndAt != null);
  // REG-836: card di fine orario, «Continua 15 min» e la sua conferma.
  // Solo a guida in corso: sotto il riepilogo la card non deve restare.
  const liveNow = useRoadSelector((st) => st.phase === 'active');
  const endCardAt = useEndCard(liveNow ? session?.id ?? null : null, driveEnd, autoEndAt);
  const [extending, setExtending] = useState(false);
  const [extended, setExtended] = useState<number | null>(null);
  useEffect(() => {
    if (extended == null) return;
    const t = setTimeout(() => setExtended(null), AUTO_END_CONFIRM_MS);
    return () => clearTimeout(t);
  }, [extended]);
  const onExtend = useCallback(async () => {
    if (extending) return;
    setExtending(true);
    const at = await extendRoad();
    setExtending(false);
    if (at != null) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      setExtended(at);
    }
  }, [extending]);

  // ── Punto critico (REG-681) ──
  const [decision, setDecision] = useState<{ key: string; clientId: string; outcome: RoadHotspotOutcome } | null>(null);
  const alertKey = alert?.hotspot.key ?? null;
  const phase = alert?.phase ?? null;
  // Comparsa: un colpo leggero; sul punto: un tocco più netto (si guarda la card).
  useEffect(() => {
    if (!alertKey) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    // REG-697: col telefono nel supporto la vibrazione non si sente.
    void roadSounds.play('alert');
  }, [alertKey]);
  useEffect(() => {
    if (phase === 'at') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined);
  }, [phase, alertKey]);
  // Nuova card: la decisione di prima non vale più.
  useEffect(() => {
    setDecision((d) => (d && d.key !== alertKey ? null : d));
  }, [alertKey]);
  // Dopo il punto la card resta 20 s per decidere, anche da fermi (senza fix).
  const leftAt = alert?.leftAt ?? null;
  const decided = alert?.decided === true;
  useEffect(() => {
    if (!alertKey || leftAt == null || decision || decided) return;
    const t = setTimeout(() => roadStore.closeHotspotAlert(alertKey), Math.max(400, HOTSPOT_DECIDE_MS - (Date.now() - leftAt)));
    return () => clearTimeout(t);
  }, [alertKey, leftAt, decision, decided]);
  // «Segnato»: resta 5 s con «Annulla» (come le segnalazioni), poi la card si chiude.
  useEffect(() => {
    if (!decision) return;
    const t = setTimeout(() => roadStore.closeHotspotAlert(decision.key), CHECK_DONE_MS);
    return () => clearTimeout(t);
  }, [decision]);

  const onDecide = async (outcome: RoadHotspotOutcome) => {
    if (!alert || decision) return;
    if (outcome === 'better') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid).catch(() => undefined);
    const key = alert.hotspot.key;
    roadStore.markHotspotDecided(key, true);
    const clientId = await recordHotspotCheck(alert.hotspot, outcome);
    if (clientId) setDecision({ key, clientId, outcome });
    else roadStore.markHotspotDecided(key, false);
  };
  const onUndoCheck = () => {
    if (!decision) return;
    Haptics.selectionAsync().catch(() => undefined);
    void undoHotspotCheck(decision.clientId);
    roadStore.markHotspotDecided(decision.key, false);
    setDecision(null);
  };

  // ── Tappa del giro (REG-650): si chiude da sola anche da fermi ──
  const planAlertId = planAlert ? `${planAlert.key}:${planAlert.reached ? 'ok' : 'near'}` : null;
  useEffect(() => {
    if (!planAlert) return;
    const left = (planAlert.reached ? PLAN_REACHED_MS : PLAN_ALERT_MS) - (Date.now() - planAlert.at);
    const t = setTimeout(() => roadStore.dismissPlanAlert(planAlert.key), Math.max(400, left));
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planAlertId]);
  useEffect(() => {
    if (!planAlertId) return;
    if (planAlertId.endsWith(':ok')) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      void roadSounds.play('chime');
    }
    // L'avvicinamento alla tappa lo dice già la card in alto: niente colpo se c'è.
    else if (!hasNav) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined);
      void roadSounds.play('chime');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planAlertId]);
  // Con la card in alto l'avviso «tra 300 m» è un doppione: resta solo «raggiunta».
  const showPlan = planAlert && (planAlert.reached || !hasNav) && !alert;
  // REG-836: in alto, a fine orario: la conferma di «Continua» o la card.
  const endTop = extended != null ? 'extended' : endCardAt != null ? 'card' : null;

  // Il toast «Segnato: …» resta 8 secondi (forma neutra: «Velocità segnato» non accordava).
  const toastId = toast?.clientId;
  // REG-696: ogni «Qui / N s fa» lascia altri 8 s per ripensarci.
  const toastRev = toast?.rev ?? 0;
  useEffect(() => {
    if (!toastId) return;
    // REG-696: 8 s (prima 5): chi guida deve fare in tempo a scegliere «Qui» o «Annulla».
    const t = setTimeout(() => roadStore.dismissToast(toastId), TOAST_MS);
    return () => clearTimeout(t);
  }, [toastId, toastRev]);
  const onPlace = (want: 'retro' | 'here') => {
    if (!toast || toast.placed === want) return;
    Haptics.selectionAsync().catch(() => undefined);
    void swapRoadMarkerPlace(toast.clientId);
  };
  const onUndo = () => {
    if (!toast) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    void undoRoadMarker(toast.clientId);
  };

  // Guida appena avviata da Road libero: «Annulla» per 10 secondi.
  const freeStarted = useSyncExternalStore(roadFreeStarted.subscribe, roadFreeStarted.get);
  const [undoing, setUndoing] = useState(false);
  const freeUntil = freeStarted && freeStarted.sessionId === session?.id ? freeStarted.until : 0;
  const [freeOpen, setFreeOpen] = useState(() => freeUntil > Date.now());
  useEffect(() => {
    const left = freeUntil - Date.now();
    setFreeOpen(left > 0);
    if (left <= 0) return;
    const t = setTimeout(() => setFreeOpen(false), left);
    return () => clearTimeout(t);
  }, [freeUntil]);
  const onUndoFree = async () => {
    if (undoing) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    setUndoing(true);
    const ok = await undoRoadFree();
    setUndoing(false);
    if (!ok) setFreeOpen(false);
  };

  return (
    <>
      {hasNav ? (
        <View style={[s.navWrap, { top }]} onLayout={(e) => onLayoutTop(e.nativeEvent.layout.height)} pointerEvents="box-none">
          <RoadNavCard nav={nav} style={s.navCard} night={night} />
        </View>
      ) : null}

      {alert ? (
        <RoadToastFrame key={alert.hotspot.key} style={[s.stack, { top: below }]}>
          <RoadHotspotCard
            alert={alert}
            decided={decision?.key === alert.hotspot.key ? decision.outcome : null}
            onDecide={(o) => void onDecide(o)}
            onUndo={onUndoCheck}
            onClose={() => roadStore.closeHotspotAlert(alert.hotspot.key)}
            style={s.inStack}
            night={night}
          />
        </RoadToastFrame>
      ) : showPlan && planAlert ? (
        <RoadToastFrame key={planAlertId ?? planAlert.key} style={[s.stack, s.card, night && ns.surface, V2_SHADOW.float, { top: below }]}>
          <Pressable
            onPress={() => roadStore.dismissPlanAlert(planAlert.key)}
            style={s.planRow}
            accessibilityRole="button"
            accessibilityLabel={
              planAlert.reached
                ? `Tappa ${planAlert.n} raggiunta: ${planAlert.title}`
                : `Tra ${planAlert.meters} metri, tappa ${planAlert.n}: ${planAlert.title}. ${planAlert.reason}`
            }
            testID="road-plan-alert"
          >
            <View style={[s.planNum, night && ns.inkBg]}>
              {planAlert.reached ? (
                <Animated.View key="ok" entering={ROAD_TEXT_IN}>
                  <Ionicons name="checkmark" size={24} color={night ? NIGHT.onInk : '#FFFFFF'} />
                </Animated.View>
              ) : (
                <Text style={[s.planNumTx, night && ns.onInk]}>{planAlert.n}</Text>
              )}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[s.cardT1, night && ns.ink3]} numberOfLines={1}>
                {planAlert.reached ? `Tappa ${planAlert.n} raggiunta` : `Tra ${planAlert.meters} m · tappa ${planAlert.n}`}
              </Text>
              <Text style={[s.cardT2, night && ns.ink]} numberOfLines={1}>{planAlert.title}</Text>
              <ExpandableText text={planAlert.reason} numberOfLines={1} style={[s.cardT3, night && ns.ink2]} testID="road-plan-reason" />
            </View>
          </Pressable>
        </RoadToastFrame>
      ) : null}

      {/* Toast della segnalazione appena fatta: in basso sopra il pannello non
          coprirebbe niente, ma lì c'è il pollice; resta sotto le card in alto. */}
      {toast && !alert ? (
        <RoadToastFrame key={toast.clientId} style={[s.stack, s.toast, s.toastCol, { top: below + (showPlan ? 104 : 0) }]}>
          <View style={s.toastRow}>
          <View style={s.toastIc}>
            <Image source={markerArt(toast.kind)} style={s.toastImg} resizeMode="contain" />
            {toast.sentiment ? <SentimentBadge sentiment={toast.sentiment} size={18} style={s.toastSg} /> : null}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            {/* REG-801: nei gruppi il toast dice a chi è andata. */}
            <Text style={s.toastT1} numberOfLines={1}>
              Segnato: {toast.label}
              {toast.studentName ? ` · ${firstNameOf(toast.studentName)}` : ''}
            </Text>
            {toast.retroSec != null ? (
              // REG-696: la segnalazione va dov'era l'auto poco prima; «Qui» la rimette dove si è ora.
              <View style={s.placeRow} accessibilityRole="radiogroup">
                <Pressable
                  onPress={() => onPlace('retro')}
                  hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: toast.placed === 'retro' }}
                  accessibilityLabel={`Dov'eri ${toast.retroSec} secondi fa`}
                  testID="road-place-retro"
                >
                  <Text style={[s.placeTx, toast.placed === 'retro' && s.placeOn]}>{toast.retroSec} s fa</Text>
                </Pressable>
                <Text style={s.placeSep}>·</Text>
                <Pressable
                  onPress={() => onPlace('here')}
                  hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: toast.placed === 'here' }}
                  accessibilityLabel="Dove sei adesso"
                  testID="road-place-here"
                >
                  <Text style={[s.placeTx, toast.placed === 'here' && s.placeOn]}>Qui</Text>
                </Pressable>
              </View>
            ) : (
              <Text style={s.toastT2} numberOfLines={1}>
                {[toast.street, formatHm(toast.at)].filter(Boolean).join(' · ')}
              </Text>
            )}
          </View>
          <Pressable onPress={onUndo} style={({ pressed }) => [s.undo, pressed && { opacity: 0.7 }]} testID="road-undo">
            <Text style={s.undoTx}>Annulla</Text>
          </Pressable>
          </View>
          {/* R7 (Tiziano 10/11/2026): punto o zona. «Punto» è già scelto, quindi
              chi segnala un punto non tocca niente; «Zona» = l'ultima lunghezza
              usata, e nella stessa riga 50 / 100 / 200 per cambiarla. */}
          <ExtentChoice extentM={toast.extentM} onChange={(v) => void setRoadMarkerExtent(toast.clientId, v)} />
        </RoadToastFrame>
      ) : null}

      {freeOpen && freeStarted && !toast && !alert ? (
        <RoadToastFrame key={freeStarted.sessionId} style={[s.stack, s.toast, s.freeBanner, { top: below + (showPlan ? 104 : 0) }]}>
          <Text style={[s.toastT1, { flex: 1 }]} numberOfLines={1}>
            In agenda: {freeStarted.label}
          </Text>
          <Pressable
            onPress={() => void onUndoFree()}
            disabled={undoing}
            style={({ pressed }) => [s.undo, pressed && { opacity: 0.7 }]}
            testID="road-free-undo"
          >
            <BusyLabel busy={undoing} color={'#FFFFFF'}><Text style={s.undoTx}>Annulla</Text></BusyLabel>
          </Pressable>
        </RoadToastFrame>
      ) : null}

      {/* R4c: il percorso d'esame provato, con «Togli» (quando in alto non c'è altro). */}
      {!toast && !alert && !showPlan && !endAlert && !endTop && !(freeOpen && freeStarted) ? <ExamTryCard top={below} /> : null}

      {/* REG-801: la testata del gruppo (apre «Il gruppo»), quando in alto non c'è altro. */}
      {session?.mode === 'group' && !hasNav && !toast && !alert && !showPlan && !endAlert && !endTop ? <GroupTopCard top={below} night={night} /> : null}

      {/* REG-699: «mancano 5 minuti» e «orario finito», 8 s, sotto le card in alto. */}
      {endAlert && !endTop && !toast && !alert && !(freeOpen && freeStarted) ? (
        <RoadToastFrame key={endAlert.key} style={[s.stack, s.toast, s.freeBanner, { top: below + (showPlan ? 104 : 0) }]}>
          <View style={{ flex: 1, minWidth: 0 }} testID="road-end-alert">
            <Text style={s.toastT1} numberOfLines={1}>{endAlert.title}</Text>
            <Text style={s.toastT2} numberOfLines={1}>{endAlert.sub}</Text>
          </View>
        </RoadToastFrame>
      ) : null}

      {/* REG-836: dopo «Continua 15 min», la conferma (4 s). */}
      {endTop === 'extended' && !toast && !alert && !(freeOpen && freeStarted) ? (
        <RoadToastFrame key={`extended-${extended}`} style={[s.stack, s.toast, s.freeBanner, { top: below + (showPlan ? 104 : 0) }]}>
          <View style={{ flex: 1, minWidth: 0 }} testID="road-end-extended">
            <Text style={s.toastT1} numberOfLines={1}>{`Si chiude alle ${formatHm(extended!)}`}</Text>
            <Text style={s.toastT2} numberOfLines={1}>Te lo ricordo 5 minuti prima</Text>
          </View>
        </RoadToastFrame>
      ) : null}

      {/* REG-836: fine orario. Resta finché non si sceglie; senza tocco la guida si chiude da sola. */}
      {endTop === 'card' && !toast && !alert && !(freeOpen && freeStarted) ? (
        <RoadToastFrame
          key={`end-card-${endCardAt}`}
          style={[s.stack, s.card, s.endCard, night && ns.surface, V2_SHADOW.float, { top: below + (showPlan ? 104 : 0) }]}
        >
          <View testID="road-end-card">
            <Text style={[s.cardT1, night && ns.ink3]} numberOfLines={1}>Orario finito</Text>
            <Text style={[s.cardT2, s.endT2, night && ns.ink]} numberOfLines={1}>{`Si chiude da sola alle ${formatHm(endCardAt!)}`}</Text>
            <View style={s.endActs}>
              <Button
                size="medium"
                variant="secondary"
                label="Continua 15 min"
                onPress={() => void onExtend()}
                busy={extending}
                style={s.endBtn}
                night={night}
                testID="road-end-extend"
              />
              <Button
                size="medium"
                label="Termina guida"
                onPress={onTermina}
                disabled={extending}
                style={s.endBtn}
                night={night}
                testID="road-end-termina"
              />
            </View>
          </View>
        </RoadToastFrame>
      ) : null}
    </>
  );
}

// ─── R4c: percorso d'esame provato in guida ─────────────────────────────────

/** L'id del percorso d'esame nel giro della guida (uno solo), o null. */
function useTriedExamRouteId() {
  return useRoadSelector((st) => st.session?.plan?.stops.find((x) => x.source === 'exam')?.examRouteId ?? null);
}

/**
 * Il tratteggio grafite del percorso d'esame provato: un posto fisso (crash AIRMap
 * aggiungendo figli), fermo e invisibile quando non c'è. La linea viene dai
 * percorsi già caricati per il foglio (o si caricano se si rientra in Road).
 */
const LiveExamTry = React.memo(function LiveExamTry({ center }: { center: { lat: number; lng: number } }) {
  const id = useTriedExamRouteId();
  const groups = useExamRouteGroups();
  useEffect(() => {
    if (id && !groups) void examRoutesStore.load();
  }, [id, groups]);
  const still = useMemo(() => STILL(center), [center]);
  const pts = useMemo(() => {
    const r = examRoutesStore.route(id);
    return r && r.path.length >= 2 ? r.path.map(([latitude, longitude]) => ({ latitude, longitude })) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, groups]);
  const on = !!pts;
  return (
    <>
      <Polyline coordinates={on ? pts! : still} strokeColor={on ? '#FFFFFF' : NO_INK} strokeWidth={TRACK_W_EXAM + 4} lineCap="round" lineJoin="round" zIndex={2} />
      <Polyline
        coordinates={on ? pts! : still}
        strokeColor={on ? EXAM_INK : NO_INK}
        strokeWidth={TRACK_W_EXAM}
        lineCap="butt"
        lineJoin="round"
        lineDashPattern={EXAM_DASH}
        zIndex={2}
      />
    </>
  );
});

/** Card in alto (variante B: bianca, tratto grafite accanto al titolo) con «Togli». */
function ExamTryCard({ top }: { top: number }) {
  const id = useTriedExamRouteId();
  const stop = useRoadSelector((st) => st.session?.plan?.stops.find((x) => x.source === 'exam') ?? null);
  useExamRouteGroups();
  const [busy, setBusy] = useState(false);
  if (!id || !stop) return null;
  const r = examRoutesStore.route(id);
  const km = r ? `${formatKm(r.lengthMeters)} km` : null;
  // «Parte da Via … · 1,6 km» (Tiziano 10/11/2026); senza via, km e luogo.
  const sub = !r ? 'Percorso d\'esame' : r.startStreet ? `Parte da ${r.startStreet} · ${km}` : [km, r.examSite].filter(Boolean).join(' · ');
  return (
    <RoadToastFrame style={[s.stack, s.tryCard, V2_SHADOW.float, { top }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={s.tryHead}>
          <View style={s.tryMark} />
          <Text style={s.tryTitle} numberOfLines={1}>{stop.title}</Text>
        </View>
        <Text style={s.trySub} numberOfLines={1}>{sub}</Text>
      </View>
      <Pressable
        onPress={async () => {
          if (busy) return;
          Haptics.selectionAsync().catch(() => undefined);
          setBusy(true);
          await tryExamRoute(null);
          setBusy(false);
        }}
        style={({ pressed }) => [s.tryOff, V2_SHADOW.fab, pressed && { transform: [{ scale: 0.96 }] }]}
        accessibilityRole="button"
        accessibilityLabel="Togli il percorso d'esame"
        testID="road-exam-try-off"
      >
        <BusyLabel busy={busy} color={V2.ink}><Text style={s.tryOffTx}>Togli</Text></BusyLabel>
      </Pressable>
    </RoadToastFrame>
  );
}

/** Tasto tondo sulla mappa: apre «Prova un percorso d'esame»; nero se ce n'è uno nel giro. */
function ExamRoutesButton({ night, onPress }: { night: boolean; onPress: () => void }) {
  const on = !!useTriedExamRouteId();
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined);
        onPress();
      }}
      style={({ pressed }) => [s.round, on ? s.roundOn : night && ns.surface, V2_SHADOW.fab, pressed && { transform: [{ scale: 0.95 }] }]}
      accessibilityRole="button"
      accessibilityLabel="Prova un percorso d'esame"
      testID="road-exam-routes"
    >
      <Ionicons name="git-branch-outline" size={21} color={on ? '#FFFFFF' : night ? NIGHT.ink : V2.ink} />
    </Pressable>
  );
}

// ─── R7: punto o zona nel toast della segnalazione ──────────────────────────

const ExtentChoice = React.memo(function ExtentChoice({
  extentM,
  onChange,
}: {
  extentM: number | null;
  onChange: (v: number | null) => void;
}) {
  const pick = (v: number | null) => {
    if (v === extentM) return;
    Haptics.selectionAsync().catch(() => undefined);
    onChange(v);
  };
  const chip = (label: string, on: boolean, v: number | null, testID: string, wide?: boolean, sub?: string) => (
    <Pressable
      key={testID}
      onPress={() => pick(v)}
      style={({ pressed }) => [s.chip, wide ? s.chipWide : null, on && s.chipOn, pressed && !on && { opacity: 0.7 }]}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      accessibilityLabel={sub ? `${label} ${sub}` : label}
      testID={testID}
    >
      <Text style={[s.chipTx, on && s.chipTxOn]}>
        {label}
        {sub ? <Text style={[s.chipSub, on && s.chipSubOn]}> {sub}</Text> : null}
      </Text>
    </Pressable>
  );
  return (
    <Animated.View key={extentM == null ? 'p' : 'z'} entering={CHOICE_IN} style={s.choices} accessibilityRole="radiogroup">
      {extentM == null
        ? [
            chip('Punto', true, null, 'road-extent-point', true),
            chip('Zona', false, extentPref.get(), 'road-extent-zone', true, `${extentPref.get()} m`),
          ]
        : [
            chip('Punto', false, null, 'road-extent-point'),
            ...ROAD_MARKER_EXTENTS.map((v) => chip(`${v} m`, v === extentM, v, `road-extent-${v}`)),
          ]}
    </Animated.View>
  );
});
const CHOICE_IN = FadeIn.duration(200).easing(Easing.out(Easing.cubic)).reduceMotion(ReduceMotion.Never);

// ─── REG-723: la segnalazione toccata ───────────────────────────────────────

type PinSel = { m: RoadLocalMarker; x: number; y: number };
/** Scala di Road nel passaggio con la barra ridotta (REG-723). */
const SWITCH_SCALE_IN = 0.985;
const SWITCH_SCALE_OUT = 0.97;
/** Volo della camera sulla segnalazione toccata. */
const PIN_FLY_MS = 300;
const PIN_W = 350;
/** Il puntino sul punto (uno solo: il pin piccolo sotto è nascosto). */
const PIN_DOT = 18;
/** Spazio sopra il punto per scheda + fumetto (il contenuto sta in fondo). */
const PIN_BOX_H = 420;
const PIN_IN = ZoomIn.duration(220).easing(Easing.out(Easing.cubic)).reduceMotion(ReduceMotion.Never);
const PIN_OUT = FadeOut.duration(140).reduceMotion(ReduceMotion.Never);

/**
 * Sopra la mappa (non un Marker che cambia: crash AIRMap, REG-715): UN fumetto
 * che si allarga dal punto (220 ms, senza rimbalzo) con il nome in grassetto e
 * sotto, in grigio, segno · ora · via (una riga) e la nota se c'è. Il pin
 * piccolo sotto è nascosto, così sul punto resta un solo anello.
 */
const LivePinDetail = React.memo(function LivePinDetail({ sel, onPress }: { sel: PinSel; onPress: (clientId: string) => void }) {
  const { m } = sel;
  const sign = m.sentiment === 'good' ? 'Fatto bene' : m.sentiment === 'bad' ? 'Da migliorare' : null;
  const sub = [sign, formatHm(m.recordedAt), m.street].filter(Boolean).join(' · ');
  return (
    <View pointerEvents="box-none" style={[s.pinBox, { left: sel.x - PIN_W / 2, top: sel.y + PIN_DOT / 2 - PIN_BOX_H }]}>
      <Animated.View entering={PIN_IN} exiting={PIN_OUT} style={s.pinInner} pointerEvents="box-none" testID="road-pin-detail">
        <Pressable
          onPress={() => onPress(m.clientId)}
          style={({ pressed }) => [s.pinBubble, m.sentiment ? { borderColor: sentimentColor(m.sentiment) } : null, pressed && { transform: [{ scale: 0.97 }] }]}
          accessibilityRole="button"
          accessibilityLabel={`Modifica ${m.label}`}
          testID="road-pin-open"
        >
          <Image source={markerArt(m.kind)} style={s.pinImg} resizeMode="contain" />
          <View style={s.pinText}>
            <Text style={s.pinTitle} numberOfLines={1}>
              {m.label}
            </Text>
            <Text style={s.pinSub} numberOfLines={1}>
              {sub}
            </Text>
            {m.note ? (
              <Text style={s.pinNote} numberOfLines={2}>
                {m.note}
              </Text>
            ) : null}
          </View>
          <Ionicons name="chevron-forward" size={16} color={V2.ink2} style={s.pinChevron} />
          <View style={s.pinTailRow}>
            <View style={s.pinTail} />
          </View>
        </Pressable>
        <View style={s.pinDot} pointerEvents="none" />
      </Animated.View>
    </View>
  );
});

// ─── Controlli: velocità a sinistra, Ricentra e bussola a destra ────────────

/** Quanto sale il cerchio della velocità per lasciare libera la scritta «Mappe». */
const SPEED_LIFT = 52;

/** REG-753: il quadrante legge da sé sessione e km, così i controlli non si ridisegnano a ogni fix. */
function MotoDialSlot({ night, style }: { night: boolean; style: ViewStyle }) {
  const startedAt = useRoadSelector((st) => st.session?.startedAt ?? null);
  const lesson = useRoadSelector((st) => st.session?.lesson ?? null);
  const distance = useRoadSelector((st) => st.distanceMeters);
  if (!startedAt || !lesson) return null;
  return <RoadMotoDial startedAt={startedAt} driveEnd={lessonDriveEnd(lesson)} distanceMeters={distance} night={night} style={style} />;
}

const LiveControls = React.memo(function LiveControls({
  bottom,
  following,
  mapHeading,
  onRecenter,
  onNorth,
  night,
  hasHistory,
  historyShown,
  onHistory,
  historyNote,
  onExamRoutes,
  moto,
}: {
  /** R4c: «Prova un percorso d'esame» (solo nelle guide, non in Road Exam). */
  onExamRoutes?: () => void;
  /** REG-753: guida moto, il quadrante prende il posto della velocità. */
  moto?: boolean;
  night: boolean;
  /** Ricca 8: tasto «Storico», solo se l'allievo ha guide passate con traccia. */
  hasHistory: boolean;
  historyShown: boolean;
  onHistory: () => void;
  /** La riga «Ultime 5 guide di …» che compare accanto al tasto e sfuma. */
  historyNote: HistoryNote | null;
  bottom: number;
  following: boolean;
  mapHeading: number;
  onRecenter: () => void;
  onNorth: () => void;
}) {
  // REG-693: velocità dall'ascolto a 1 Hz, a 0 dopo 3 s senza fix (prima restava ferma sull'ultimo valore).
  const { speedKmh } = useLiveStatus();
  const showNorth = !following && Math.abs(headingDelta(0, mapHeading)) > 3;
  const muted = useRoadSoundMuted();
  return (
    <>
      {/* REG-723: sopra la scritta di Apple Mappe (in basso a sinistra), staccato dal bordo.
          REG-753: in moto il quadrante «Cruscotto» (tempo e km) al posto della velocità
          dell'auto al seguito. */}
      {moto ? (
        <MotoDialSlot night={night} style={{ ...s.dialSlot, bottom: bottom + SPEED_LIFT }} />
      ) : (
        <View style={[s.speed, night && ns.surface, V2_SHADOW.float, { bottom: bottom + SPEED_LIFT }]} accessibilityLabel={`${speedKmh} chilometri orari`}>
          <Text style={[s.speedNum, night && ns.ink]}>{speedKmh}</Text>
          <Text style={[s.speedUnit, night && ns.ink3]}>km/h</Text>
        </View>
      )}
      <View style={[s.ctl, { bottom }]} pointerEvents="box-none">
        {hasHistory ? (
          <Animated.View entering={ROAD_TEXT_IN}>
            <HistoryButton on={historyShown} night={night} onPress={onHistory} />
            {historyNote ? <HistoryCaption key={historyNote.id} note={historyNote} night={night} /> : null}
          </Animated.View>
        ) : null}
        {onExamRoutes ? <ExamRoutesButton night={night} onPress={onExamRoutes} /> : null}
        {/* REG-697: suoni degli avvisi accesi/spenti (la scelta resta). */}
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => undefined);
            roadSounds.setMuted(!muted);
          }}
          style={({ pressed }) => [s.round, night && ns.surface, V2_SHADOW.fab, pressed && { transform: [{ scale: 0.95 }] }]}
          accessibilityRole="switch"
          accessibilityState={{ checked: !muted }}
          accessibilityLabel="Suoni degli avvisi"
          testID="road-sound"
        >
          <Ionicons name={muted ? 'volume-mute-outline' : 'volume-high-outline'} size={22} color={night ? NIGHT.ink : V2.ink} />
        </Pressable>
        {showNorth ? (
          <Animated.View entering={ROAD_TEXT_IN} exiting={ROAD_EXIT}>
            <Pressable
              onPress={onNorth}
              style={({ pressed }) => [s.round, night && ns.surface, V2_SHADOW.fab, pressed && { transform: [{ scale: 0.95 }] }]}
              accessibilityRole="button"
              accessibilityLabel="Bussola: rimetti il nord in alto"
              testID="road-north"
            >
              {/* REG-723: bussola con la «N» (prima una freccia uguale a «Ricentra»). */}
              <RoadCompass heading={mapHeading} night={night} />
            </Pressable>
          </Animated.View>
        ) : null}
        {!following ? (
          <Animated.View entering={ROAD_TEXT_IN} exiting={ROAD_EXIT}>
            <Pressable
              onPress={onRecenter}
              style={({ pressed }) => [s.recenter, night && ns.surface, V2_SHADOW.fab, pressed && { transform: [{ scale: 0.97 }] }]}
              accessibilityRole="button"
              accessibilityLabel="Ricentra sull'auto"
              testID="road-recenter"
            >
              <MaterialIcons name="my-location" size={20} color={night ? NIGHT.ink : V2.ink} />
              <Text style={[s.recenterTx, night && ns.ink]}>Ricentra</Text>
            </Pressable>
          </Animated.View>
        ) : null}
      </View>
    </>
  );
});

const HISTORY_NOTE_MS = 3200;
type HistoryNote = { id: number; text: string; days: string[] };
/** «5 nov» (legenda dello Storico). */
const dayMonthShort = (iso: string) =>
  new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', timeZone: 'Europe/Rome' }).replace('.', '');
/**
 * La riga accanto al tasto e, sotto, la legenda: un pallino del colore della
 * traccia e il giorno, dalla più recente. Compare in 200 ms, resta 3,2 s e
 * sfuma in 300 ms. Solo testo con un alone del colore della mappa (niente pillole).
 */
const HistoryCaption = React.memo(function HistoryCaption({ note, night }: { note: HistoryNote; night: boolean }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withTiming(1, { duration: 200, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never }, () => {
      p.value = withDelay(HISTORY_NOTE_MS, withTiming(0, { duration: 300, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.Never }));
    });
  }, [p]);
  const anim = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateX: (1 - p.value) * 6 }] }));
  return (
    <Animated.View pointerEvents="none" style={[s.historyNote, anim]}>
      <Text style={[s.historyNoteTx, night && s.historyNoteTxNight]} numberOfLines={1} accessibilityLiveRegion="polite">
        {note.text}
      </Text>
      <View style={s.historyLegend}>
        {note.days.map((d, i) => (
          <View key={i} style={s.historyLegendItem}>
            <View style={[s.historyDot, { backgroundColor: historyColor(i, night) }, night && s.historyDotNight]} />
            <Text style={[s.historyLegendTx, night && s.historyNoteTxNight]}>{d}</Text>
          </View>
        ))}
      </View>
    </Animated.View>
  );
});

/**
 * Ricca 8 — «Storico»: acceso = pieno (nero di giorno, chiaro di notte) con
 * l'icona in negativo, spento = tondo clay come gli altri. Il fondo passa in
 * 200 ms senza rimbalzo.
 */
const HistoryButton = React.memo(function HistoryButton({ on, night, onPress }: { on: boolean; night: boolean; onPress: () => void }) {
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(on ? 1 : 0, { duration: 200, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
  }, [on, p]);
  const off = night ? NIGHT.surface : '#FFFFFF';
  const full = night ? NIGHT.ink : V2.ink;
  const fill = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(p.value, [0, 1], [off, full]) }));
  const ink = on ? (night ? NIGHT.surface : '#FFFFFF') : night ? NIGHT.ink : V2.ink;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [pressed && { transform: [{ scale: 0.95 }] }]}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel="Storico: mostra le ultime guide dell'allievo"
      testID="road-history"
    >
      <Animated.View style={[s.round, V2_SHADOW.fab, fill]}>
        <MaterialIcons name="history" size={23} color={ink} />
      </Animated.View>
    </Pressable>
  );
});

// ─── REG-693: «sto registrando?» sotto il nome ──────────────────────────────

/**
 * Tutto a posto: pallino rosso «in diretta» + orario e minuti. Qualcosa non va
 * (GPS debole o perso, offline, tracking riacceso): anello vuoto e la frase.
 * Stessa altezza in tutti gli stati (il pannello non cambia misura).
 */
const LiveStatusRow = React.memo(function LiveStatusRow({
  range,
  minutes,
  night,
  own,
}: {
  range: string;
  minutes: string;
  night: boolean;
  /** REG-801: riga propria del gruppo auto («Alla guida · 12 min»); gli avvisi del GPS vincono. */
  own?: string | null;
}) {
  const st = useLiveStatus();
  const line = liveStatusLine(st);
  // Corta: con Note, Pagellino e Riduci accanto, «10:34 – 11:04 · 12 min» si troncava.
  // REG-723: l'orario di fine per primo (prima si tagliava «fine 19…»).
  const text = line ?? own ?? `Fine ${range} · ${minutes} min`;
  return (
    <View style={s.liveRow} testID="road-live-status" accessibilityLiveRegion="polite">
      <View style={line ? [s.liveRing, night && ns.ring] : s.liveDot} />
      <Animated.Text
        key={line ?? own ?? 'ok'}
        entering={ROAD_TEXT_IN}
        style={[s.liveTx, night && ns.ink3, line ? (night ? ns.ink : s.liveWarn) : null]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.85}
        accessibilityLabel={line ?? own ?? `Fine alle ${range}, in corso da ${minutes} minuti`}
      >
        {text}
      </Animated.Text>
    </View>
  );
});

// ─── REG-801: testata del gruppo ────────────────────────────────────────────

/**
 * In alto, al posto delle card di navigazione (una guida di gruppo non ha giro):
 * «Guida di gruppo» · «3 allievi · Peugeot 208», i volti (assenti attenuati) e
 * il chevron. Un tocco apre «Il gruppo».
 */
const GroupTopCard = React.memo(function GroupTopCard({ top, night }: { top: number; night: boolean }) {
  const lesson = useRoadSelector((s) => s.session?.lesson ?? null);
  const participants = useRoadSelector((s) => s.participants);
  const faces = useMemo(
    () =>
      [...participants]
        .sort((a, b) => Number(a.attendance !== 'present') - Number(b.attendance !== 'present'))
        .map((p) => ({ studentId: p.studentId, name: p.name, dim: p.attendance !== 'present' })),
    [participants],
  );
  if (!lesson?.group) return null;
  const car = lesson.vehicle?.name ?? lesson.followVehicle?.name ?? null;
  const sub = [allieviLabel(participants.length || lesson.group.participantCount), car].filter(Boolean).join(' · ');
  return (
    <RoadToastFrame style={[s.stack, { top }]}>
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => undefined);
          router.push('/road/gruppo' as never);
        }}
        style={({ pressed }) => [s.groupCard, night && ns.surface, V2_SHADOW.float, pressed && { transform: [{ scale: 0.985 }] }]}
        accessibilityRole="button"
        accessibilityLabel={`${lessonStudentName(lesson)}, ${sub}. Apri il gruppo`}
        testID="road-group-top"
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[s.groupT1, night && ns.ink]} numberOfLines={1}>{lessonStudentName(lesson)}</Text>
          <Text style={[s.groupT2, night && ns.ink3]} numberOfLines={1}>{sub}</Text>
        </View>
        <GroupAvatarStack people={faces} />
        <Ionicons name="chevron-forward" size={16} color={night ? NIGHT.ink3 : V2.ink2} />
      </Pressable>
    </RoadToastFrame>
  );
});

// ─── Pannello in basso ──────────────────────────────────────────────────────

const LivePanel = React.memo(function LivePanel({
  lessonName,
  onLayoutH,
  ending,
  onSegnala,
  onTermina,
  onNotes,
  onPagellino,
  insetsBottom,
  night,
}: {
  night: boolean;
  lessonName: string;
  onLayoutH: (h: number) => void;
  ending: boolean;
  onSegnala: () => void;
  onTermina: () => void;
  onNotes: () => void;
  onPagellino: () => void;
  insetsBottom: number;
}) {
  const session = useRoadSelector((s) => s.session);
  const distance = useRoadSelector((s) => s.distanceMeters);
  const markersN = useRoadSelector((s) => s.markers.length);
  const evaluationEnabled = useRoadSelector((s) => s.evaluationEnabled);
  // REG-801: nel gruppo auto il pannello è di chi guida adesso.
  const participants = useRoadSelector((s) => s.participants);
  const turns = useRoadSelector((s) => s.turns);
  const nav = useNav();
  const now = useNow(15_000);
  const lesson = session?.lesson;
  if (!session || !lesson) return null;
  const group = session.mode === 'group' ? lesson.group ?? null : null;
  const groupCar = !!group && group.kind !== 'moto';
  const driverId = groupCar ? currentDriverId(turns) : null;
  const driver = driverId ? participants.find((p) => p.studentId === driverId) ?? null : null;
  const driverSec = driverId ? openTurnSeconds(turns, driverId, now) : null;
  const whoName = group ? (groupCar ? driver?.name ?? 'Nessuno alla guida' : lessonName) : lessonName;
  const whoId = group ? driver?.studentId ?? null : lesson.student?.id ?? null;
  const ownLine = groupCar ? (driver ? `Alla guida · ${formatMinutes(driverSec ?? 0)} min` : 'Tocca per scegliere chi guida') : null;
  const elapsedSec = Math.max(0, (now - new Date(session.startedAt).getTime()) / 1000);
  const left = nav.left;
  const driveEnd = lessonDriveEnd(lesson);
  const endsAtMs = driveEnd ? new Date(driveEnd).getTime() : null;
  const eta = estimateReturn({ now, leftMeters: left, doneMeters: distance, startedAt: new Date(session.startedAt).getTime() });
  const ret = returnView({ now, endsAt: endsAtMs, eta });
  // L'uploader la manda col prossimo lotto (vista «Dal vivo» del titolare).
  roadEta.set(eta != null ? Math.round(eta) : null);

  return (
    <View
      style={[s.panel, night && ns.surface, V2_SHADOW.float, { paddingBottom: Math.max(14, insetsBottom - 20) }]}
      onLayout={(e) => onLayoutH(e.nativeEvent.layout.height)}
    >
      <View style={s.who}>
        {/* Road novembre R5: volto e nome aprono la scheda allievo (la stessa
            della home, completa) sopra la mappa; la guida continua sotto. */}
        <Pressable
          onPress={() => {
            // REG-801: gruppo auto = «Chi guida adesso?»; gruppo moto = «Il gruppo».
            if (group) {
              Haptics.selectionAsync().catch(() => undefined);
              router.push((groupCar ? '/road/chi-guida' : '/road/gruppo') as never);
              return;
            }
            const id = lesson.student?.id;
            if (!id) return;
            router.push({ pathname: '/road/allievo' as never, params: { studentId: id, name: lessonName } });
          }}
          disabled={!group && !lesson.student?.id}
          style={({ pressed }) => [s.whoTap, pressed && { opacity: 0.6 }]}
          accessibilityRole="button"
          accessibilityLabel={group ? (groupCar ? `Chi guida adesso: ${whoName}` : 'Il gruppo') : `Scheda di ${lessonName}`}
          hitSlop={6}
          testID={group ? 'road-driver' : 'road-student'}
        >
          {group && !whoId ? (
            <View style={[s.whoEmpty, night && ns.surface2]} />
          ) : (
            <Face userId={whoId} name={whoName} size={44} />
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={s.nameRow}>
              <Text style={[s.name, night && ns.ink, { flexShrink: 1 }]} numberOfLines={1}>{whoName}</Text>
              {group || lesson.student?.id ? (
                <Ionicons name="chevron-forward" size={14} color={night ? NIGHT.ink3 : V2.ink2} style={s.nameChevron} />
              ) : null}
            </View>
            <LiveStatusRow range={driveEnd ? formatHm(driveEnd) : formatRange(lesson.startsAt, lesson.endsAt)} minutes={formatMinutes(elapsedSec)} night={night} own={ownLine} />
          </View>
        </Pressable>
        {/* Giro Road (Tiziano 28/10): le note si prendono anche durante la guida.
            REG-801: nel gruppo la nota è per allievo, dal suo menu in «Il gruppo». */}
        {group ? null : (
        <Pressable
          onPress={onNotes}
          style={({ pressed }) => [s.iconBtn, night && ns.surface2, pressed && { transform: [{ scale: 0.95 }] }]}
          accessibilityRole="button"
          accessibilityLabel="Note sulla guida"
          hitSlop={4}
          testID="road-note"
        >
          <Ionicons name="create-outline" size={20} color={night ? NIGHT.ink : V2.ink} />
        </Pressable>
        )}
        {evaluationEnabled ? (
          <Pressable
            onPress={onPagellino}
            style={({ pressed }) => [s.iconBtn, night && ns.surface2, pressed && { transform: [{ scale: 0.95 }] }]}
            accessibilityRole="button"
            accessibilityLabel="Pagellino"
            hitSlop={4}
            testID="road-pagellino"
          >
            <Ionicons name="star-outline" size={20} color={night ? NIGHT.ink : V2.ink} />
          </Pressable>
        ) : null}
        {/* Ricca 7: aspetto della mappa e dei fogli (Auto / Giorno / Notte). */}
        <Pressable
          onPress={() => router.push('/road/aspetto' as never)}
          style={({ pressed }) => [s.iconBtn, night && ns.surface2, pressed && { transform: [{ scale: 0.95 }] }]}
          accessibilityRole="button"
          accessibilityLabel="Aspetto: automatico, giorno o notte"
          hitSlop={4}
          testID="road-aspetto"
        >
          <Ionicons name="contrast-outline" size={20} color={night ? NIGHT.ink : V2.ink} />
        </Pressable>
        {/* REG-700: Road ridotta, la guida continua e si usa il resto dell'app. */}
        <Pressable
          onPress={minimizeRoad}
          style={({ pressed }) => [s.iconBtn, night && ns.surface2, pressed && { transform: [{ scale: 0.95 }] }]}
          accessibilityRole="button"
          accessibilityLabel="Riduci Road e usa l'app"
          hitSlop={4}
          testID="road-minimize"
        >
          <Ionicons name="chevron-down" size={20} color={night ? NIGHT.ink : V2.ink} />
        </Pressable>
      </View>

      <View style={s.stats}>
        <View style={s.stat}>
          <Text style={[s.statNum, night && ns.ink]}>
            {formatKm(distance)}
            <Text style={[s.statUnit, night && ns.ink3]}> km</Text>
          </Text>
          <Text style={[s.statLabel, night && ns.ink3]}>Distanza</Text>
        </View>
        <View style={s.stat}>
          <Text style={[s.statNum, night && ns.ink]}>{markersN}</Text>
          <Text style={[s.statLabel, night && ns.ink3]}>Segnalazioni</Text>
        </View>
        <View style={s.stat} testID="road-return">
          {/* REG-699: col giro l'orario di rientro rispetto alla fine; senza, i minuti alla fine. */}
          {ret?.kind === 'eta' ? (
            <>
              <Text style={[s.statNum, night && ns.ink]}>{formatHm(ret.eta)}</Text>
              <Text style={[s.statLabel, night && ns.ink3, ret.deltaMin > 1 && (night ? ns.ink : s.statLabelOn)]} numberOfLines={1}>
                Rientro · {deltaLabel(ret.deltaMin)}
              </Text>
            </>
          ) : ret?.kind === 'end' ? (
            <>
              <Text style={[s.statNum, night && ns.ink]}>
                {ret.minutesLeft >= 0 ? ret.minutesLeft : `+${-ret.minutesLeft}`}
                <Text style={[s.statUnit, night && ns.ink3]}> min</Text>
              </Text>
              <Text style={[s.statLabel, night && ns.ink3, ret.minutesLeft < 0 && (night ? ns.ink : s.statLabelOn)]} numberOfLines={1}>
                {ret.minutesLeft >= 0 ? 'Alla fine' : 'Oltre la fine'}
              </Text>
            </>
          ) : (
            <>
              <Text style={[s.statNum, night && ns.ink]}>
                {formatMinutes(elapsedSec)}
                <Text style={[s.statUnit, night && ns.ink3]}> min</Text>
              </Text>
              <Text style={[s.statLabel, night && ns.ink3]}>Di guida</Text>
            </>
          )}
        </View>
      </View>

      <View style={s.actions}>
        {/* v2: «Segnala» è la CTA principale della barra fissa e compie l'azione
            per cui la schermata esiste → lime col testo nero (DS §1.1.1).
            Alte 56 (non 48): si toccano guidando accanto all'allievo. */}
        <Button
          variant="brand"
          label="Segnala"
          leading={<Ionicons name="add" size={22} color={V2.onBrand} />}
          onPress={onSegnala}
          disabled={ending}
          style={[s.btn, { flex: 1 }]}
          night={night}
          testID="road-segnala"
        />
        {/* Piano 020 fase 7c (tavola approvata da Tiziano il 18/12/2026): «Termina» secondario grigio pieno su UNA
            riga, largo fisso; il lime resta solo su «Segnala». L'avviso e il resto non cambiano. */}
        <Button
          variant="secondary"
          label="Termina"
          onPress={onTermina}
          busy={ending}
          style={[s.btn, s.endPanelBtn, !night && s.endPanelDay]}
          night={night}
          testID="road-termina"
        />
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },

  navWrap: { position: 'absolute', left: 0, right: 0 },
  navCard: { position: 'relative', left: undefined, right: undefined, marginHorizontal: 12 },

  stack: { position: 'absolute', left: 12, right: 12 },
  inStack: { position: 'relative', left: undefined, right: undefined },
  card: { borderRadius: 28, backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingVertical: 14 },
  cardT1: { fontSize: 14, fontFamily: V2_FONT.regular, color: V2.ink2 },
  cardT2: { fontSize: 18, fontFamily: V2_FONT.semibold, color: V2.ink, letterSpacing: -0.3, marginTop: 1 },
  cardT3: { fontSize: 15, color: V2.ink2, marginTop: 2 },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  planNum: { width: 48, height: 48, borderRadius: 24, backgroundColor: V2.ink, alignItems: 'center', justifyContent: 'center' },
  planNumTx: { fontSize: 19, fontFamily: V2_FONT.semibold, color: '#FFFFFF', fontVariant: ['tabular-nums'] },

  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 24,
    backgroundColor: V2.ink,
    ...V2_SHADOW.float,
  },
  toastCol: { flexDirection: 'column', alignItems: 'stretch', gap: 10 },
  tryCard: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingLeft: 18, paddingRight: 12, borderRadius: 24, backgroundColor: '#FFFFFF' },
  tryHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // Il segno accanto al titolo = un tratto del tratteggio d'esame (grafite, 26/12/2026).
  tryMark: { width: 14, height: 4, borderRadius: 2, backgroundColor: EXAM_INK },
  tryTitle: { flexShrink: 1, fontSize: 17, fontFamily: V2_FONT.semibold, letterSpacing: -0.3, color: V2.ink },
  trySub: { fontSize: 13.5, color: V2.ink2, marginTop: 1, paddingLeft: 22 },
  tryOff: { height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  tryOffTx: { fontSize: 14, fontFamily: V2_FONT.semibold, color: V2.ink },
  roundOn: { backgroundColor: V2.ink },
  toastRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  choices: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, height: 50, borderRadius: 25, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  chipWide: { flex: 1 },
  chipOn: { backgroundColor: '#FFFFFF' },
  chipTx: { fontSize: 15.5, fontFamily: V2_FONT.semibold, color: '#FFFFFF', letterSpacing: -0.2 },
  chipTxOn: { color: V2.ink },
  chipSub: { fontSize: 14, fontFamily: V2_FONT.regular, color: 'rgba(255,255,255,0.7)' },
  chipSubOn: { color: V2.ink2 },
  toastIc: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  toastImg: { width: 32, height: 32 },
  toastSg: { position: 'absolute', right: -4, bottom: -4 },
  toastT1: { fontSize: 15, fontFamily: V2_FONT.semibold, color: '#FFFFFF', letterSpacing: -0.2 },
  toastT2: { fontSize: 13, fontFamily: V2_FONT.regular, color: 'rgba(255,255,255,0.65)', marginTop: 2 },
  undo: { height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  undoTx: { fontSize: 14, fontFamily: V2_FONT.semibold, color: '#FFFFFF' },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3 },
  placeTx: { fontSize: 14, fontFamily: V2_FONT.regular, color: 'rgba(255,255,255,0.5)' },
  placeOn: { color: '#FFFFFF', fontFamily: V2_FONT.semibold, textDecorationLine: 'underline' },
  placeSep: { fontSize: 14, color: 'rgba(255,255,255,0.35)' },
  freeBanner: { paddingVertical: 8, paddingLeft: 18 },
  // REG-836: card di fine orario (misure dell'anteprima approvata).
  endCard: { paddingTop: 14, paddingBottom: 16 },
  endT2: { fontVariant: ['tabular-nums'] },
  endActs: { flexDirection: 'row', gap: 10, marginTop: 14 },
  endBtn: { flex: 1, paddingHorizontal: 8 },

  pinBox: { position: 'absolute', width: PIN_W, height: PIN_BOX_H, justifyContent: 'flex-end', alignItems: 'center' },
  pinInner: { alignItems: 'center', transformOrigin: 'bottom' },
  pinBubble: {
    maxWidth: PIN_W - 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 8,
    paddingRight: 16,
    paddingVertical: 8,
    borderRadius: 22,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
    boxShadow: '0px 6px 14px rgba(0,0,0,0.22)',
  },
  pinImg: { width: 34, height: 34 },
  pinText: { flexShrink: 1 },
  pinTitle: { fontSize: 16, fontFamily: V2_FONT.semibold, color: '#222222', letterSpacing: -0.2 },
  pinSub: { fontSize: 13, fontFamily: V2_FONT.regular, color: V2.ink2, marginTop: 1 },
  pinNote: { fontSize: 13.5, fontFamily: V2_FONT.regular, color: V2.ink2, marginTop: 3, lineHeight: 18 },
  pinChevron: { marginLeft: -2, marginRight: -6 },
  pinTailRow: { position: 'absolute', left: 0, right: 0, bottom: -5, alignItems: 'center' },
  pinTail: { width: 10, height: 10, backgroundColor: '#FFFFFF', borderBottomRightRadius: 3, transform: [{ rotate: '45deg' }] },
  pinDot: {
    marginTop: 7,
    width: PIN_DOT,
    height: PIN_DOT,
    borderRadius: PIN_DOT / 2,
    backgroundColor: '#222222',
    borderWidth: 3.5,
    borderColor: '#FFFFFF',
    boxShadow: '0px 2px 3px rgba(0,0,0,0.25)',
  },

  dialSlot: { position: 'absolute', left: 14 },
  speed: {
    position: 'absolute',
    left: 18,
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  osmCredit: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  speedNum: { fontSize: 22, fontFamily: V2_FONT.semibold, color: V2.ink, letterSpacing: -0.6, lineHeight: 24, fontVariant: ['tabular-nums'] },
  speedUnit: { fontSize: 10.5, fontFamily: V2_FONT.regular, color: V2.ink2, marginTop: 1 },
  ctl: { position: 'absolute', right: 14, alignItems: 'flex-end', gap: 10 },
  round: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  historyNote: { position: 'absolute', right: 62, top: 0, bottom: 0, justifyContent: 'center', width: 340, alignItems: 'flex-end', gap: 4 },
  historyLegend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', columnGap: 10, rowGap: 2 },
  historyLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  historyDot: { width: 9, height: 9, borderRadius: 4.5, borderWidth: 1.5, borderColor: '#FFFFFF' },
  historyDotNight: { borderColor: 'rgba(10,10,10,0.8)' },
  historyLegendTx: {
    fontSize: 13,
    fontFamily: V2_FONT.regular,
    color: V2.ink2,
    letterSpacing: -0.1,
    textShadowColor: 'rgba(255,255,255,0.95)',
    textShadowRadius: 8,
  },
  historyNoteTx: {
    fontSize: 15,
    fontFamily: V2_FONT.semibold,
    color: V2.ink,
    letterSpacing: -0.2,
    textShadowColor: 'rgba(255,255,255,0.95)',
    textShadowRadius: 8,
  },
  historyNoteTxNight: { color: NIGHT.ink, textShadowColor: 'rgba(0,0,0,0.9)' },
  recenter: {
    height: 50,
    borderRadius: 25,
    paddingLeft: 14,
    paddingRight: 18,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recenterTx: { fontSize: 16, fontFamily: V2_FONT.semibold, color: V2.ink },

  panel: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 8,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
    paddingTop: 16,
    paddingHorizontal: 14,
  },
  who: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  whoEmpty: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#F7F7F7' },
  groupCard: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 24, backgroundColor: '#FFFFFF', paddingVertical: 12, paddingLeft: 18, paddingRight: 14 },
  groupT1: { fontSize: 17, fontFamily: V2_FONT.semibold, color: V2.ink, letterSpacing: -0.3 },
  groupT2: { fontSize: 14, fontFamily: V2_FONT.regular, color: V2.ink2, marginTop: 1 },
  name: { fontSize: 17, fontFamily: V2_FONT.semibold, color: V2.ink, letterSpacing: -0.3 },
  whoTap: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  nameRow: { flexDirection: 'row', alignItems: 'center' },
  nameChevron: { marginLeft: 3, marginTop: 1 },
  liveRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  // «In diretta»: come il pallino verde «Available» di Airbnb, lime col bordo verde scuro.
  liveDot: { width: 9, height: 9, borderRadius: 4.5, backgroundColor: V2.brand, borderWidth: 1.5, borderColor: V2.onBrand, marginRight: 6 },
  liveTx: { fontSize: 14, fontFamily: V2_FONT.regular, color: V2.ink2, flexShrink: 1 },
  liveRing: { width: 7, height: 7, borderRadius: 3.5, borderWidth: 1.5, borderColor: V2.ink, marginRight: 6 },
  liveWarn: { color: V2.ink },
  // Tondi grigi pieni senza ombra, come i tondi della testata del calendario Airbnb.
  iconBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: V2.fill },
  stats: { flexDirection: 'row', marginTop: 14, paddingHorizontal: 4 },
  stat: { flex: 1 },
  statNum: { fontSize: 23, fontFamily: V2_FONT.semibold, color: V2.ink, letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  statUnit: { fontSize: 14, fontFamily: V2_FONT.regular, color: V2.ink2, letterSpacing: 0 },
  statLabel: { fontSize: 13, fontFamily: V2_FONT.regular, color: V2.ink2, marginTop: 2 },
  statLabelOn: { color: V2.ink },
  actions: { flexDirection: 'row', gap: 8, marginTop: 14 },
  // CTA da guida: alte 56 (in auto, a braccio teso), raggio 12 come le CTA Airbnb.
  btn: { height: 56, borderRadius: 12, paddingHorizontal: 12 },
  endPanelBtn: { width: 124, flexGrow: 0, flexShrink: 0 },
  // Di giorno il secondario «CTA» del Button è bianco col filo: qui grigio pieno senza filo (tavola 7c).
  endPanelDay: { backgroundColor: V2.fill, borderWidth: 0 },
});

/** REG-697: le stesse superfici di notte (solo grigi e nero, testo chiaro non pieno). */
const ns = StyleSheet.create({
  root: { backgroundColor: '#000000' },
  surface: { backgroundColor: NIGHT.surface },
  surface2: { backgroundColor: NIGHT.surface2 },
  inkBg: { backgroundColor: NIGHT.ink },
  onInk: { color: NIGHT.onInk },
  ink: { color: NIGHT.ink },
  ink2: { color: NIGHT.ink2 },
  ink3: { color: NIGHT.ink3 },
  ring: { borderColor: NIGHT.ink },
});
