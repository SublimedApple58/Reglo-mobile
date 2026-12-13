import React, { useEffect, useMemo, useRef, useState } from 'react';
import { V2 } from '../../theme/v2';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { LoadingDots } from '../v2/LoadingDots';
import Animated, {
  SharedValue,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';
import { CLAY, CLAY_SHADOW } from '../../theme/clay';
import { FIELD_HEIGHT } from '../../theme/spacing';
import { SHEET_NIGHT, SHEET_NIGHT_SHADOW, useSheetNight } from '../../theme/night';
import { SEGMENT_TIMING } from '../../utils/motion';

const PAD = 4;
/** Cursore in attesa della risposta del BE (`deferred` + `busy`): attenuato. */
const PENDING_OPACITY = 0.55;

/** Tinta del cursore su una voce (es. presenza: verde tenue / rosa tenue). */
export type SegmentTone = { bg: string; ink: string; rim: string; glow: string };

export type SegmentOption<T> = {
  value: T;
  label: string;
  testID?: string;
  /** Etichetta per VoiceOver se diversa da quella a schermo. */
  accessibilityLabel?: string;
  /** Senza `tone` il cursore è il clay nero col testo bianco. */
  tone?: SegmentTone;
};

/**
 * Controllo segmentato clay (§0): binario incavato bianco (`sink`), cursore
 * in clay nero che scivola senza rimbalzo; testo bianco sulla voce scelta.
 * È IL selettore a più opzioni dell'app: anche Presente/Assente
 * (`PresenceSwitch`) poggia qui, con le sue tinte.
 *
 * Reattivo (Tiziano 28/10/2026, «lentissime»): il cursore parte AL TOCCO sul
 * thread UI e arriva in 200 ms (`SEGMENT_TIMING`). Le etichette non cambiano
 * colore di colpo: si incrociano in dissolvenza, guidate dalla posizione del
 * cursore (niente re-render React).
 *
 * Trascinabile (Tiziano 2/12/2026, REG-825), come il segmentato di iOS: il
 * cursore segue il dito e al rilascio si posa sulla voce più vicina. Gesto e
 * scatto girano sul thread UI (Gesture Handler + Reanimated); a ogni cambio di
 * voce un haptic leggero; `onChange` parte SOLO al rilascio, quindi durante il
 * trascinamento il genitore non si ridisegna. Il tocco resta. Il gesto si
 * attiva solo in orizzontale: lo scorrimento del foglio non viene rubato.
 */
export function ClaySegmented<T extends string | number>({
  options,
  value,
  onChange,
  style,
  testID,
  height = FIELD_HEIGHT,
  pad = PAD,
  itemWidth,
  fontSize = 15,
  busy = null,
  deferred = false,
  disabled = false,
}: {
  options: Array<SegmentOption<T>>;
  /** `null` = nessuna voce scelta (il cursore non c'è finché non si sceglie). */
  value: T | null;
  onChange: (v: T) => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  height?: number;
  pad?: number;
  /** Voci a larghezza fissa: il controllo abbraccia il contenuto invece di riempire la riga. */
  itemWidth?: number;
  fontSize?: number;
  /** Voce in attesa della risposta del BE: spinner al posto dell'etichetta. */
  busy?: T | null;
  /**
   * La scelta vale solo quando `value` cambia da fuori (niente optimistic
   * update): al rilascio il cursore resta sulla voce, attenuato, finché c'è
   * `busy`; se `value` non cambia torna dov'era.
   */
  deferred?: boolean;
  disabled?: boolean;
}) {
  // Ricca 7: di notte binario scuro, cursore chiaro col testo scuro.
  const night = useSheetNight();
  const [w, setW] = useState(0);
  const count = options.length;
  const idx = value == null ? -1 : options.findIndex((o) => o.value === value);
  const segW = itemWidth ?? (count ? (w - pad * 2) / count : 0);
  const toned = options.some((o) => !!o.tone);

  // Posizione del cursore in «voci» (0, 1, 2…): non dipende dalla larghezza.
  const pos = useSharedValue(Math.max(0, idx));
  /** 1 = cursore visibile, 0 = nessuna voce scelta. */
  const shown = useSharedValue(idx >= 0 ? 1 : 0);
  /** Voce confermata: lì si torna se il gesto viene annullato. */
  const committed = useSharedValue(idx);
  /** Ultima voce sotto il dito: un haptic a ogni cambio. */
  const hover = useSharedValue(idx);
  const dragging = useSharedValue(false);
  const pending = useSharedValue(0);
  const target = useRef(idx);
  // Il gesto si crea una volta sola: voci e callback si leggono da qui.
  const live = useRef({ options, onChange, deferred });
  live.current = { options, onChange, deferred };

  // Valore cambiato da fuori (o conferma della nostra scelta): si allinea solo
  // se il cursore non ci sta già andando.
  useEffect(() => {
    committed.value = idx;
    hover.value = idx;
    if (target.current === idx) return;
    target.current = idx;
    if (idx >= 0) pos.value = withTiming(idx, SEGMENT_TIMING);
    shown.value = withTiming(idx >= 0 ? 1 : 0, SEGMENT_TIMING);
  }, [idx, pos, shown, committed, hover]);

  // `deferred`: finita l'attesa senza che `value` sia cambiato, il cursore
  // torna sulla voce vera (o sparisce, se non ce n'era).
  const isBusy = busy != null;
  useEffect(() => {
    pending.value = withTiming(isBusy ? 1 : 0, SEGMENT_TIMING);
    if (isBusy || !deferred || target.current === idx) return;
    target.current = idx;
    if (idx >= 0) pos.value = withTiming(idx, SEGMENT_TIMING);
    shown.value = withTiming(idx >= 0 ? 1 : 0, SEGMENT_TIMING);
  }, [isBusy, deferred, idx, pos, shown, pending]);

  const tick = () => {
    Haptics.selectionAsync().catch(() => undefined);
  };

  /** Rilascio: l'unico momento in cui il genitore viene avvisato. */
  const commit = (i: number) => {
    const now = live.current;
    if (i < 0 || i >= now.options.length || i === target.current) return;
    target.current = i;
    if (!now.deferred) committed.value = i;
    now.onChange(now.options[i].value);
  };

  const gesture = useMemo(() => {
    const indexAt = (x: number) => {
      'worklet';
      if (segW <= 0) return 0;
      return Math.min(count - 1, Math.max(0, Math.floor((x - pad) / segW)));
    };
    const revert = () => {
      'worklet';
      hover.value = committed.value;
      if (committed.value >= 0) pos.value = withTiming(committed.value, SEGMENT_TIMING);
      shown.value = withTiming(committed.value >= 0 ? 1 : 0, SEGMENT_TIMING);
    };
    const reach = (i: number) => {
      'worklet';
      // Senza cursore (nessuna voce scelta) compare già sulla voce toccata.
      pos.value = shown.value < 0.5 ? i : withTiming(i, SEGMENT_TIMING);
      shown.value = withTiming(1, SEGMENT_TIMING);
      if (i !== hover.value) {
        hover.value = i;
        runOnJS(tick)();
      }
    };

    // Tocco: il cursore parte al contatto, la scelta vale al rilascio.
    const tap = Gesture.Tap()
      .enabled(!disabled)
      .maxDuration(60000)
      .onBegin((e) => {
        reach(indexAt(e.x));
      })
      .onEnd((e, ok) => {
        if (ok) runOnJS(commit)(indexAt(e.x));
      })
      .onFinalize((_e, ok) => {
        if (!ok && !dragging.value) revert();
      });

    // Trascinamento: solo in orizzontale, così lo scorrimento resta al foglio.
    const pan = Gesture.Pan()
      .enabled(!disabled)
      .activeOffsetX([-8, 8])
      .failOffsetY([-12, 12])
      .onStart(() => {
        dragging.value = true;
        shown.value = withTiming(1, SEGMENT_TIMING);
      })
      .onUpdate((e) => {
        if (segW <= 0) return;
        const p = Math.min(count - 1, Math.max(0, (e.x - pad) / segW - 0.5));
        pos.value = p;
        const i = Math.round(p);
        if (i !== hover.value) {
          hover.value = i;
          runOnJS(tick)();
        }
      })
      .onEnd(() => {
        const i = Math.round(pos.value);
        pos.value = withTiming(i, SEGMENT_TIMING);
        runOnJS(commit)(i);
      })
      .onFinalize((_e, ok) => {
        dragging.value = false;
        if (!ok) revert();
      });

    return Gesture.Race(pan, tap);
    // `commit` e `tick` leggono solo ref: il gesto non si ricrea a ogni render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [segW, count, pad, disabled]);

  const slide = useAnimatedStyle(() => ({
    transform: [{ translateX: pos.value * segW }],
    opacity: shown.value * (1 - (1 - PENDING_OPACITY) * pending.value),
  }));

  const inner = (height - pad * 2) / 2;
  const fit = itemWidth != null;

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={[
          s.track,
          { height, borderRadius: height / 2, padding: pad },
          fit && s.trackFit,
          night ? [n.track, SHEET_NIGHT_SHADOW.sink] : CLAY_SHADOW.sink,
          style,
        ]}
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        accessibilityRole="tablist"
        testID={testID}
      >
        {segW > 0 ? (
          <Animated.View style={[s.thumb, { top: pad, bottom: pad, left: pad, width: segW }, slide]} pointerEvents="none">
            {toned ? (
              options.map((o, i) => <ThumbTone key={String(o.value)} tone={o.tone} index={i} pos={pos} radius={inner} night={night} />)
            ) : (
              <View style={[StyleSheet.absoluteFill, { borderRadius: inner }, night ? n.thumb : [s.thumbInk, CLAY_SHADOW.ink]]} />
            )}
          </Animated.View>
        ) : null}
        {options.map((o, i) => (
          <View
            key={String(o.value)}
            style={[s.item, fit ? { width: segW } : s.itemFlex]}
            accessible
            accessibilityRole="tab"
            accessibilityState={{ selected: i === idx, disabled, busy: busy === o.value }}
            accessibilityLabel={o.accessibilityLabel ?? o.label}
            accessibilityActions={[{ name: 'activate' }]}
            onAccessibilityAction={() => {
              if (disabled) return;
              tick();
              commit(i);
            }}
            testID={o.testID}
          >
            {busy === o.value ? (
              <LoadingDots color={o.tone?.ink ?? (night ? '#111111' : '#FFFFFF')} />
            ) : (
              <SegmentLabel label={o.label} index={i} pos={pos} shown={shown} night={night} fontSize={fontSize} onColor={o.tone?.ink} />
            )}
          </View>
        ))}
      </View>
    </GestureDetector>
  );
}

/** Uno strato di cursore per tinta: si vede solo quando il cursore è sulla sua voce. */
function ThumbTone({
  tone,
  index,
  pos,
  radius,
  night,
}: {
  tone?: SegmentTone;
  index: number;
  pos: SharedValue<number>;
  radius: number;
  night: boolean;
}) {
  const style = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.abs(pos.value - index)) }));
  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        { borderRadius: radius },
        tone
          ? {
              backgroundColor: tone.bg,
              boxShadow: [
                { offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: 1, color: tone.rim },
                { offsetX: 0, offsetY: 3, blurRadius: 8, spreadDistance: -4, color: tone.glow },
              ],
            }
          : night
            ? n.thumb
            : [s.thumbInk, CLAY_SHADOW.ink],
        style,
      ]}
    />
  );
}

/** Etichetta grigia + etichetta «scelta» sovrapposte, in dissolvenza incrociata. */
function SegmentLabel({
  label,
  index,
  pos,
  shown,
  night,
  fontSize,
  onColor,
}: {
  label: string;
  index: number;
  pos: SharedValue<number>;
  shown: SharedValue<number>;
  night: boolean;
  fontSize: number;
  onColor?: string;
}) {
  // 1 quando il cursore è sulla voce, 0 da tre quarti di voce in là: la
  // dissolvenza dura ~150 ms dei 200 dello scivolamento.
  const onStyle = useAnimatedStyle(() => ({ opacity: shown.value * Math.max(0, 1 - Math.abs(pos.value - index) / 0.75) }));
  const offStyle = useAnimatedStyle(() => ({
    opacity: 1 - shown.value * Math.max(0, 1 - Math.abs(pos.value - index) / 0.75),
  }));
  return (
    <View>
      <Animated.Text style={[s.tx, { fontSize }, night && n.tx, offStyle]} numberOfLines={1}>
        {label}
      </Animated.Text>
      <Animated.Text
        style={[s.tx, { fontSize }, s.txOn, night && n.txOn, onColor ? { color: onColor } : null, s.overlay, onStyle]}
        numberOfLines={1}
        importantForAccessibility="no"
      >
        {label}
      </Animated.Text>
    </View>
  );
}

const s = StyleSheet.create({
  track: { backgroundColor: CLAY.surface, flexDirection: 'row' },
  trackFit: { alignSelf: 'flex-start' },
  thumb: { position: 'absolute' },
  thumbInk: { backgroundColor: V2.ink },
  item: { alignItems: 'center', justifyContent: 'center' },
  itemFlex: { flex: 1 },
  tx: { fontWeight: '500', color: CLAY.ink3, letterSpacing: -0.2, textAlign: 'center' },
  txOn: { color: '#FFFFFF', fontWeight: '600' },
  overlay: { position: 'absolute', left: -4, right: -4, top: 0 },
});

const n = StyleSheet.create({
  track: { backgroundColor: SHEET_NIGHT.surface },
  thumb: { backgroundColor: SHEET_NIGHT.ink },
  tx: { color: SHEET_NIGHT.ink3 },
  txOn: { color: '#222222' },
});
