import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { RegloLogo } from '../components/RegloLogo';
import { ClayButton } from '../components/clay';
import { WarmArt, WarmGlow, type WarmArtName } from '../flow/warm';
import { CLAY } from '../theme/clay';

/**
 * Piano 008, tavola 1 — benvenuto B «Tre promesse» (scelto da Tiziano l'11/12/2026,
 * vale per TUTTE le autoscuole). Un oggetto 3D grande per promessa che scorre
 * coi puntini, il logo Reglo in alto a sinistra e in basso «Accedi» e «Inizia»
 * affiancati. «Mi ha già iscritto l'autoscuola» (il primo accesso) non sta più
 * qui: è il secondario del passo del codice.
 *
 * Valori della tavola (`vivo.py`, WELCOME_B): logo 36 a 14/24; blocco centrale
 * a 70; chiave 122×148 ruotata di −10° con l'alone; titolo 36/40 a 44; sotto
 * 17/24 a 12; puntini a 28 (22×7 quello acceso, 7×7 gli altri, spazio 7);
 * bottoni affiancati 56, 0 20 34.
 */

type Slide = { art: WarmArtName; size: number; rotate: number; title: string; sub: string };

// L'oggetto sta in una cornice alta 148 (la chiave della tavola), così i titoli non saltano fra una pagina e l'altra.
const ART_H = 148;
const SLIDES: Slide[] = [
  { art: 'chiavi', size: 215, rotate: -10, title: 'Dalla prima guida\nalla patente', sub: 'Guide, documenti e percorso, tutto qui.' },
  { art: 'agenda', size: 152, rotate: -6, title: 'Le tue guide,\nsempre in tasca', sub: 'Orari, istruttore e promemoria.' },
  { art: 'volante', size: 153, rotate: 6, title: 'Sai sempre\na che punto sei', sub: "Dall'iscrizione all'esame, passo passo." },
];

// L'alone sta fermo dietro le pagine (lo ScrollView lo taglierebbe): quello della chiave, 0,95 × 230.
const GLOW = 218;
// Centro dell'oggetto: logo (50) + 70 + metà cornice.
const GLOW_TOP = 50 + 70 + ART_H / 2 - GLOW;

const AUTO_MS = 4500;
const EASE = Easing.bezier(0.22, 1, 0.36, 1);

function Dot({ on }: { on: boolean }) {
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(on ? 1 : 0, { duration: 260, easing: EASE, reduceMotion: ReduceMotion.Never });
  }, [on, p]);
  const style = useAnimatedStyle(() => ({
    width: 7 + 15 * p.value,
    backgroundColor: `rgba(17,17,17,${0.18 + 0.82 * p.value})`,
  }));
  return <Animated.View style={[s.dot, style]} />;
}

export const AuthWelcomeScreen = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const scroller = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);
  // Scorre da solo finché non lo tocchi tu (come Revolut e Monzo).
  const [auto, setAuto] = useState(true);

  useEffect(() => {
    if (!auto) return undefined;
    const t = setTimeout(() => {
      const next = (page + 1) % SLIDES.length;
      scroller.current?.scrollTo({ x: next * width, animated: true });
      setPage(next);
    }, AUTO_MS);
    return () => clearTimeout(t);
  }, [auto, page, width]);

  const onEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => setPage(Math.round(e.nativeEvent.contentOffset.x / width)),
    [width],
  );

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <View style={s.logo}>
        <RegloLogo size={36} tone="black" />
      </View>

      <View style={[s.glow, { top: insets.top + GLOW_TOP }]} pointerEvents="none">
        <WarmGlow size={GLOW} />
      </View>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScrollBeginDrag={() => setAuto(false)}
        onMomentumScrollEnd={onEnd}
        style={s.pager}
        testID="welcome-pager"
      >
        {SLIDES.map((slide) => (
          <View key={slide.art} style={[s.page, { width }]}>
            <View style={s.art}>
              <WarmArt name={slide.art} size={slide.size} glow={false} rotate={slide.rotate} />
            </View>
            <Text style={s.title}>{slide.title}</Text>
            <Text style={s.sub}>{slide.sub}</Text>
          </View>
        ))}
      </ScrollView>

      <View style={s.dots}>
        {SLIDES.map((slide, i) => (
          <Dot key={slide.art} on={i === page} />
        ))}
      </View>

      <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <ClayButton
          title="Accedi"
          variant="secondary"
          onPress={() => router.push('/(auth)/login-sheet')}
          style={s.flex}
          testID="welcome-login"
        />
        <ClayButton title="Inizia" onPress={() => router.push('/(auth)/signup')} style={s.flex} testID="welcome-signup" />
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  logo: { paddingTop: 14, paddingHorizontal: 24, height: 50 },
  glow: { position: 'absolute', alignSelf: 'center' },
  pager: { flexGrow: 0, marginTop: 70 },
  page: { alignItems: 'center', paddingHorizontal: 28 },
  art: { height: ART_H, justifyContent: 'center', alignItems: 'center' },
  title: {
    fontSize: 36,
    lineHeight: 40,
    fontWeight: '600',
    letterSpacing: -0.6,
    color: '#111111',
    textAlign: 'center',
    marginTop: 44,
  },
  sub: { fontSize: 17, lineHeight: 24, color: CLAY.ink3, textAlign: 'center', marginTop: 12, paddingHorizontal: 12 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 7, marginTop: 28 },
  dot: { height: 7, borderRadius: 4 },
  foot: { marginTop: 'auto', flexDirection: 'row', gap: 10, paddingHorizontal: 20 },
  flex: { flex: 1 },
});
