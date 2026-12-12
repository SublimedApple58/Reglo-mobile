import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

/**
 * LoadingDots — lo stato di caricamento UNICO di tutte le CTA e i bottoni
 * (regola fondamentale di Tiziano, 12/12/2026; §4.3): mai una rotella. Copia
 * 1:1 dei puntini della web app (`reglo/components/ui/loading-dots.tsx` +
 * `@keyframes loading-dots-pulse`, i «.ab-dots» di Airbnb): tre puntini da 7
 * con 6 fra l'uno e l'altro, ridotti a 0,85 dentro il bottone (come
 * `scale-[0.85]` del Button web), che pulsano a cascata in un giro da 1 s:
 * 0/80/100% scala 0,4 e opacità 0,35, al 40% scala 1 e opacità 1; ogni
 * puntino è 0,16 s avanti al successivo (ritardi −0,32 / −0,16 / 0 s).
 * Prendono il colore del testo del bottone; il bottone non cambia misura.
 * «Riduci movimento» non li ferma.
 */
const PERIOD = 1000;
const LEAD = 0.16; // 0,16 s su un giro da 1 s
const SCALE = 0.85;

export function LoadingDots({ color, size = 7 * SCALE }: { color: string; size?: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withRepeat(
      withTiming(1, { duration: PERIOD, easing: Easing.linear, reduceMotion: ReduceMotion.Never }),
      -1,
      false,
      undefined,
      ReduceMotion.Never,
    );
    return () => cancelAnimation(p);
  }, [p]);
  return (
    <View style={[s.row, { gap: 6 * SCALE }]} accessibilityLabel="Caricamento" accessibilityRole="progressbar">
      {[0, 1, 2].map((i) => (
        <Dot key={i} p={p} lead={(2 - i) * LEAD} color={color} size={size} />
      ))}
    </View>
  );
}

const ease = Easing.inOut(Easing.ease);

function Dot({ p, lead, color, size }: { p: SharedValue<number>; lead: number; color: string; size: number }) {
  const a = useAnimatedStyle(() => {
    const t = (p.value + lead) % 1;
    // 0 → 40%: sale; 40 → 80%: scende; 80 → 100%: fermo in basso (ease-in-out a tratti).
    const k = t < 0.4 ? ease(t / 0.4) : t < 0.8 ? 1 - ease((t - 0.4) / 0.4) : 0;
    return {
      opacity: interpolate(k, [0, 1], [0.35, 1]),
      transform: [{ scale: interpolate(k, [0, 1], [0.4, 1]) }],
    };
  });
  return <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }, a]} />;
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  hidden: { opacity: 0 },
  center: { alignItems: 'center', justifyContent: 'center' },
});

/**
 * L'etichetta di un bottone fatto a mano che va in caricamento: il testo resta
 * (invisibile) e tiene la misura, i tre puntini ci stanno sopra al centro.
 */
export function BusyLabel({ busy, color, children }: { busy: boolean; color: string; children: React.ReactNode }) {
  return (
    <View>
      <View style={busy ? s.hidden : null}>{children}</View>
      {busy ? (
        <View style={[StyleSheet.absoluteFill, s.center]} pointerEvents="none">
          <LoadingDots color={color} />
        </View>
      ) : null}
    </View>
  );
}
