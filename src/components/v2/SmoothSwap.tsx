import React, { useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, { Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

const N = ReduceMotion.Never;
/** Stessa curva di `GrowIn` (Tiziano 16/12/2026): morbida, senza rimbalzo. */
const CURVE = Easing.bezier(0.25, 0.1, 0.25, 1);

/**
 * Un blocco che cambia contenuto senza scatti (piano 022 H, 19/12/2026): quando `swapKey` cambia (la Home passa
 * dal momento «Nessuna guida» alla card della prossima guida, la riga singola diventa la fila di tessere…) il
 * contenuto vecchio si spegne in 120 ms, poi il nuovo si accende in 200 ms mentre il contenitore va alla nuova
 * altezza in 250 ms: chi sta sotto scivola insieme, mai di colpo. Con la stessa chiave i dati si aggiornano e
 * basta; se la misura cambia lo stesso, il contenitore la segue con la stessa corsa.
 *
 * Tutto sul thread UI: si animano solo l'altezza di questo contenitore (senza ombra) e l'opacità del contenuto;
 * il contenuto non si rimonta mai (stesso albero, props nuove). Durante la corsa il contenitore ritaglia; fermo,
 * torna libero e le ombre delle card non restano tagliate. Al primo disegno è subito al suo posto (niente corsa).
 */
export function SmoothSwap({
  swapKey,
  children,
  style,
}: {
  swapKey: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const [shown, setShown] = useState<{ key: string; node: React.ReactNode }>({ key: swapKey, node: children });
  const [running, setRunning] = useState(false);
  // Dopo la prima misura il contenuto si stacca dal contenitore (assoluto, in alto): si misura alla sua altezza
  // vera, mai a quella fissata dalla corsa. Nel flusso, Yoga lo misurava «al massimo» l'altezza del contenitore e
  // una lista orizzontale (FlatList, che si restringe) restava all'altezza della riga di prima: misura uguale,
  // niente `onLayout`, card mappa tagliate (bug «Prossime guide» 1 → 2, 22/12/2026).
  const [free, setFree] = useState(false);
  const h = useSharedValue(-1);
  const o = useSharedValue(1);
  const measured = useRef(-1);
  const waiting = useRef(false);

  // Stessa chiave: i dati nuovi passano subito (niente dissolvenza per un orario aggiornato).
  const node = swapKey === shown.key && !waiting.current ? children : shown.node;

  // Il contenuto nuovo più recente: arriva al momento dello scambio anche se nel frattempo è cambiato.
  const incoming = useRef(children);
  incoming.current = children;
  const fadingTo = useRef<string | null>(null);
  const commit = (key: string) => {
    fadingTo.current = null;
    setShown({ key, node: incoming.current });
  };

  useEffect(() => {
    if (swapKey === shown.key || fadingTo.current === swapKey) return;
    // Piano 023 M (Tiziano 19/12/2026, «ombre che si sistemano dopo»): il PRIMO contenuto (la Home che finisce di
    // caricare) non è uno scambio. Prima partiva la corsa col ritaglio e l'ombra della card restava tagliata
    // fino a 260 ms dopo la dissolvenza. Ora si mostra subito: l'entrata la fa la `Cascade`, in sola opacità.
    if (measured.current <= 0) {
      setShown({ key: swapKey, node: incoming.current });
      return;
    }
    fadingTo.current = swapKey;
    waiting.current = true;
    setRunning(true);
    if (measured.current > 0) h.value = measured.current;
    o.value = withTiming(0, { duration: 120, easing: CURVE, reduceMotion: N }, (done) => {
      if (done) runOnJS(commit)(swapKey);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `commit` legge solo ref
  }, [swapKey, shown.key, h, o]);

  // Dopo lo scambio: se la misura non cambia, `onLayout` non arriva; il contenuto si riaccende lo stesso.
  useEffect(() => {
    if (!waiting.current) return;
    const raf = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!waiting.current) return;
        waiting.current = false;
        o.value = withTiming(1, { duration: 200, easing: CURVE, reduceMotion: N });
        setTimeout(() => setRunning(false), 260);
      }),
    );
    return () => cancelAnimationFrame(raf);
  }, [shown, o]);

  const onLayout = (e: LayoutChangeEvent) => {
    const next = e.nativeEvent.layout.height;
    if (next <= 0) return;
    const prev = measured.current;
    measured.current = next;
    if (prev < 0) {
      // Il contenitore prende la misura nello stesso istante, poi il contenuto si stacca: nessuno spostamento.
      h.value = next;
      setFree(true);
      return;
    }
    if (Math.abs(next - prev) < 0.5 && !waiting.current) return;
    if (!running) setRunning(true);
    h.value = withTiming(next, { duration: 250, easing: CURVE, reduceMotion: N }, (done) => {
      if (done) runOnJS(setRunning)(false);
    });
    if (waiting.current) {
      waiting.current = false;
      o.value = withTiming(1, { duration: 200, easing: CURVE, reduceMotion: N });
    }
  };

  // Prima della prima misura nessuna altezza: il contenitore segue il contenuto.
  const box = useAnimatedStyle(() => (h.value < 0 ? {} : { height: h.value + 2 * SHADOW_ROOM }));
  const fade = useAnimatedStyle(() => ({ opacity: o.value }));

  return (
    <View style={style}>
      {/* Il ritaglio della corsa ha 32 pt d'aria tutt'intorno (margine negativo + padding: misura nel flusso
          identica): l'ombra delle card non si taglia mai, nemmeno in corsa (piano 023 M). */}
      <Animated.View style={[s.room, box, running && s.clip]}>
        {/* Alla sua misura vera (staccato dopo la prima misura): il contenitore lo scopre o lo copre in corsa. */}
        <Animated.View style={[free && s.top, fade]} onLayout={onLayout}>
          {node}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** Aria per l'ombra delle card v2 (`V2_SHADOW.card`: 6 sotto, sfocatura 24). */
export const SHADOW_ROOM = 32;

const s = StyleSheet.create({
  clip: { overflow: 'hidden' },
  room: { margin: -SHADOW_ROOM, padding: SHADOW_ROOM },
  top: { position: 'absolute', top: SHADOW_ROOM, left: SHADOW_ROOM, right: SHADOW_ROOM },
});
