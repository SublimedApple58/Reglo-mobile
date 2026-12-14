import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { RegloLogo } from '../components/RegloLogo';
import { Button, TextLink } from '../components/v2';
import { WarmArt, type WarmArtName } from '../flow/warm';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../theme/v2';

/**
 * Design system v2 (piano 004 fase 7, 14/12/2026): stesse tre promesse, ma
 * senza l'alone ambra (gli oggetti 3D restano: è un momento a tutta pagina),
 * titolo 25/600, sotto «Inizia» nero a tutta larghezza e «Hai già un account?
 * Accedi» sottolineato, come la pagina «Profilo» di Airbnb da disconnessi.
 * Vale anche su Android (prima Android partiva dal modulo di accesso).
 *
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
  // Volante scuro (14/12/2026, il chiaro è bandito): quadrato non ritagliato, alto quanto la cornice.
  { art: 'volante', size: ART_H, rotate: 6, title: 'Sai sempre\na che punto sei', sub: "Dall'iscrizione all'esame, passo passo." },
];


const AUTO_MS = 4500;
const EASE = Easing.bezier(0.22, 1, 0.36, 1);

function Dot({ on }: { on: boolean }) {
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(on ? 1 : 0, { duration: 260, easing: EASE, reduceMotion: ReduceMotion.Never });
  }, [on, p]);
  const style = useAnimatedStyle(() => ({
    width: 6 + 12 * p.value,
    // Il puntino acceso è lime su bianco (tocco di brand, 14/12/2026): il lime non tocca il nero.
    backgroundColor: p.value > 0.5 ? V2.brand : V2.lineStrong,
    opacity: 0.6 + 0.4 * p.value,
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
        <Button label="Inizia" onPress={() => router.push('/(auth)/signup')} testID="welcome-signup" />
        <TextLink
          text="Hai già un account?"
          action="Accedi"
          onPress={() => router.push('/(auth)/login-sheet')}
          style={s.login}
          testID="welcome-login"
        />
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  logo: { paddingTop: 14, paddingHorizontal: V2_GUTTER, height: 50 },
  pager: { flexGrow: 0, marginTop: ab(64) },
  page: { alignItems: 'center', paddingHorizontal: V2_GUTTER },
  art: { height: ART_H, justifyContent: 'center', alignItems: 'center' },
  title: { ...V2_TYPE.title, textAlign: 'center', marginTop: ab(40) },
  sub: { ...V2_TYPE.callout, textAlign: 'center', marginTop: ab(8), paddingHorizontal: ab(12) },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: ab(28) },
  dot: { height: 6, borderRadius: 3 },
  foot: { marginTop: 'auto', paddingHorizontal: V2_GUTTER, gap: ab(4) },
  login: { marginTop: ab(4) },
});
