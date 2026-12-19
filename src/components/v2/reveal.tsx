import React, { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, runOnJS, SharedValue, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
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

type CascadeCtx = {
  fast: boolean;
  ready: boolean;
  startedAt: number | null;
  /** Lo skeleton è ancora sullo schermo (fino a fine dissolvenza). */
  skeleton: boolean;
  /** Opacità degli ossi: respiro lento finché si aspetta, poi 1 → 0 in 200 ms. Una sola per la schermata. */
  bones: ReturnType<typeof useAnimatedStyle> | null;
  /** Giro corrente: quando cambia, anche i blocchi GIÀ montati rifanno ossi + entrata (senza rimontarsi). */
  round: string | number | undefined;
  /** Solo opacità, niente scala (contenitori con l'ombra, piano 023 M). */
  fadeOnly: boolean;
};
const CascadeContext = createContext<CascadeCtx>({ fast: false, ready: true, startedAt: null, skeleton: false, bones: null, round: undefined, fadeOnly: false });
/** Oltre questo tempo dall'arrivo del contenuto un blocco che si monta (riga di una lista che entra scorrendo) compare subito. */
const CASCADE_WINDOW_MS = 700;
/**
 * A un nuovo giro rifanno ossi ed entrata solo i primi blocchi (quelli sullo schermo): una lista montata può
 * averne decine, e decine di ossi + animazioni insieme nello stesso aggiornamento fermano i fotogrammi.
 */
const ROUND_RESTART_MAX = 14;

/**
 * Entrata a cascata — IL caricamento delle schermate v2 (come Airbnb, video di
 * Tiziano 12/12/2026, design-system §V2.3) — e regista dello SKELETON
 * (principio di Tiziano 16/12/2026, piano 013): ogni `CascadeItem` può portare
 * i suoi ossi (`bones`), che stanno al posto del blocco (o SOPRA di lui, alle
 * stesse quote, se il contenuto c'è già dalla cache) dal primo fotogramma
 * finché la schermata non è pronta; poi UNA dissolvenza di 200 ms per tutti
 * mentre il contenuto entra. Niente si sposta.
 *
 * Pronta = contenuto c'è (`pending` falso) E la schermata è a fuoco per la
 * prima volta (le tab native si montano all'avvio: l'entrata si vede quando ci
 * arrivi). L'impalcatura (titolo, barra, pill, tab bar) è già lì e non si
 * anima; il contenuto entra dall'alto in basso: ogni `CascadeItem` parte a
 * scala 0,95 e trasparente e arriva a 1 e opaco in 280 ms, 50 ms dopo il
 * precedente. `fast` (dati già in cache): 200 ms, scala 0,98, 30 ms.
 * Una volta sola: tornando sulla tab niente si rianima. Solo opacità e scala
 * sul thread UI, nessun rimontaggio. Dopo `maxSteps` blocchi il ritardo non
 * cresce più; un blocco montato oltre 700 ms dopo l'avvio compare subito.
 */
export function Cascade({
  fast = false,
  pending = false,
  round,
  fadeOnly = false,
  still = false,
  children,
}: {
  fast?: boolean;
  /**
   * Piano 024 (Tiziano 19/12/2026, «niente skeleton se i dati sono in cache»): se al PRIMO disegno il contenuto
   * c'è già (`pending` falso), niente ossi né entrata: è al suo posto dal primo fotogramma, dentro la transizione
   * che apre la pagina (zoom o push). Se invece manca, tutto come sempre (ossi, poi dissolvenza e cascata).
   */
  still?: boolean;
  /**
   * Piano 023 M (Tiziano 19/12/2026): i blocchi entrano SOLO in opacità, senza scala. Per le pagine con card
   * ombreggiate (le Home): l'ombra è quella definitiva dal primo fotogramma e sfuma insieme alla card, come Airbnb.
   */
  fadeOnly?: boolean;
  pending?: boolean;
  /**
   * Giro del caricamento: quando cambia (es. la durata in «Posti liberi», che ricarica la lista sul posto) lo
   * skeleton torna su e la cascata riparte per i blocchi montati da lì in poi. Quelli già entrati restano.
   */
  round?: string | number;
  children: React.ReactNode;
}) {
  const focused = useIsFocused();
  // Il tempo si decide al primo disegno: dopo non cambia (niente secondo giro).
  const first = useRef(fast);
  // `still` con i dati già pronti: partita «da sempre» (0), così ogni blocco si sente arrivato tardi e compare
  // subito, senza ossi.
  const [startedAt, setStartedAt] = useState<number | null>(() => (still && !pending ? 0 : null));
  useEffect(() => {
    if (startedAt === null && !pending && focused) setStartedAt(Date.now());
  }, [pending, focused, startedAt]);
  // Ossi: respiro 1 ↔ 0,55 (700 ms) finché si aspetta; alla partenza 1 → 0 in 200 ms e poi via dal disegno.
  const pulse = useSharedValue(1);
  const out = useSharedValue(1);
  const [skeleton, setSkeleton] = useState(startedAt === null);
  useEffect(() => {
    const t = { duration: 700, reduceMotion: ReduceMotion.Never };
    pulse.value = withRepeat(withSequence(withTiming(0.55, t), withTiming(1, t)), -1, false, undefined, ReduceMotion.Never);
  }, [pulse]);
  useEffect(() => {
    if (startedAt === null) return;
    out.value = withTiming(0, V2_MOTION.fade, (done) => {
      if (!done) return;
      cancelAnimation(pulse);
      runOnJS(setSkeleton)(false);
    });
  }, [startedAt, out, pulse]);
  /*
   * Nuovo giro (un filtro che ricarica la lista sul posto): l'ingresso deve essere IDENTICO al primo caricamento
   * (principio di Tiziano 18/12/2026). Lo stato si azzera DURANTE il disegno, non in un effetto dopo: altrimenti i
   * blocchi con gli ossi montati in questo stesso disegno vedevano ancora il vecchio `startedAt`, si credevano
   * «arrivati tardi» e comparivano senza skeleton né cascata (era così in «Posti liberi» al cambio di durata).
   */
  const [seenRound, setSeenRound] = useState(round);
  const roundChanged = seenRound !== round;
  if (roundChanged) {
    setSeenRound(round);
    setSkeleton(true);
    setStartedAt(null);
  }
  const resetBones = useRef(false);
  if (roundChanged) resetBones.current = true;
  // Ossi di nuovo pieni e col respiro PRIMA che il fotogramma si disegni.
  useLayoutEffect(() => {
    if (!resetBones.current) return;
    resetBones.current = false;
    const t = { duration: 700, reduceMotion: ReduceMotion.Never };
    cancelAnimation(out);
    out.value = 1;
    pulse.value = 1;
    pulse.value = withRepeat(withSequence(withTiming(0.55, t), withTiming(1, t)), -1, false, undefined, ReduceMotion.Never);
  });
  const bones = useAnimatedStyle(() => ({ opacity: out.value * pulse.value }));
  const value = useMemo(
    () => ({ fast: first.current, ready: startedAt !== null, startedAt, skeleton, bones: skeleton ? bones : null, round, fadeOnly }),
    [startedAt, skeleton, bones, round, fadeOnly],
  );
  return <CascadeContext.Provider value={value}>{children}</CascadeContext.Provider>;
}

/** Lo stato della `Cascade` attorno (per chi deve sapere se lo skeleton è ancora su). */
export function useCascade() {
  return useContext(CascadeContext);
}

/** «Pop» di Airbnb (vedi `CascadeItem.pop`): scala e rotazione di partenza misurate sul video. */
const POP_FROM = 0.72;
const POP_ROT = -4;

export function CascadeItem({
  index,
  children,
  style,
  onLayout,
  bones,
  pop = false,
}: {
  index: number;
  /**
   * Entrata della card protagonista come Airbnb («Continua la ricerca», video a 60 fps misurato il 19/12/2026,
   * piano 023 M): parte a 0,72 e ruotata di −4°, sale con una molla sottosmorzata (ζ ≈ 0,52, ωn ≈ 9 rad/s:
   * passa 1 a ~280 ms, picco 1,04 e +0,5° a ~410 ms, ferma a ~750 ms) mentre l'opacità va a 1 in 250 ms ease-out.
   * Trasforma questo contenitore (senza ombra): l'ombra della card dentro scala e ruota con lei, non si taglia.
   */
  pop?: boolean;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onLayout?: React.ComponentProps<typeof Animated.View>['onLayout'];
  /**
   * La forma del blocco (ossi da `Skeleton.tsx`, stesse misure del contenuto vero). Senza contenuto sta
   * nel flusso al suo posto; col contenuto (cache) gli sta sopra. Sparisce a fine dissolvenza.
   * `null` = blocco con gli ossi che adesso non ne mostra (riga nascosta da un filtro): stessa struttura,
   * così passando da ossi a niente il contenuto non si rimonta.
   */
  bones?: React.ReactNode;
}) {
  const { fast, ready, startedAt, skeleton, bones: bonesStyle, round, fadeOnly } = useContext(CascadeContext);
  // Montato a cascata già finita (riga che entra scorrendo): subito visibile.
  const lateRef = useRef<boolean | null>(null);
  if (lateRef.current === null) lateRef.current = startedAt !== null && Date.now() - startedAt > CASCADE_WINDOW_MS;
  const p = useSharedValue(lateRef.current ? 1 : 0);
  // Molla del «pop» (solo con `pop`): 0 → 1 con rimbalzo, guida scala e rotazione.
  const q = useSharedValue(lateRef.current ? 1 : 0);
  const done = useRef(lateRef.current);
  /*
   * Nuovo giro della `Cascade` (un filtro sulla lista già montata, Tiziano 18/12/2026): il blocco rifà ossi ed
   * entrata come al primo caricamento SENZA rimontarsi. Si azzera nel disegno; l'opacità torna a 0 prima che il
   * fotogramma si veda (`useLayoutEffect`), poi riparte quando la cascata è di nuovo pronta.
   */
  const seenRound = useRef(round);
  const restart = useRef(false);
  if (seenRound.current !== round) {
    seenRound.current = round;
    if (index < ROUND_RESTART_MAX) {
      lateRef.current = false;
      done.current = false;
      restart.current = true;
    } else {
      // Fuori dallo schermo: nessuna animazione, nessun osso (resta visibile com'è).
      lateRef.current = true;
    }
  }
  useLayoutEffect(() => {
    if (!restart.current) return;
    restart.current = false;
    cancelAnimation(p);
    cancelAnimation(q);
    p.value = 0;
    q.value = 0;
  });
  const late = lateRef.current;
  const from = fadeOnly ? 1 : fast ? V2_CASCADE.scaleFast : V2_CASCADE.scale;
  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    const step = Math.min(index, V2_CASCADE.maxSteps);
    const wait = step * (fast ? V2_CASCADE.staggerFast : V2_CASCADE.stagger);
    if (pop) {
      p.value = withDelay(wait, withTiming(1, { duration: 250, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never }));
      // k = ωn² ≈ 80, c = 2ζωn ≈ 9,3 (massa 1): stessa curva del video di Airbnb.
      q.value = withDelay(
        wait,
        withSpring(1, { mass: 1, stiffness: 80, damping: 9.3, reduceMotion: ReduceMotion.Never }),
      );
      return;
    }
    p.value = withDelay(wait, withTiming(1, fast ? V2_MOTION.enterFast : V2_MOTION.enter));
    // L'indice conta solo alla partenza.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  // `fadeOnly`: niente transform sul contenitore (l'ombra delle card dentro non si tocca mai).
  const a = useAnimatedStyle(() => {
    if (pop) {
      const k = q.value;
      return {
        opacity: p.value,
        transform: [{ scale: POP_FROM + (1 - POP_FROM) * k }, { rotate: `${POP_ROT * (1 - k)}deg` }],
      };
    }
    return from === 1 ? { opacity: p.value } : { opacity: p.value, transform: [{ scale: from + (1 - from) * p.value }] };
  });
  const showBones = bones != null && skeleton && bonesStyle != null && !late;
  if (bones === undefined) {
    return (
      <Animated.View style={[style, a]} onLayout={onLayout}>
        {children}
      </Animated.View>
    );
  }
  // Un blocco con gli ossi tiene SEMPRE la stessa struttura (contenuto in una vista sua, ossi accanto finché
  // servono): se a fine dissolvenza cambiasse, il contenuto si rimonterebbe da capo (miniature che
  // lampeggiano, un fotogramma lungo; misurato 16/12 sul dettaglio allievo).
  const has = children != null && children !== false;
  return (
    <Animated.View style={style} onLayout={onLayout}>
      {has ? <Animated.View style={a}>{children}</Animated.View> : null}
      {showBones ? (
        <Animated.View pointerEvents="none" style={[has ? StyleSheet.absoluteFill : null, bonesStyle]}>
          {bones}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}
