import React, { memo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ReduceMotion,
  SharedValue,
  useAnimatedStyle,
} from "react-native-reanimated";
import { CLAY } from "../../theme/clay";
import { UserPhotoCircle } from "../UserPhotoCircle";
import { TicketShell } from "./PassTicket";

const N = ReduceMotion.Never;
/** Dove sta fermo il biglietto lungo l'arco: appoggiato a te o ai compagni. */
export const NEAR_ME = 0.07;
export const NEAR_MATES = 0.93;
/** Il viaggio: uno solo, 280 ms, parte e arriva piano, niente rimbalzo. */
export const FLIGHT = {
  duration: 280,
  easing: Easing.inOut(Easing.cubic),
  reduceMotion: N,
};
const DAY_IN = FadeIn.duration(180).reduceMotion(N);
const DAY_OUT = FadeOut.duration(180).reduceMotion(N);

export const STAGE_H = 176;
const MINI_W = 78;
const MINI_H = 50;
/** I punti della scia lungo l'arco. */
const TRAIL = [0.14, 0.24, 0.34, 0.44, 0.54, 0.64, 0.74, 0.84];

/** Un compagno che offre una guida (al massimo tre in testata). */
export type StageMate = { id: string; name: string };

const arcX = (u: number, w: number) => {
  "worklet";
  return 62 + (w - 81 - 62) * u;
};
const arcY = (u: number) => {
  "worklet";
  return 96 - Math.sin(Math.PI * u) * 58;
};
const clamp = (x: number, a = 0, b = 1) => {
  "worklet";
  return Math.min(b, Math.max(a, x));
};
/** 0 = il biglietto ce l'hai tu, 1 = ce l'hanno i compagni. */
const owner = (p: number) => {
  "worklet";
  return clamp((p - NEAR_ME) / (NEAR_MATES - NEAR_ME));
};

const initialsOf = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "";
  return `${parts[0][0]}${parts.length > 1 ? parts[parts.length - 1][0] : ""}`.toUpperCase();
};

/** Un punto della scia: sfuma dietro al biglietto, non si accende di colpo. */
const TrailDot = memo(function TrailDot({
  u,
  w,
  p,
  dir,
}: {
  u: number;
  w: number;
  p: SharedValue<number>;
  dir: SharedValue<number>;
}) {
  const st = useAnimatedStyle(() => {
    const b = dir.value > 0 ? p.value - u : u - p.value;
    return {
      opacity:
        clamp((b - 0.12) / 0.14) * clamp(0.3 - b * 0.3, 0.04, 0.3),
      transform: [{ scale: clamp(1 - b * 0.7, 0.3, 1) }],
    };
  });
  return (
    <Animated.View
      style={[s.trail, { left: arcX(u, w) - 3.2, top: arcY(u) + 4 - 3.2 }, st]}
    />
  );
});

/** I tre posti dei compagni (misure dell'anteprima), con la tinta calda delle iniziali. */
const SLOTS = [
  { right: 17, top: 76, size: 44, bg: "#F7D9B5", fg: "#8A4A12", font: 15, sand: "#E9DDCB" },
  { right: 45, top: 104, size: 52, bg: "#F4C7BC", fg: "#8E2F22", font: 17, sand: "#F3EBDF" },
  { right: 7, top: 112, size: 46, bg: "#F2E2A4", fg: "#6F5600", font: 15.5, sand: "#EEE4D5" },
] as const;

/**
 * Un cerchio della testata: anello bianco e ombra corta (fermi), foto profilo
 * se c'è (`UserPhotoCircle`: cache, segnaposto, dissolvenza), altrimenti
 * `children`. Sopra, la luce del volume e un velo bianco piatto: è il velo a
 * «spegnere» chi cede, non l'opacità del cerchio (niente foto ricomposte a
 * ogni fotogramma). L'ombra è uno strato a sé, senza figli, che si attenua
 * insieme al velo.
 */
const Dot = memo(function Dot({
  size,
  bg,
  userId,
  veil,
  shade,
  children,
}: {
  size: number;
  bg: string;
  userId?: string | null;
  veil: ReturnType<typeof useAnimatedStyle>;
  /** Opacità dell'ombra: si attenua insieme al cerchio. */
  shade: ReturnType<typeof useAnimatedStyle>;
  children?: React.ReactNode;
}) {
  const round = { width: size, height: size, borderRadius: size / 2 };
  const fill = (
    <View style={[round, s.center, { backgroundColor: bg }]}>{children}</View>
  );
  return (
    <View style={round}>
      <Animated.View
        style={[StyleSheet.absoluteFill, round, s.drop, shade]}
        pointerEvents="none"
      />
      <View style={[round, s.dot, { backgroundColor: bg }]}>
      {userId ? (
        <UserPhotoCircle userId={userId} size={size}>
          {fill}
        </UserPhotoCircle>
      ) : (
        fill
      )}
      <View style={[StyleSheet.absoluteFill, round, s.gloss]} pointerEvents="none" />
      <Animated.View
        style={[StyleSheet.absoluteFill, round, s.veil, veil]}
        pointerEvents="none"
      />
      </View>
    </View>
  );
});

/**
 * La testata di «Passaguida»: tu (la tua foto, o le iniziali su nero), i
 * compagni che offrono guide (foto o iniziali su tinte calde; i posti vuoti
 * sono cerchi color sabbia) e un biglietto che passa dagli uni agli altri.
 *
 * Tutto dipende da UN valore, `p` (0 = da te, 1 = dai compagni), che anima la
 * schermata al tocco sul thread UI: con «Prendi» il biglietto resta da te, con
 * «Cedi» resta dai compagni; al cambio fa un solo viaggio (280 ms) e chi
 * riceve si accende mentre chi cede si spegne. Qui nessuno stato cambia
 * durante il volo. Solo transform e opacity.
 */
export const PassStage = memo(function PassStage({
  p,
  dir,
  day,
  me,
  mates,
}: {
  p: SharedValue<number>;
  /** Verso dell'ultimo viaggio: 1 verso i compagni, -1 verso di te. */
  dir: SharedValue<number>;
  /** Il giorno scritto sul biglietto (senza guida il biglietto resta, in bianco). */
  day: number | null;
  me: { id: string | null; initials: string };
  mates: StageMate[];
}) {
  const [w, setW] = useState(353);

  const ticket = useAnimatedStyle(() => ({
    transform: [
      { translateX: arcX(p.value, w) - MINI_W / 2 },
      { translateY: arcY(p.value) - MINI_H / 2 },
      { rotate: `${(p.value - 0.5) * -14}deg` },
    ],
  }));
  const meBox = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - 0.06 * owner(p.value) }],
  }));
  const meVeil = useAnimatedStyle(() => ({ opacity: 0.5 * owner(p.value) }));
  const matesBox = useAnimatedStyle(() => ({
    transform: [{ scale: 0.94 + 0.06 * owner(p.value) }],
  }));
  const matesVeil = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - owner(p.value)),
  }));
  const meShade = useAnimatedStyle(() => ({
    opacity: 1 - 0.5 * owner(p.value),
  }));
  const matesShade = useAnimatedStyle(() => ({
    opacity: 0.5 + 0.5 * owner(p.value),
  }));

  return (
    <View
      style={s.stage}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View style={[s.me, meBox]}>
        <Dot size={64} bg={CLAY.ink} userId={me.id} veil={meVeil} shade={meShade}>
          <Text style={s.meTx} allowFontScaling={false}>
            {me.initials}
          </Text>
        </Dot>
      </Animated.View>
      <Animated.View style={[s.mates, matesBox]}>
        {SLOTS.map((slot, i) => {
          const mate = mates[i];
          return (
            <View
              key={i}
              style={[s.mate, { right: slot.right - 7, top: slot.top - 76 }]}
            >
              <Dot
                size={slot.size}
                bg={mate ? slot.bg : slot.sand}
                userId={mate?.id}
                veil={matesVeil}
                shade={matesShade}
              >
                {mate ? (
                  <Text
                    style={[s.mateTx, { fontSize: slot.font, color: slot.fg }]}
                    allowFontScaling={false}
                  >
                    {initialsOf(mate.name)}
                  </Text>
                ) : null}
              </Dot>
            </View>
          );
        })}
      </Animated.View>
      {TRAIL.map((u) => (
        <TrailDot key={u} u={u} w={w} p={p} dir={dir} />
      ))}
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

const s = StyleSheet.create({
  stage: { height: STAGE_H },
  center: { alignItems: "center", justifyContent: "center" },
  // Anello bianco e ombra corta: fermi, mai animati.
  dot: {
    boxShadow: [
      { offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: 2.5, color: "#FFFFFF" },
    ],
  },
  drop: {
    backgroundColor: "#FFFFFF",
    boxShadow: [
      { offsetX: 0, offsetY: 8, blurRadius: 14, spreadDistance: -8, color: "rgba(17,17,17,0.4)" },
    ],
  },
  // La luce del volume, sopra foto e iniziali.
  gloss: {
    boxShadow: [
      { offsetX: 0, offsetY: -3, blurRadius: 5, spreadDistance: 0, color: "rgba(0,0,0,0.18)", inset: true },
      { offsetX: 0, offsetY: 2, blurRadius: 2, spreadDistance: 0, color: "rgba(255,255,255,0.35)", inset: true },
    ],
  },
  veil: { backgroundColor: "#FFFFFF" },
  me: { position: "absolute", left: 8, top: 92, width: 64, height: 64 },
  meTx: {
    fontSize: 21,
    fontWeight: "600",
    color: "#FFFFFF",
    letterSpacing: -0.3,
  },
  // I compagni stanno a destra, anche sui telefoni più larghi dell'anteprima.
  mates: { position: "absolute", right: 7, top: 76, width: 90, height: 82 },
  mate: { position: "absolute" },
  mateTx: { fontWeight: "600", letterSpacing: -0.2 },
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
