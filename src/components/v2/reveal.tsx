import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { StyleProp, ViewStyle } from 'react-native';
import Animated, { runOnJS, SharedValue, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { V2_CASCADE, V2_MOTION } from '../../theme/v2';

/**
 * Dati che arrivano (§V2.3, fase 4 «zero spinner»): lo skeleton e il contenuto
 * si incrociano in 200 ms, SOLO in opacità sul thread UI (niente `entering`,
 * niente layout transitions: vanno bene anche su contenitori con ombre).
 *
 * - `pending` = non c'è ancora niente da mostrare (né cache né rete).
 * - Se i dati ci sono già al primo disegno (cache), niente animazione.
 * - `skeleton` resta montato finché la dissolvenza non è finita, così il
 *   contenuto entra SOPRA lo skeleton che sfuma: mai un vuoto, mai di botto.
 * - `progress` (0 → 1) per chi compone l'opacità da sé (righe di una lista).
 * «Riduci movimento» non spegne niente (`V2_MOTION.fade` ha `ReduceMotion.Never`).
 */
export function useReveal(pending: boolean): {
  content: ReturnType<typeof useAnimatedStyle>;
  bones: ReturnType<typeof useAnimatedStyle>;
  skeleton: boolean;
  progress: SharedValue<number>;
} {
  const progress = useSharedValue(pending ? 0 : 1);
  const [skeleton, setSkeleton] = useState(pending);
  const was = useRef(pending);
  useEffect(() => {
    if (was.current === pending) return;
    was.current = pending;
    if (pending) {
      progress.value = 0;
      setSkeleton(true);
      return;
    }
    progress.value = withTiming(1, V2_MOTION.fade, (done) => {
      if (done) runOnJS(setSkeleton)(false);
    });
  }, [pending, progress]);
  const content = useAnimatedStyle(() => ({ opacity: progress.value }));
  const bones = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));
  // Sempre lo stesso oggetto finché non cambia niente: chi lo passa a un figlio in memo non lo ridisegna.
  return useMemo(() => ({ content, bones, skeleton, progress }), [content, bones, skeleton, progress]);
}

/**
 * Qualcosa che compare dopo (una card che arriva coi dati, una striscia di
 * volti): entra in dissolvenza di 200 ms al montaggio, in opacità. Al posto di
 * `entering={FadeIn}`, che è una layout animation.
 */
export function FadeInView({
  children,
  style,
  pointerEvents,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  pointerEvents?: 'box-none' | 'none' | 'auto' | 'box-only';
}) {
  const o = useSharedValue(0);
  useEffect(() => {
    o.value = withTiming(1, V2_MOTION.fade);
  }, [o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View style={[style, a]} pointerEvents={pointerEvents}>
      {children}
    </Animated.View>
  );
}

type CascadeCtx = { fast: boolean; ready: boolean; startedAt: number | null };
const CascadeContext = createContext<CascadeCtx>({ fast: false, ready: true, startedAt: null });
/** Oltre questo tempo dall'arrivo del contenuto un blocco che si monta (riga di una lista che entra scorrendo) compare subito. */
const CASCADE_WINDOW_MS = 700;

/**
 * Entrata a cascata — IL caricamento delle schermate v2 (come Airbnb, video di
 * Tiziano 12/12/2026, design-system §V2.3). L'impalcatura (titolo, barra,
 * segmentato, tab bar) è già lì e non si anima; il contenuto entra dall'alto
 * in basso: ogni `CascadeItem` parte a scala 0,95 e trasparente e arriva a 1 e
 * opaco in 280 ms, morbido e senza rimbalzo, 50 ms dopo il precedente.
 * `fast` (dati già in cache): 200 ms, scala 0,98, 30 ms fra uno e l'altro.
 * Parte quando il contenuto c'è (`pending` falso) E la schermata è a fuoco per
 * la prima volta (le tab native si montano all'avvio: l'entrata si vede
 * quando ci arrivi). Una volta sola: tornando sulla tab niente si rianima.
 * Solo opacità e scala sul thread UI: niente layout transitions (va bene anche
 * su card con ombra), nessun rimontaggio. Dopo `maxSteps` blocchi il ritardo
 * non cresce più; un blocco montato oltre 700 ms dopo l'avvio (riga che entra
 * scorrendo) compare subito.
 */
export function Cascade({ fast = false, pending = false, children }: { fast?: boolean; pending?: boolean; children: React.ReactNode }) {
  const focused = useIsFocused();
  // Il tempo si decide al primo disegno: dopo non cambia (niente secondo giro).
  const first = useRef(fast);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  useEffect(() => {
    if (startedAt === null && !pending && focused) setStartedAt(Date.now());
  }, [pending, focused, startedAt]);
  const value = useMemo(() => ({ fast: first.current, ready: startedAt !== null, startedAt }), [startedAt]);
  return <CascadeContext.Provider value={value}>{children}</CascadeContext.Provider>;
}

export function CascadeItem({
  index,
  children,
  style,
  onLayout,
}: {
  index: number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onLayout?: React.ComponentProps<typeof Animated.View>['onLayout'];
}) {
  const { fast, ready, startedAt } = useContext(CascadeContext);
  // Montato a cascata già finita (riga che entra scorrendo): subito visibile.
  const [late] = useState(() => startedAt !== null && Date.now() - startedAt > CASCADE_WINDOW_MS);
  const p = useSharedValue(late ? 1 : 0);
  const done = useRef(late);
  const from = fast ? V2_CASCADE.scaleFast : V2_CASCADE.scale;
  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    const step = Math.min(index, V2_CASCADE.maxSteps);
    p.value = withDelay(step * (fast ? V2_CASCADE.staggerFast : V2_CASCADE.stagger), withTiming(1, fast ? V2_MOTION.enterFast : V2_MOTION.enter));
    // L'indice conta solo alla partenza.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  const a = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ scale: from + (1 - from) * p.value }] }));
  return (
    <Animated.View style={[style, a]} onLayout={onLayout}>
      {children}
    </Animated.View>
  );
}
