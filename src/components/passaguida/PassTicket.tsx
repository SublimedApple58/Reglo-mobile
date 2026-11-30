import React, { memo, useEffect } from "react";
import { StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { CLAY } from "../../theme/clay";
import { monthShort } from "../../utils/studentLessons";

/**
 * Il biglietto di «Passaguida» (proposta A, Tiziano 30/11/2026). Le misure
 * sono quelle dell'anteprima approvata (`proposta-A1…A6`), NON i preset clay:
 * matrice a sinistra col giorno, linea di strappo tratteggiata, due tacche
 * (sopra e sotto la linea), bordo sottile e un'ombra sola.
 *
 * - `big`: il protagonista (raggio 24, matrice 86 pt).
 * - `row`: le righe (raggio 20, matrice 66 pt, alte 76 pt).
 * - `mini`: quello che vola nella testata (78 × 50 pt).
 */
export type TicketSize = "big" | "row" | "mini";

const DIM = {
  big: { radius: 24, cut: 86, notch: 9, inset: 15, dashes: 44 },
  row: { radius: 20, cut: 66, notch: 9, inset: 12, dashes: 10 },
  mini: { radius: 12, cut: 26, notch: 4, inset: 15, dashes: 4 },
} as const;

export const TICKET_ROW_H = 76;
/** La scelta compare e sparisce in dissolvenza: le ombre non si animano, si anima l'opacità di uno strato sopra. */
const SELECT_FADE = { duration: 200, reduceMotion: ReduceMotion.Never };

export const TicketShell = memo(function TicketShell({
  size,
  stub,
  children,
  selected,
  dimmed,
  style,
}: {
  size: TicketSize;
  /** Il contenuto della matrice (a sinistra dello strappo). */
  stub: React.ReactNode;
  children?: React.ReactNode;
  /** Scelto: bordo nero che segue anche le tacche. Se è definito (anche `false`) il biglietto è «sceglibile» e il bordo sfuma. */
  selected?: boolean;
  /** Non si può cedere: spento, al suo posto. */
  dimmed?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const d = DIM[size];
  const round = {
    width: d.notch * 2,
    height: d.notch * 2,
    borderRadius: d.notch,
  };
  const notch = [s.notch, round];
  const clip = { left: d.cut - d.notch, width: d.notch * 2, height: d.notch };
  const selectable = selected !== undefined;
  const k = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    k.value = withTiming(selected ? 1 : 0, SELECT_FADE);
  }, [selected, k]);
  const chosen = useAnimatedStyle(() => ({ opacity: k.value }));
  return (
    <View style={[s.ticket, { borderRadius: d.radius }, s.shadow, style]}>
      <View style={[s.content, dimmed && s.dimmed]}>
        <View style={[s.stub, { width: d.cut }]}>{stub}</View>
        {children}
      </View>
      <View
        style={[s.tear, { left: d.cut - 0.75, top: d.inset, bottom: d.inset }]}
        pointerEvents="none"
      >
        {Array.from({ length: d.dashes }, (_, i) => (
          <View key={i} style={s.dash} />
        ))}
      </View>
      <View style={[s.clip, clip, s.clipTop]} pointerEvents="none">
        <View style={[notch, { marginTop: -d.notch }]} />
      </View>
      <View style={[s.clip, clip, s.clipBottom]} pointerEvents="none">
        <View style={notch} />
      </View>
      {selectable ? (
        <Animated.View
          style={[StyleSheet.absoluteFill, chosen]}
          pointerEvents="none"
        >
          <View
            style={[
              StyleSheet.absoluteFill,
              { borderRadius: d.radius },
              s.selected,
            ]}
          />
          <View style={[s.clip, clip, s.clipTop]}>
            <View style={[round, s.notchSelected, { marginTop: -d.notch }]} />
          </View>
          <View style={[s.clip, clip, s.clipBottom]}>
            <View style={[round, s.notchSelected]} />
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
});

/** Giorno grande e mese, nella matrice. */
export const DayStub = memo(function DayStub({
  iso,
  size,
}: {
  iso: string;
  size: "big" | "row";
}) {
  const big = size === "big";
  return (
    <>
      <Text style={big ? s.dayBig : s.dayRow} allowFontScaling={false}>
        {new Date(iso).getDate()}
      </Text>
      <Text style={big ? s.monthBig : s.monthRow} allowFontScaling={false}>
        {monthShort(iso)}
      </Text>
    </>
  );
});

const s = StyleSheet.create({
  ticket: { backgroundColor: CLAY.surface },
  shadow: {
    boxShadow: [
      {
        offsetX: 0,
        offsetY: 0,
        blurRadius: 1,
        spreadDistance: 0.5,
        color: "rgba(17,17,17,0.2)",
      },
      {
        offsetX: 0,
        offsetY: 12,
        blurRadius: 14,
        spreadDistance: 0,
        color: "rgba(17,17,17,0.13)",
      },
    ],
  },
  selected: {
    boxShadow: [
      {
        offsetX: 0,
        offsetY: 0,
        blurRadius: 0,
        spreadDistance: 1.2,
        color: CLAY.ink,
      },
      {
        offsetX: 0,
        offsetY: 14,
        blurRadius: 14,
        spreadDistance: 0,
        color: "rgba(17,17,17,0.2)",
      },
    ],
  },
  content: { flexDirection: "row", flexGrow: 1 },
  dimmed: { opacity: 0.42 },
  stub: { alignItems: "center", justifyContent: "center" },
  tear: { position: "absolute", width: 1.5, gap: 3, overflow: "hidden" },
  dash: { width: 1.5, height: 3, backgroundColor: "rgba(17,17,17,0.16)" },
  // Le tacche: incavi pieni, grigio chiaro, mezzi dentro il biglietto.
  clip: { position: "absolute", overflow: "hidden" },
  clipTop: { top: 0 },
  clipBottom: { bottom: 0 },
  notch: {
    backgroundColor: "#E7E7E7",
    borderWidth: 0.75,
    borderColor: "rgba(17,17,17,0.14)",
  },
  notchSelected: {
    backgroundColor: "#E7E7E7",
    borderWidth: 1.2,
    borderColor: CLAY.ink,
  },
  dayBig: {
    fontSize: 34,
    lineHeight: 36,
    fontWeight: "600",
    color: CLAY.ink,
    letterSpacing: -1.2,
  },
  monthBig: { fontSize: 13.5, lineHeight: 17, color: CLAY.ink3 },
  dayRow: {
    fontSize: 22,
    lineHeight: 24,
    fontWeight: "600",
    color: CLAY.ink,
    letterSpacing: -0.6,
  },
  monthRow: { fontSize: 12, lineHeight: 15, color: CLAY.ink3 },
});
