import React, { useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, { Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

/** 250 ms, curva morbida senza rimbalzo (Tiziano 16/12/2026). */
const GROW = { duration: 250, easing: Easing.bezier(0.25, 0.1, 0.25, 1), reduceMotion: ReduceMotion.Never } as const;

/**
 * Card o banner CONDIZIONALE in cima a una schermata (principio di Tiziano 16/12/2026, design-system §4.3):
 * niente skeleton. La schermata si disegna senza; se poi i dati dicono che serve, il contenitore cresce da 0
 * alla misura della card in 250 ms (curva morbida, niente rimbalzo), il contenuto sotto scende con lui e la
 * card entra in dissolvenza. Sparendo fa il contrario. Se c'è già al primo disegno (cache) è subito al suo posto.
 *
 * Si anima solo l'altezza di questo contenitore, che non ha ombra, sul thread UI: la card (anche con l'ombra)
 * non cambia mai misura e niente si ridisegna in React a ogni fotogramma. Durante la corsa il contenitore
 * ritaglia (`overflow: hidden`); ferma, torna libera (l'ombra della card non resta tagliata).
 * Chi sta sotto e misura la propria altezza con `onLayout` (la griglia dell'Agenda) deve aspettare che la misura
 * si fermi prima di ridisegnarsi.
 */
export function GrowIn({ show, children, style }: { show: boolean; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  // 'mount' = c'era già al primo disegno: nel flusso, a misura libera. Dopo la prima corsa resta sempre nella
  // forma «a corsa» (contenitore ad altezza misurata, contenuto sopra): cambiare forma rimonterebbe la card.
  const [phase, setPhase] = useState<'mount' | 'grow' | 'still' | 'shrink' | 'gone'>(show ? 'mount' : 'gone');
  const was = useRef(show);
  const h = useSharedValue(0);
  const o = useSharedValue(show ? 1 : 0);
  const measured = useRef(0);
  const started = useRef(false);
  // L'ultimo contenuto mostrato: resta durante la chiusura anche se chi chiama smette di passarlo.
  const last = useRef(children);
  if (show) last.current = children;

  useEffect(() => {
    if (was.current === show) return;
    was.current = show;
    if (show) {
      started.current = false;
      h.value = 0;
      o.value = 0;
      setPhase('grow'); // la corsa parte quando il contenuto si è misurato (onLayout)
    } else {
      h.value = measured.current;
      setPhase('shrink');
      o.value = withTiming(0, GROW);
      h.value = withTiming(0, GROW, (done) => {
        if (done) runOnJS(setPhase)('gone');
      });
    }
  }, [show, h, o]);

  const onMeasure = (e: LayoutChangeEvent) => {
    const next = e.nativeEvent.layout.height;
    if (next <= 0) return;
    measured.current = next;
    if (phase === 'still') {
      h.value = next; // il contenuto ha cambiato misura a corsa finita: il contenitore lo segue
      return;
    }
    if (phase !== 'grow' || started.current) return;
    started.current = true;
    h.value = withTiming(next, GROW, (done) => {
      if (done) runOnJS(setPhase)('still');
    });
    o.value = withTiming(1, GROW);
  };

  const box = useAnimatedStyle(() => ({ height: h.value + 2 * ROOM }));
  const fade = useAnimatedStyle(() => ({ opacity: o.value }));

  if (phase === 'gone') return null;
  if (phase === 'mount') {
    return (
      <View style={style} onLayout={onMeasure}>
        {last.current}
      </View>
    );
  }
  return (
    <View style={style}>
      {/* Piano 023 M (Tiziano 19/12/2026, «ombre che si sistemano dopo»): il ritaglio della corsa ha 32 pt d'aria
          tutt'intorno (margine negativo + padding, misura nel flusso identica), così l'ombra della card c'è
          intera dal primo fotogramma e non ricompare a corsa finita. */}
      <Animated.View style={[s.room, phase !== 'still' && s.clip, box]}>
        {/* Il contenuto sta in alto alla sua misura vera: il contenitore lo scopre crescendo. */}
        <Animated.View style={[s.top, fade]} onLayout={onMeasure}>
          {last.current}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** Aria per l'ombra delle card v2 (`V2_SHADOW.card`: 6 sotto, sfocatura 24). */
const ROOM = 32;

const s = StyleSheet.create({
  clip: { overflow: 'hidden' },
  room: { margin: -ROOM },
  top: { position: 'absolute', top: ROOM, left: ROOM, right: ROOM },
});
