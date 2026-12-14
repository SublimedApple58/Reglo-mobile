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

/**
 * Proposte per il caricamento dell'app (piano 007 fase 8, giro 2 del 14/12/2026 notte), DA SCEGLIERE: nessuna è
 * montata nell'app. Logo Reglo 2D piatto, nero, lo STESSO file della splash di prima (`assets/splash/reglo-splash-2d.png`,
 * 600 px mostrati a `SIZE` = 300, centrato su bianco, come `imageWidth: 300` di expo-splash-screen): splash e
 * caricamento coincidono al pixel. Sopra entra in dissolvenza un solo segno nel colore brand (`V2.brand`), sempre con
 * aria bianca fra lui e il nero:
 *  - `scia`: un tratto brand col bordo bianco corre sulla linea centrale della rotonda esagonale;
 *  - `filo`: una barretta brand sotto il logo, su un binario grigio chiarissimo, che va e viene;
 *  - `onda`: anelli brand che nascono appena fuori dalle punte del logo e si allargano svanendo.
 */
export type LoaderVariant = 'scia' | 'filo' | 'onda';

/** Lato del quadrato del logo: la misura della splash (`imageWidth`). */
export const SIZE = 300;
export const LOGO_2D = require('../../../assets/splash/reglo-splash-2d.png');
const NM = ReduceMotion.Never;
const FADE_DELAY = 160;
const FADE_MS = 420;
const EASE_OUT = Easing.out(Easing.cubic);

// Misure del logo (sul file 600 px, in frazioni del quadrato): centro della rotonda, apotema della sua linea
// centrale e raggio delle punte più lontane.
const C = { x: 300.6 / 600, y: 300.1 / 600 };
const APOTHEM = 111 / 600;
const TIP_R = 278 / 600;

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
        <Image source={LOGO_2D} style={s.fill} resizeMode="contain" />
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

// ── Scia: un tratto brand col bordo bianco che percorre la linea centrale della rotonda ──
const TRAIL_W = 7;
/** Bordo bianco di 4 pt per lato: l'aria fra il brand e il nero della strada. */
const CASING_W = TRAIL_W + 8;
const LAP_MS = 1600;
/** Quanto si arrotondano gli angoli della linea centrale (frazione del lato). */
const CORNER = 0.22;

type Pt = { x: number; y: number };

/** Esagono a punta in alto con gli angoli arrotondati (curve quadratiche) e la sua lunghezza. */
function ringPath() {
  const cx = C.x * SIZE;
  const cy = C.y * SIZE;
  const R = (APOTHEM * SIZE) / Math.cos(Math.PI / 6);
  const v: Pt[] = Array.from({ length: 6 }, (_, k) => {
    const a = ((90 + 60 * k) * Math.PI) / 180;
    return { x: cx + R * Math.cos(a), y: cy - R * Math.sin(a) };
  });
  const lerp = (p: Pt, q: Pt, t: number): Pt => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
  const f = (p: Pt) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
  let d = '';
  let length = 0;
  let last: Pt | null = null;
  for (let k = 0; k <= 6; k += 1) {
    const cur = v[k % 6];
    const a = lerp(cur, v[(k + 5) % 6], CORNER);
    const b = lerp(cur, v[(k + 1) % 6], CORNER);
    if (!last) {
      d += `M${f(b)}`;
      last = b;
      continue;
    }
    length += Math.hypot(a.x - last.x, a.y - last.y);
    let p0 = a;
    for (let i = 1; i <= 12; i += 1) {
      const t = i / 12;
      const p = {
        x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * cur.x + t * t * b.x,
        y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * cur.y + t * t * b.y,
      };
      length += Math.hypot(p.x - p0.x, p.y - p0.y);
      p0 = p;
    }
    d += `L${f(a)}Q${f(cur)} ${f(b)}`;
    last = b;
  }
  return { d: `${d}Z`, length };
}

function Scia() {
  const { d, length } = useMemo(ringPath, []);
  const seg = length * 0.22;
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

// ── Filo: binario grigio chiarissimo, una barretta brand che va da sinistra a destra e torna ──
const WIRE_W = 76;
const WIRE_H = 4;
const WIRE_SEG = 26;

function Filo() {
  const t = useSharedValue(0);
  useEffect(() => {
    const ease = Easing.inOut(Easing.cubic);
    t.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 700, easing: ease, reduceMotion: NM }),
        withTiming(0, { duration: 700, easing: ease, reduceMotion: NM }),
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

// ── Onda: anelli brand che nascono appena fuori dalle punte del logo e si allargano svanendo ──
const R0 = TIP_R * SIZE + 9;
const R1 = R0 + 40;
const WAVE_MS = 1500;
const OUT = Math.ceil((R1 + 6) * 2);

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
    strokeOpacity: p.value < 0.12 ? p.value / 0.12 : 1 - (p.value - 0.12) / 0.88,
    strokeWidth: 6 - 4.5 * p.value,
  }));
  return <AnimatedCircle cx={OUT / 2} cy={OUT / 2} fill="none" stroke={V2.brand} animatedProps={props} />;
}

function Onda() {
  return (
    <Svg width={OUT} height={OUT} style={{ position: 'absolute', left: C.x * SIZE - OUT / 2, top: C.y * SIZE - OUT / 2 }}>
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
  wireSlot: { position: 'absolute', top: '50%', marginTop: SIZE / 2 + 18, alignSelf: 'center' },
  wire: { width: WIRE_W, height: WIRE_H, borderRadius: WIRE_H / 2, backgroundColor: '#EFEFEF', overflow: 'hidden' },
  wireBar: { width: WIRE_SEG, height: WIRE_H, borderRadius: WIRE_H / 2, backgroundColor: V2.brand },
});
