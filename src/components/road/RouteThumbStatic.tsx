import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';
import MapView from 'react-native-maps';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { cachedThumbUri, saveThumbSnapshot, thumbKey } from '../../road/thumbCache';
import { RoadTrack } from './RoadMapParts';
import { RouteThumb, trackRegion } from './RoadTabParts';

/**
 * REG-826 — miniatura del percorso per le RIGHE di una lista (storico guide).
 *
 * È lo stesso disegno statico del «Percorso Road» nel foglio Guida: lo
 * snapshot della mappa col tracciato salvato su disco (`road/thumbCache`, stessa
 * chiave, quindi lo stesso file). La riga mostra SOLO un'immagine: nessuna
 * MapView per riga (§15). Se lo snapshot non c'è ancora lo disegna la
 * «fabbrica» qui sotto, una mappa sola e fuori vista per tutta la lista, una
 * miniatura alla volta; quando è pronta la riga la fa entrare in dissolvenza.
 *
 * Android: lo snapshot su disco non c'è (come in `RouteThumb`), la riga usa la
 * mappa «lite» di Google, che è già un'immagine statica.
 */

/** Misura dello snapshot: la stessa del foglio Guida, così il file è condiviso. */
const SNAP = 52;

type Region = NonNullable<ReturnType<typeof trackRegion>>;
type Job = { key: string; region: Region; thumb: Array<[number, number]> };

// ─── Coda: una miniatura alla volta ────────────────────────────────────────
const queue: Job[] = [];
const waiting = new Map<string, Set<(uri: string) => void>>();
const subs = new Set<() => void>();
/** Fabbriche montate: lavora solo l'ultima (il foglio in primo piano). */
const factories: number[] = [];
let nextFactory = 1;
let version = 0;
const emit = () => {
  version += 1;
  subs.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
const getVersion = () => version;

function request(job: Job, onReady: (uri: string) => void) {
  let set = waiting.get(job.key);
  if (!set) {
    set = new Set();
    waiting.set(job.key, set);
    queue.push(job);
    emit();
  }
  set.add(onReady);
  return () => {
    set?.delete(onReady);
  };
}

function finish(key: string, uri: string | null) {
  const i = queue.findIndex((j) => j.key === key);
  if (i >= 0) queue.splice(i, 1);
  const set = waiting.get(key);
  waiting.delete(key);
  if (uri) set?.forEach((f) => f(uri));
  emit();
}

/**
 * La mappa unica che disegna gli snapshot mancanti. Va montata UNA volta nello
 * schermo che contiene le righe (scheda allievo, «Tutte le guide»); è grande
 * quanto una miniatura, invisibile e non riceve tocchi.
 */
export function RouteThumbFactory() {
  useSyncExternalStore(subscribe, getVersion);
  const [id] = useState(() => nextFactory++);
  useEffect(() => {
    factories.push(id);
    emit();
    return () => {
      const i = factories.indexOf(id);
      if (i >= 0) factories.splice(i, 1);
      emit();
    };
  }, [id]);
  const job = Platform.OS === 'ios' && factories[factories.length - 1] === id ? queue[0] : undefined;
  return job ? <FactoryShot key={job.key} job={job} /> : null;
}

function FactoryShot({ job }: { job: Job }) {
  const mapRef = useRef<MapView>(null);
  const taken = useRef(false);
  const coords = useMemo(() => job.thumb.map(([lat, lng]) => ({ latitude: lat, longitude: lng })), [job.thumb]);
  // Se la mappa non parte (rete assente) la coda non deve fermarsi.
  useEffect(() => {
    const t = setTimeout(() => finish(job.key, null), 6000);
    return () => clearTimeout(t);
  }, [job.key]);
  const shoot = () => {
    if (taken.current) return;
    taken.current = true;
    // Come in `RouteThumb`: su iOS si parte da `onMapReady`, lo snapshot scarica le sue tessere.
    setTimeout(() => {
      mapRef.current
        ?.takeSnapshot({ width: SNAP, height: SNAP, format: 'png', result: 'file' })
        .then((file) => saveThumbSnapshot(job.key, file))
        .then((uri) => finish(job.key, uri))
        .catch(() => finish(job.key, null));
    }, 300);
  };
  return (
    <View style={s.factory} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <MapView
        ref={mapRef}
        onMapReady={shoot}
        style={StyleSheet.absoluteFill}
        region={job.region}
        mapType="mutedStandard"
        showsPointsOfInterest={false}
        showsBuildings={false}
        showsCompass={false}
        showsScale={false}
        scrollEnabled={false}
        zoomEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        userInterfaceStyle="light"
      >
        <RoadTrack coordinates={coords} width={2.5} />
      </MapView>
    </View>
  );
}

/**
 * La miniatura nella riga. Chi la usa ha già controllato con `trackRegion` che
 * il percorso c'è; senza percorso non disegna niente.
 */
export const RouteThumbStatic = React.memo(function RouteThumbStatic({
  thumb,
  size = 44,
}: {
  thumb: Array<[number, number]>;
  size?: number;
}) {
  const job = useMemo<Job | null>(() => {
    const region = trackRegion(thumb);
    return region ? { key: thumbKey(region, thumb, SNAP), region, thumb } : null;
  }, [thumb]);
  const [uri, setUri] = useState<string | null>(() => (job && Platform.OS === 'ios' ? cachedThumbUri(job.key) : null));
  useEffect(() => {
    if (!job || Platform.OS !== 'ios') return undefined;
    const ready = cachedThumbUri(job.key);
    if (ready) {
      setUri(ready);
      return undefined;
    }
    setUri(null);
    return request(job, setUri);
  }, [job]);

  // Dissolvenza veloce quando l'immagine è pronta (mai di botto).
  const shown = useSharedValue(0);
  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));

  if (!job) return null;
  if (Platform.OS !== 'ios') {
    return (
      <View style={[s.box, { width: size, height: size, borderRadius: size / 4 }]} pointerEvents="none">
        <RouteThumb thumb={thumb} size={size} carColor={null} />
      </View>
    );
  }
  return (
    <View style={[s.box, { width: size, height: size, borderRadius: size / 4 }]} pointerEvents="none" testID="route-thumb-static">
      {uri ? (
        <Animated.View style={[StyleSheet.absoluteFill, fade]}>
          <Image
            source={{ uri }}
            style={StyleSheet.absoluteFill}
            onLoad={() => {
              shown.value = withTiming(1, { duration: 180 });
            }}
          />
        </Animated.View>
      ) : null}
    </View>
  );
});

const s = StyleSheet.create({
  box: {
    overflow: 'hidden',
    backgroundColor: '#F2F2F0',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(17,17,17,0.10)',
  },
  factory: { position: 'absolute', left: 0, top: 0, width: SNAP, height: SNAP, opacity: 0 },
});
