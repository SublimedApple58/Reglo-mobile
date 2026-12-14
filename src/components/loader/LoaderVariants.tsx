import React, { useEffect, useMemo } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { V2 } from '../../theme/v2';
import { LOOP_X, LOOP_Y, ZEBRA } from '../../screens/loaderPath';

/**
 * Proposte per il caricamento dell'app (piano 007, 14/12/2026 notte), DA SCEGLIERE: nessuna è montata nell'app
 * (si vedono solo nella rotta di prova). Il logo 3D della splash resta fermo, stesso file e stessa misura
 * (`SIZE`, centrato): sopra entra in dissolvenza un solo segno lime, che non tocca mai il nero.
 *  - `scia`: una scia lime con il bordo bianco corre sulla rotonda del logo (il bianco la stacca dall'asfalto);
 *  - `filo`: un filo lime sotto il logo, su un binario grigio chiarissimo, che va e viene;
 *  - `onda`: un'onda lime che parte appena fuori dalle punte del logo e si allarga svanendo.
 */
export type LoaderVariant = 'scia' | 'filo' | 'onda';

export const SIZE = 280;
const LOGO = require('../../../assets/splash/reglo-splash.png');
const NM = ReduceMotion.Never;
const FADE_DELAY = 180;
const FADE_MS = 520;
const EASE_OUT = Easing.out(Easing.cubic);

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function LoaderVariantView({ variant, playKey = 0 }: { variant: LoaderVariant; playKey?: number }) {
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.value = 0;
    shown.value = withDelay(FADE_DELAY, withTiming(1, { duration: FADE_MS, easing: EASE_OUT, reduceMotion: NM }));
  }, [playKey, shown]);
  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
  return (
    <View style={s.root}>
      <View style={s.box}>
        <Image source={LOGO} style={s.fill} resizeMode="contain" />
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, fade]}>
          {variant === 'scia' ? <Scia key={playKey} /> : variant === 'onda' ? <Onda key={playKey} /> : null}
        </Animated.View>
      </View>
      {variant === 'filo' ? (
        <Animated.View pointerEvents="none" style={[s.wireSlot, fade]}>
          <Filo key={playKey} />
        </Animated.View>
      ) : null}
    </View>
  );
}

// ── Scia: un tratto lime con il bordo bianco che percorre la linea centrale della rotonda ──
const ROAD = ZEBRA.road * SIZE;
const TRAIL_W = Math.round(ROAD * 0.3 * 10) / 10;
const CASING_W = TRAIL_W + 5;
const LAP_MS = 1900;

function Scia() {
  const { d, length } = useMemo(() => {
    let len = 0;
    let path = '';
    for (let i = 0; i < LOOP_X.length; i += 1) {
      const x = LOOP_X[i] * SIZE;
      const y = LOOP_Y[i] * SIZE;
      path += `${i ? 'L' : 'M'}${x.toFixed(2)},${y.toFixed(2)}`;
      if (i) len += Math.hypot(x - LOOP_X[i - 1] * SIZE, y - LOOP_Y[i - 1] * SIZE);
    }
    return { d: `${path}Z`, length: len };
  }, []);
  const seg = length * 0.2;
  const run = useSharedValue(0);
  useEffect(() => {
    run.value = withRepeat(withTiming(1, { duration: LAP_MS, easing: Easing.linear, reduceMotion: NM }), -1, false);
  }, [run]);
  const dash = useAnimatedProps(() => ({ strokeDashoffset: -run.value * length }));
  return (
    <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
      <AnimatedPath
        d={d}
        stroke="#FFFFFF"
        strokeWidth={CASING_W}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        strokeDasharray={[seg, length - seg]}
        animatedProps={dash}
      />
      <AnimatedPath
        d={d}
        stroke={V2.brand}
        strokeWidth={TRAIL_W}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        strokeDasharray={[seg, length - seg]}
        animatedProps={dash}
      />
    </Svg>
  );
}

// ── Filo: binario grigio chiarissimo, un tratto lime che va da sinistra a destra e torna ──
const WIRE_W = 76;
const WIRE_H = 4;
const WIRE_SEG = 26;

function Filo() {
  const t = useSharedValue(0);
  useEffect(() => {
    const ease = Easing.inOut(Easing.cubic);
    t.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 760, easing: ease, reduceMotion: NM }),
        withTiming(0, { duration: 760, easing: ease, reduceMotion: NM }),
      ),
      -1,
      false,
    );
  }, [t]);
  const bar = useAnimatedStyle(() => ({ transform: [{ translateX: t.value * (WIRE_W - WIRE_SEG) }] }));
  return (
    <View style={s.wire}>
      <Animated.View style={[s.wireBar, bar]} />
    </View>
  );
}

// ── Onda: due anelli lime che nascono appena fuori dalle punte del logo e si allargano svanendo ──
const R0 = 0.475 * SIZE;
const R1 = 0.6 * SIZE;
const WAVE_MS = 1700;
const OUT = SIZE * 1.3;

function Wave({ delay }: { delay: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(
      delay,
      withRepeat(withTiming(1, { duration: WAVE_MS, easing: Easing.out(Easing.quad), reduceMotion: NM }), -1, false),
    );
  }, [p, delay]);
  const props = useAnimatedProps(() => ({
    r: R0 + (R1 - R0) * p.value,
    strokeOpacity: p.value < 0.15 ? p.value / 0.15 : 1 - (p.value - 0.15) / 0.85,
    strokeWidth: 7 - 5 * p.value,
  }));
  return <AnimatedCircle cx={OUT / 2} cy={OUT / 2} fill="none" stroke={V2.brand} animatedProps={props} />;
}

function Onda() {
  return (
    <Svg width={OUT} height={OUT} style={{ position: 'absolute', left: (SIZE - OUT) / 2, top: (SIZE - OUT) / 2 }}>
      <Wave delay={0} />
      <Wave delay={WAVE_MS / 2} />
    </Svg>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  box: { width: SIZE, height: SIZE },
  fill: { position: 'absolute', top: 0, left: 0, width: SIZE, height: SIZE },
  // Il filo sta sotto il quadrato del logo senza spostarlo: il logo resta al pixel della splash.
  wireSlot: { position: 'absolute', top: '50%', marginTop: SIZE / 2 + 22, alignSelf: 'center' },
  wire: { width: WIRE_W, height: WIRE_H, borderRadius: WIRE_H / 2, backgroundColor: '#EFEFEF', overflow: 'hidden' },
  wireBar: { width: WIRE_SEG, height: WIRE_H, borderRadius: WIRE_H / 2, backgroundColor: V2.brand },
});
