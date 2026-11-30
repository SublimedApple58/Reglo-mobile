import React, { memo, useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ReduceMotion,
  SharedValue,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { CLAY } from "../../theme/clay";
import { TicketShell } from "./PassTicket";

const N = ReduceMotion.Never;
/** Il volo: 280 ms, decelera, niente rimbalzo (anteprima `proposta-A6`). */
const FLIGHT = {
  duration: 280,
  easing: Easing.out(Easing.cubic),
  reduceMotion: N,
};
const FADE_OUT = { duration: 120, reduceMotion: N };
const FADE_IN = { duration: 160, reduceMotion: N };
const DAY_IN = FadeIn.duration(160).reduceMotion(N);
const DAY_OUT = FadeOut.duration(120).reduceMotion(N);

export const STAGE_H = 176;
const MINI_W = 78;
const MINI_H = 50;
/** I punti della scia lungo l'arco. */
const TRAIL = [0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84];

/** Dove sta fermo il biglietto: 0 = in mano a te, 1 = dai compagni. */
export type StageRest = {
  p: number;
  /** Da dove arriva: decide da che parte sta la scia. */
  from: "me" | "mates";
  trail: boolean;
  visible: boolean;
};

const arcX = (u: number, w: number) => {
  "worklet";
  return 62 + (w - 81 - 62) * u;
};
const arcY = (u: number) => {
  "worklet";
  return 96 - Math.sin(Math.PI * u) * 58;
};

const TrailDot = memo(function TrailDot({
  u,
  w,
  p,
  dir,
  trail,
  o,
}: {
  u: number;
  w: number;
  p: SharedValue<number>;
  dir: SharedValue<number>;
  trail: SharedValue<number>;
  o: SharedValue<number>;
}) {
  const st = useAnimatedStyle(() => {
    const d = Math.abs(u - p.value);
    const behind = dir.value > 0 ? u < p.value - 0.14 : u > p.value + 0.14;
    return {
      opacity: behind
        ? Math.max(0.05, 0.26 - d * 0.3) * trail.value * o.value
        : 0,
      transform: [{ scale: Math.max(0.2, (3.2 - d * 2.2) / 3.2) }],
    };
  });
  return (
    <Animated.View
      style={[s.trail, { left: arcX(u, w) - 3.2, top: arcY(u) + 4 - 3.2 }, st]}
    />
  );
});

/**
 * La testata di «Passaguida»: tu (cerchio nero con le iniziali), i compagni
 * (cerchi grigi senza nome, come nelle guide di gruppo) e un biglietto che
 * passa dagli uni agli altri lungo un arco. È l'unica «spiegazione» della
 * sezione: niente righe di testo.
 *
 * - Cambiando vista il biglietto vola: «Cedi» da te ai compagni, «Prendi» dai
 *   compagni a te (280 ms). Poi si dissolve e ricompare dove dice lo stato.
 * - Dentro la stessa vista scivola da una posizione all'altra (scelta una
 *   guida si stacca da te, ceduta resta a mezz'aria).
 * Solo transform e opacity.
 */
export const PassStage = memo(function PassStage({
  view,
  rest,
  day,
  initials,
}: {
  view: "prendi" | "cedi";
  rest: StageRest;
  /** Il giorno scritto sul biglietto. */
  day: number | null;
  initials: string;
}) {
  const [w, setW] = useState(353);
  const p = useSharedValue(rest.p);
  const o = useSharedValue(rest.visible ? 1 : 0);
  const dir = useSharedValue(rest.from === "me" ? 1 : -1);
  const trail = useSharedValue(rest.trail ? 1 : 0);
  const restRef = useRef(rest);
  restRef.current = rest;
  const flying = useRef(false);
  const lastView = useRef(view);

  const applyRest = useCallback(() => {
    const r = restRef.current;
    flying.current = false;
    p.value = r.p;
    dir.value = r.from === "me" ? 1 : -1;
    trail.value = r.trail ? 1 : 0;
    o.value = withTiming(r.visible ? 1 : 0, FADE_IN);
  }, [p, dir, trail, o]);

  const settle = useCallback(() => {
    o.value = withTiming(0, FADE_OUT, (done) => {
      if (done) runOnJS(applyRest)();
    });
  }, [o, applyRest]);

  useEffect(() => {
    if (lastView.current !== view) {
      lastView.current = view;
      flying.current = true;
      const toMates = view === "cedi";
      dir.value = toMates ? 1 : -1;
      trail.value = 1;
      o.value = withTiming(1, FADE_OUT);
      p.value = toMates ? 0 : 1;
      p.value = withTiming(toMates ? 1 : 0, FLIGHT, (done) => {
        if (done) runOnJS(settle)();
      });
      return;
    }
    if (flying.current) return;
    dir.value = rest.from === "me" ? 1 : -1;
    trail.value = withTiming(rest.trail ? 1 : 0, FADE_IN);
    p.value = withTiming(rest.p, FLIGHT);
    o.value = withTiming(rest.visible ? 1 : 0, FADE_IN);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, rest.p, rest.from, rest.trail, rest.visible]);

  const ticket = useAnimatedStyle(() => ({
    opacity: o.value,
    transform: [
      { translateX: arcX(p.value, w) - MINI_W / 2 },
      { translateY: arcY(p.value) - MINI_H / 2 },
      { rotate: `${(p.value - 0.5) * -14}deg` },
    ],
  }));

  return (
    <View
      style={s.stage}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {TRAIL.map((u) => (
        <TrailDot key={u} u={u} w={w} p={p} dir={dir} trail={trail} o={o} />
      ))}
      <View style={[s.dot, s.me]}>
        <Text style={s.meTx} allowFontScaling={false}>
          {initials}
        </Text>
      </View>
      <View style={[s.dot, s.mateB]} />
      <View style={[s.dot, s.mateC]} />
      <View style={[s.dot, s.mateA]} />
      <Animated.View style={[s.mini, ticket]}>
        <TicketShell
          size="mini"
          style={s.miniTicket}
          stub={
            <Animated.Text
              key={day ?? "none"}
              entering={DAY_IN}
              exiting={DAY_OUT}
              style={s.miniDay}
              allowFontScaling={false}
            >
              {day ?? ""}
            </Animated.Text>
          }
        >
          <View style={s.miniBody}>
            <View style={s.barInk} />
            <View style={s.barGrey} />
          </View>
        </TicketShell>
      </Animated.View>
    </View>
  );
});

/** Il volume dei cerchi: anello bianco, ombra corta, luce in alto. */
const DOT_SHADOW = [
  {
    offsetX: 0,
    offsetY: 0,
    blurRadius: 0,
    spreadDistance: 2.5,
    color: "#FFFFFF",
  },
  {
    offsetX: 0,
    offsetY: 8,
    blurRadius: 14,
    spreadDistance: -8,
    color: "rgba(17,17,17,0.4)",
  },
  {
    offsetX: 0,
    offsetY: -3,
    blurRadius: 5,
    spreadDistance: 0,
    color: "rgba(0,0,0,0.18)",
    inset: true,
  },
  {
    offsetX: 0,
    offsetY: 2,
    blurRadius: 2,
    spreadDistance: 0,
    color: "rgba(255,255,255,0.35)",
    inset: true,
  },
];

const s = StyleSheet.create({
  stage: { height: STAGE_H },
  dot: {
    position: "absolute",
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: DOT_SHADOW,
  },
  me: { left: 8, top: 92, width: 64, height: 64, backgroundColor: CLAY.ink },
  meTx: {
    fontSize: 21,
    fontWeight: "600",
    color: "#FFFFFF",
    letterSpacing: -0.3,
  },
  // I compagni stanno a destra, anche sui telefoni più larghi dell'anteprima.
  mateB: {
    right: 17,
    top: 76,
    width: 44,
    height: 44,
    backgroundColor: "#D2D1CD",
  },
  mateC: {
    right: 45,
    top: 104,
    width: 52,
    height: 52,
    backgroundColor: "#ECEBE8",
  },
  mateA: {
    right: 7,
    top: 112,
    width: 46,
    height: 46,
    backgroundColor: "#E4E3E0",
  },
  trail: {
    position: "absolute",
    width: 6.4,
    height: 6.4,
    borderRadius: 3.2,
    backgroundColor: CLAY.ink,
  },
  mini: {
    position: "absolute",
    left: 0,
    top: 0,
    width: MINI_W,
    height: MINI_H,
  },
  miniTicket: { width: MINI_W, height: MINI_H },
  miniDay: {
    position: "absolute",
    fontSize: 12,
    fontWeight: "600",
    color: CLAY.ink,
  },
  miniBody: { flex: 1, paddingHorizontal: 9, paddingVertical: 13 },
  barInk: { width: 34, height: 5, borderRadius: 3, backgroundColor: CLAY.ink },
  barGrey: {
    width: 22,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#DDDDDD",
    marginTop: 6,
  },
});
