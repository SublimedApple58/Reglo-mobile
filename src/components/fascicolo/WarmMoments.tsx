import React, { useEffect } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { SchoolLogo } from '../SchoolMark';
import { WarmArt, WarmGlow } from '../../flow/warm';
import { CLAY } from '../../theme/clay';
import { Confetti, Pop, Rise } from './Celebration';

/**
 * Piano 008, tavole 5 e 10 (approvate da Tiziano l'11/12/2026) — i due momenti
 * a pagina piena del percorso caldo (solo col modulo Gestionale: li monta
 * `EnrollmentFlow`, che esiste solo lì).
 *
 * - «Eccoti» (tavola 5): il fondo si scalda dall'alto, una raggiera chiara gira
 *   piano dietro lo sparacoriandoli grande e inclinato, coriandoli e stelle
 *   filanti cadono una volta; «Eccoti, Giulia!», il logo dell'autoscuola con
 *   «ti dà il benvenuto», la riga sui documenti.
 * - «Ci siamo» (tavola 10): le chiavi grandi con l'alone caldo, coriandoli,
 *   «Ci siamo, Giulia!», la riga col logo «ti ha accolto. Si parte.».
 *
 * Misure della tavola (`vivo.py`, telefono 402 × 874): i punti fissi (raggiera,
 * stelle filanti) sono in coordinate dello schermo intero.
 */

const NEVER = ReduceMotion.Never;
/** I colori dei coriandoli della tavola (`confetti()` in `vivo.py`). */
const WARM_CONFETTI = ['#FF6B5B', '#F5A524', '#FFC93C', '#2FA36B', '#4CC9A0', '#D9643A'] as const;
/** Centro della raggiera e dell'alone, dall'alto dello schermo. */
const BURST_Y = 300;

/** Raggiera chiara: spicchi di 7° ogni 18°, bianco .55 che sfuma fra il 18% e il 46% del quadrato. */
function Sunburst() {
  const { width } = useWindowDimensions();
  const spin = useSharedValue(0);
  useEffect(() => {
    spin.value = withRepeat(withTiming(360, { duration: 90000, easing: Easing.linear, reduceMotion: NEVER }), -1, false);
  }, [spin]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));
  const D = 900;
  const c = D / 2;
  // CSS `radial-gradient(circle)` sul quadrato: raggio fino all'angolo.
  const R = c * Math.SQRT2;
  const reach = R * 0.5;
  const wedges = Array.from({ length: 20 }, (_, i) => {
    const a0 = ((i * 18 - 90) * Math.PI) / 180;
    const a1 = ((i * 18 + 7 - 90) * Math.PI) / 180;
    return `M${c} ${c} L${c + reach * Math.cos(a0)} ${c + reach * Math.sin(a0)} A${reach} ${reach} 0 0 1 ${c + reach * Math.cos(a1)} ${c + reach * Math.sin(a1)} Z`;
  });
  return (
    <Animated.View pointerEvents="none" style={[st.abs, { width: D, height: D, left: width / 2 - c, top: BURST_Y - c }, style]}>
      <Svg width={D} height={D}>
        <Defs>
          <RadialGradient id="warm-burst" cx={c} cy={c} r={R} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.55} />
            <Stop offset="0.18" stopColor="#FFFFFF" stopOpacity={0.55} />
            <Stop offset="0.46" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <G>
          {wedges.map((d, i) => (
            <Path key={i} d={d} fill="url(#warm-burst)" />
          ))}
        </G>
      </Svg>
    </Animated.View>
  );
}

/** Alone arancio 420: rgba(255,170,60,.35) → 0 al 62%. */
function OrangeGlow() {
  const { width } = useWindowDimensions();
  const D = 420;
  return (
    <View pointerEvents="none" style={[st.abs, { left: width / 2 - D / 2, top: BURST_Y - D / 2 }]}>
      <Svg width={D} height={D}>
        <Defs>
          <RadialGradient id="warm-orange" cx={D / 2} cy={D / 2} r={(D / 2) * Math.SQRT2} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFAA3C" stopOpacity={0.35} />
            <Stop offset="0.62" stopColor="#FFAA3C" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={D} height={D} fill="url(#warm-orange)" />
      </Svg>
    </View>
  );
}

const STREAMERS = [
  { x: 40, y: 120, r: -20, c: '#2FA36B' },
  { x: 320, y: 96, r: 30, c: '#F5A524' },
  { x: 22, y: 330, r: 60, c: '#FF6B5B' },
  { x: 340, y: 320, r: -40, c: '#2FA36B' },
  { x: 190, y: 70, r: 10, c: '#FF6B5B' },
] as const;

/** Una stella filante: entra con i coriandoli, scende un poco e sparisce. */
function Streamer({ x, y, r, c, delay }: { x: number; y: number; r: number; c: string; delay: number }) {
  const { width, height } = useWindowDimensions();
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withTiming(1, { duration: 2600, easing: Easing.out(Easing.quad), reduceMotion: NEVER }));
  }, [p, delay]);
  const style = useAnimatedStyle(() => ({
    opacity: p.value <= 0 ? 0 : p.value < 0.7 ? 1 : 1 - (p.value - 0.7) / 0.3,
    transform: [{ translateY: -30 + height * 0.35 * p.value }, { rotate: `${r + 50 * p.value}deg` }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[st.abs, { left: (x / 402) * width, top: y, width: 44, height: 44 }, style]}>
      <Svg width={44} height={44} viewBox="0 0 44 44">
        <Path d="M4 40c8-4 2-12 10-16s10 4 16-4 0-14 10-16" fill="none" stroke={c} strokeWidth={4} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}

/** Il logo dell'autoscuola con l'anello sottile della tavola. */
function Logo({ url, name, size }: { url: string | null | undefined; name: string; size: number }) {
  const radius = Math.max(5, Math.round(size * 0.26));
  return (
    <View style={{ width: size, height: size }}>
      <SchoolLogo logoUrl={url} name={name} size={size} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, st.ring, { borderRadius: radius }]} />
    </View>
  );
}

/** Tavola 5 — «Eccoti, Giulia!». Il fondo caldo copre tutto lo schermo: va montato a tutta pagina. */
export function EccotiMoment({
  name,
  school,
  schoolLogoUrl,
  line,
  topInset,
}: {
  name?: string | null;
  school?: string | null;
  schoolLogoUrl?: string | null;
  line: string;
  topInset: number;
}) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <LinearGradient colors={['#FFE3BC', '#FFF1DC', '#FFFFFF']} locations={[0, 0.38, 0.66]} style={StyleSheet.absoluteFill} />
      <Sunburst />
      <OrangeGlow />
      <Confetti count={50} delayMs={260} colors={WARM_CONFETTI} />
      {STREAMERS.map((m, i) => (
        <Streamer key={i} {...m} delay={260 + i * 60} />
      ))}
      <View style={[st.center, { marginTop: topInset + 120, paddingHorizontal: 24 }]}>
        <Pop delay={60} from={0.7} duration={420}>
          <WarmArt name="festa" size={290} glow={false} rotate={-8} />
        </Pop>
        <Rise delay={220}>
          <Text style={[st.title, st.titleEccoti]}>{name ? `Eccoti, ${name}!` : 'Eccoti!'}</Text>
        </Rise>
        {school ? (
          <Rise delay={320}>
            <View style={st.schoolRow}>
              <Logo url={schoolLogoUrl} name={school} size={44} />
              <Text style={st.schoolText}>
                <Text style={st.schoolName}>{school}</Text>
                {'\n'}ti dà il benvenuto
              </Text>
            </View>
          </Rise>
        ) : null}
        <Rise delay={400}>
          <Text style={st.line}>{line}</Text>
        </Rise>
      </View>
    </View>
  );
}

/** Tavola 10 — «Ci siamo, Giulia!»: le chiavi grandi con l'alone, la riga col logo. */
export function CiSiamoMoment({
  name,
  school,
  schoolLogoUrl,
  topInset,
}: {
  name?: string | null;
  school?: string | null;
  schoolLogoUrl?: string | null;
  topInset: number;
}) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Confetti count={40} delayMs={260} colors={WARM_CONFETTI} />
      <View style={[st.center, { marginTop: topInset + 180, paddingHorizontal: 28 }]}>
        <Pop delay={60} from={0.8} duration={380}>
          {/* Chiave della tavola: lato 300 (misurata sull'affiancata), alone = 0,95 × 300. */}
          <View style={st.keyGlow}>
            <View style={st.glowBox} pointerEvents="none">
              <WarmGlow size={285} />
            </View>
            <WarmArt name="chiavi" size={300} glow={false} rotate={-12} />
          </View>
        </Pop>
        <Rise delay={220}>
          <Text style={[st.title, st.titleCiSiamo]}>{name ? `Ci siamo, ${name}!` : 'Ci siamo!'}</Text>
        </Rise>
        <Rise delay={320}>
          <View style={st.logoLine}>
            {school ? <Logo url={schoolLogoUrl} name={school} size={36} /> : null}
            <Text style={st.logoLineText}>
              {school ? (
                <>
                  <Text style={st.logoLineName}>{school}</Text> ti ha accolto.
                </>
              ) : (
                'Il tuo fascicolo è approvato.'
              )}
              {'\n'}Si parte.
            </Text>
          </View>
        </Rise>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  abs: { position: 'absolute' },
  center: { alignItems: 'center' },
  title: { fontWeight: '600', color: CLAY.ink, textAlign: 'center' },
  titleEccoti: { fontSize: 42, lineHeight: 47, letterSpacing: -1, marginTop: 36 },
  titleCiSiamo: { fontSize: 36, lineHeight: 40, letterSpacing: -0.6, marginTop: 34 },
  schoolRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20 },
  schoolText: { fontSize: 17, lineHeight: 22, color: CLAY.ink3 },
  schoolName: { color: CLAY.ink, fontWeight: '600' },
  line: { fontSize: 16, lineHeight: 21, color: CLAY.ink3, textAlign: 'center', marginTop: 18 },
  ring: { borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' },
  keyGlow: { alignItems: 'center', justifyContent: 'center' },
  glowBox: { position: 'absolute', width: 570, height: 570, alignItems: 'center', justifyContent: 'center' },
  logoLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 14 },
  logoLineText: { fontSize: 17, lineHeight: 23, color: CLAY.ink3 },
  logoLineName: { color: CLAY.ink, fontWeight: '500' },
});
