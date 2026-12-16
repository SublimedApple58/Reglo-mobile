import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { Icon3D } from '../../components/clay';
import { FadeImage } from '../../components/FadeImage';
import { initialsOf } from '../../road/format';
import { V2, V2_RADIUS_HERO, V2_SHADOW, V2_TYPE, ab } from '../../theme/v2';
import { VITA_ART } from '../../theme/vitaArt';
import { useFlowChrome } from '../../flow';
import { useSignup, useSignupSchool } from './SignupContext';
import { BelowLink } from './StepParts';

/**
 * REG-818 — «È la tua autoscuola?» / «È il tuo istruttore?».
 *
 * Fascia in alto a tutta larghezza (diorama chiaro: la Panda arriva al semaforo verde), senza bordo: il
 * perimetro del video sfuma nel bianco della pagina. Nella zona sfumata in basso, la tessera clay bianca che è la protagonista: il logo dell'autoscuola
 * oppure, con il codice di un istruttore autonomo, la sua foto con il logo
 * agganciato. Sotto nome, una riga e la CTA.
 *
 * REG-819: è un passo del percorso unico. «Indietro», linea e CTA sono quelli
 * del guscio (`bleed`: la fascia arriva fino in cima, sotto la barra).
 *
 * Design system v2 (piano 004 fase 7): tessera bianca piatta con l'ombra
 * `card` e raggio 24, nome 25/600, riga 16 grigia, la domanda come CTA
 * («Sì, è la mia») e «Ho un altro codice» come link sottolineato.
 *
 * Il video parte UNA volta all'arrivo e si ferma sull'ultimo fotogramma
 * (niente loop). Sotto c'è sempre il poster (primo fotogramma, nel bundle):
 * il video gli entra sopra in dissolvenza quando è pronto, e se non parte
 * resta il poster. Video con `expo-video` (da SDK 55; prima expo-av).
 */
const HERO_POSTER = require('../../../assets/signup/hero-poster.jpg');
// 880×880 (ritaglio del verticale centrato su auto e semaforo), H.264 senza audio. `null` = solo poster.
const HERO_VIDEO: number | null = require('../../../assets/signup/hero.mp4');

/** Quota dell'altezza dello schermo presa dalla fascia. */
const HERO_RATIO = 0.46;
const TILE = ab(120);
// Sfumatura verso il bianco a più passi (curva morbida, non una rampa lineare che lascia la riga).
const FADE = ['rgba(255,255,255,0)', 'rgba(255,255,255,0.18)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0.88)', '#FFFFFF'] as const;
// In alto più leggera: sotto la status bar il video si vede ancora.
const FADE_SOFT = ['rgba(255,255,255,0)', 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0.35)', 'rgba(255,255,255,0.6)', 'rgba(255,255,255,0.8)'] as const;
const FADE_STOPS = [0, 0.3, 0.6, 0.85, 1] as const;
const N = ReduceMotion.Never;
// Curva morbida: parte svelta e si posa senza rimbalzo.
const EASE = Easing.bezier(0.22, 1, 0.36, 1);

/**
 * Coreografia dell'entrata (tutto entro ~820 ms, `ReduceMotion.Never`):
 * fascia → tessera (il momento clou) → logo agganciato → titolo → riga → CTA.
 */
const ENTER = {
  hero: { delay: 0, duration: 350 },
  // La tessera parte quando il push di iOS ha quasi finito di portare dentro la schermata.
  tile: { delay: 240, duration: 340, scaleFrom: 0.9, rise: 10 },
  chip: { delay: 410, duration: 280, scaleFrom: 0.8 },
  title: { delay: 360, duration: 300, rise: 6 },
  detail: { delay: 430, duration: 300, rise: 6 },
} as const;

/** Un pezzo dell'entrata: dissolvenza, più scala e salita dove servono. Mai di botto. */
function useEnter({
  delay,
  duration,
  scaleFrom = 1,
  rise = 0,
}: {
  delay: number;
  duration: number;
  scaleFrom?: number;
  rise?: number;
}) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(delay, withTiming(1, { duration, easing: EASE, reduceMotion: N }));
  }, [delay, duration, v]);
  return useAnimatedStyle(() => ({
    opacity: v.value,
    transform: [{ translateY: rise * (1 - v.value) }, { scale: scaleFrom + (1 - scaleFrom) * v.value }],
  }));
}

function Hero({ height }: { height: number }) {
  const [play, setPlay] = useState(false);
  const shown: SharedValue<number> = useSharedValue(0);
  // Il video parte a schermata arrivata, non durante il push.
  useEffect(() => {
    const t = setTimeout(() => setPlay(true), 380);
    return () => clearTimeout(t);
  }, []);
  const videoStyle = useAnimatedStyle(() => ({ opacity: shown.value }));

  return (
    <View style={[s.hero, { height }]}>
      <Image source={HERO_POSTER} style={s.heroMedia} resizeMode="cover" />
      {HERO_VIDEO ? (
        <Animated.View style={[StyleSheet.absoluteFill, videoStyle]} pointerEvents="none">
          <HeroVideo
            play={play}
            onFirstFrame={() => {
              shown.value = withTiming(1, { duration: 260, easing: EASE, reduceMotion: N });
            }}
          />
        </Animated.View>
      ) : null}
      {/* Nessun bordo: il perimetro del video si scioglie nel bianco della pagina (REG-818). */}
      <LinearGradient colors={FADE_SOFT} locations={FADE_STOPS} style={s.fadeTop} pointerEvents="none" start={{ x: 0, y: 1 }} end={{ x: 0, y: 0 }} />
      <LinearGradient colors={FADE} locations={FADE_STOPS} style={s.fadeLeft} pointerEvents="none" start={{ x: 1, y: 0 }} end={{ x: 0, y: 0 }} />
      <LinearGradient colors={FADE} locations={FADE_STOPS} style={s.fadeRight} pointerEvents="none" start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
      <LinearGradient colors={FADE} locations={FADE_STOPS} style={s.fadeBottom} pointerEvents="none" />
    </View>
  );
}

/** Video della copertina (`expo-video` da SDK 55): muto, una volta, parte quando `play`. */
function HeroVideo({ play, onFirstFrame }: { play: boolean; onFirstFrame: () => void }) {
  const player = useVideoPlayer(HERO_VIDEO, (p) => {
    p.muted = true;
    p.loop = false;
  });
  useEffect(() => {
    if (play) player.play();
  }, [play, player]);
  return (
    <VideoView
      player={player}
      style={s.heroMedia}
      contentFit="cover"
      nativeControls={false}
      allowsPictureInPicture={false}
      onFirstFrameRender={onFirstFrame}
    />
  );
}

function Initials({ name, color }: { name: string; color: string | null }) {
  return (
    <View style={[s.face, { backgroundColor: color ?? V2.ink }]}>
      <Text style={s.initials}>{initialsOf(name)}</Text>
    </View>
  );
}

export function SignupSchoolStep() {
  const { height: winH } = useWindowDimensions();
  const { next, back } = useSignup();
  const { school } = useSignupSchool();
  const [logoFailed, setLogoFailed] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);

  const logoUrl = !logoFailed ? school?.company.logoUrl ?? null : null;
  // Risposta vecchia del server (senza `instructor`): resta il nome, senza foto.
  const instructor =
    school?.instructor ?? (school?.instructorName ? { name: school.instructorName, photoUrl: null, color: null } : null);
  const companyName = school?.company.name ?? 'La tua autoscuola';

  const title = instructor ? instructor.name : companyName;
  const detail = instructor
    ? `Il tuo istruttore · ${companyName}`
    : school?.locationName
      ? `Sede di ${school.locationName}`
      : 'È la tua autoscuola?';

  useFlowChrome({
    cta: instructor ? 'Sì, è il mio istruttore' : 'Sì, è la mia autoscuola',
    onCta: () => next(),
    below: <BelowLink text={instructor ? 'Non è il tuo istruttore?' : 'Non è lei?'} action="Ho un altro codice" onPress={back} testID="signup-change-code" />,
    belowKey: instructor ? 'instructor' : 'school',
  });

  const heroH = Math.round(winH * HERO_RATIO);

  const heroIn = useEnter(ENTER.hero);
  const tileIn = useEnter(ENTER.tile);
  const chipIn = useEnter(ENTER.chip);
  const titleIn = useEnter(ENTER.title);
  const detailIn = useEnter(ENTER.detail);

  const logo = logoUrl ? (
    <FadeImage source={{ uri: logoUrl }} style={s.logo} resizeMode="contain" onError={() => setLogoFailed(true)} />
  ) : null;

  return (
    <View style={s.root}>
      <Animated.View style={heroIn}>
        <Hero height={heroH} />
      </Animated.View>

      <Animated.View style={[s.tileWrap, tileIn]}>
        {instructor ? (
          <View style={s.person}>
            <View style={[s.faceRing, V2_SHADOW.card]}>
              {instructor.photoUrl && !photoFailed ? (
                <FadeImage
                  source={{ uri: instructor.photoUrl }}
                  style={s.face}
                  resizeMode="cover"
                  onError={() => setPhotoFailed(true)}
                />
              ) : (
                <Initials name={instructor.name} color={instructor.color} />
              )}
            </View>
            {logo ? (
              <Animated.View style={[s.logoChip, V2_SHADOW.card, chipIn]}>
                {React.cloneElement(logo, { style: s.logoSmall })}
              </Animated.View>
            ) : null}
          </View>
        ) : (
          // Il riquadro bianco con l'ombra solo per il logo; l'edificio 3D sta sul fondo (niente box nel box, 16/12/2026).
          logo ? <View style={[s.tile, V2_SHADOW.card]}>{logo}</View> : <View style={s.tileBare}><Icon3D source={VITA_ART.edificio} size={ab(96)} /></View>
        )}
      </Animated.View>

      <View style={s.texts}>
        <Animated.Text style={[s.title, titleIn]} numberOfLines={3} testID="signup-school-name">
          {title}
        </Animated.Text>
        <Animated.Text style={[s.detail, detailIn]} numberOfLines={2}>
          {detail}
        </Animated.Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  hero: {
    width: '100%',
    backgroundColor: V2.bg,
    overflow: 'hidden',
  },
  fadeTop: { position: 'absolute', left: 0, right: 0, top: 0, height: '22%' },
  fadeBottom: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '46%' },
  fadeLeft: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '20%' },
  fadeRight: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '20%' },
  // Dimensioni esplicite: con il solo absoluteFill l'immagine del bundle restava a grandezza naturale.
  heroMedia: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  // Nella zona sfumata in fondo alla fascia: metà sopra, metà sotto.
  tileWrap: { alignItems: 'center', marginTop: -TILE / 2 },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: V2_RADIUS_HERO,
    backgroundColor: V2.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileBare: { width: TILE, height: TILE, alignItems: 'center', justifyContent: 'center' },
  logo: { width: TILE - ab(32), height: TILE - ab(32), borderRadius: ab(12) },
  person: { width: TILE, height: TILE },
  faceRing: {
    width: TILE,
    height: TILE,
    borderRadius: TILE / 2,
    backgroundColor: V2.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  face: { width: TILE - 8, height: TILE - 8, borderRadius: (TILE - 8) / 2, alignItems: 'center', justifyContent: 'center' },
  initials: { ...V2_TYPE.title, fontSize: ab(36), lineHeight: ab(42), color: '#FFFFFF' },
  logoChip: {
    position: 'absolute',
    right: -ab(8),
    bottom: -ab(4),
    width: ab(48),
    height: ab(48),
    borderRadius: ab(12),
    backgroundColor: V2.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoSmall: { width: ab(34), height: ab(34), borderRadius: ab(8) },
  texts: { paddingHorizontal: ab(24), marginTop: ab(24), alignItems: 'center' },
  title: { ...V2_TYPE.title, textAlign: 'center' },
  detail: { ...V2_TYPE.callout, marginTop: ab(8), textAlign: 'center' },
});
