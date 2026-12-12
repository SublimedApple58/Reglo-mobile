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
import { ClayButton, Icon3D } from '../../components/clay';
import { FadeImage } from '../../components/FadeImage';
import { initialsOf } from '../../road/format';
import { CLAY, CLAY_SHADOW } from '../../theme/clay';
import { VITA_ART } from '../../theme/vitaArt';
import { useFlowChrome } from '../../flow';
import { useSignup, useSignupSchool } from './SignupContext';
import { BelowLink } from './SignupSteps';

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
const HERO_RATIO_WARM = 0.48;
const TILE = 124;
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

function Hero({ height, warm }: { height: number; warm?: boolean }) {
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
      {/* Piano 008, tavola 1: col percorso caldo la strada è «un filo più calda» (velo beige in moltiplica). */}
      {warm ? <View style={s.warmTint} pointerEvents="none" /> : null}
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
    <View style={[s.face, { backgroundColor: color ?? CLAY.ink }]}>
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

  // Piano 008, tavola 1 (solo col modulo Gestionale): «Sì, è la mia» e un bottone
  // secondario vero «Ho un altro codice»; sotto il nome la domanda in una riga a sé.
  const warm = school?.gestionale === true;
  const warmDetail = instructor
    ? `Il tuo istruttore · ${companyName}`
    : school?.locationName
      ? `Sede di ${school.locationName}`
      : null;
  const question = instructor ? 'È il tuo istruttore?' : 'È la tua autoscuola?';

  useFlowChrome({
    cta: warm ? (instructor ? 'Sì, è il mio' : 'Sì, è la mia') : 'Sì, continua',
    onCta: () => next(),
    below: warm ? (
      <View style={s.secondary}>
        <ClayButton variant="secondary" title="Ho un altro codice" onPress={back} testID="signup-change-code" />
      </View>
    ) : (
      <BelowLink
        text={instructor ? 'Non è il tuo istruttore?' : 'Non è lei?'}
        action="Cambia codice"
        onPress={back}
        testID="signup-change-code"
      />
    ),
    belowKey: `${warm ? 'warm-' : ''}${instructor ? 'instructor' : 'school'}`,
  });

  // Piano 008: la copertina dell'anteprima è un filo più alta (420 su 874).
  const heroH = Math.round(winH * (warm ? HERO_RATIO_WARM : HERO_RATIO));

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
        <Hero height={heroH} warm={warm} />
      </Animated.View>

      <Animated.View style={[s.tileWrap, tileIn]}>
        {instructor ? (
          <View style={s.person}>
            <View style={[s.faceRing, CLAY_SHADOW.raise]}>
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
              <Animated.View style={[s.logoChip, CLAY_SHADOW.raise, chipIn]}>
                {React.cloneElement(logo, { style: s.logoSmall })}
              </Animated.View>
            ) : null}
          </View>
        ) : (
          <View style={[s.tile, CLAY_SHADOW.raise]}>{logo ?? <Icon3D source={VITA_ART.edificio} size={72} />}</View>
        )}
      </Animated.View>

      <View style={[s.texts, warm && s.textsWarm]}>
        <Animated.Text style={[s.title, warm && s.titleWarm, titleIn]} numberOfLines={3} testID="signup-school-name">
          {title}
        </Animated.Text>
        {warm ? (
          <Animated.View style={detailIn}>
            {warmDetail ? (
              <Text style={[s.detail, s.detailWarm]} numberOfLines={2}>
                {warmDetail}
              </Text>
            ) : null}
            <Text style={s.question}>{question}</Text>
          </Animated.View>
        ) : (
          <Animated.Text style={[s.detail, detailIn]} numberOfLines={2}>
            {detail}
          </Animated.Text>
        )}
      </View>

    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: CLAY.bg },
  hero: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  fadeTop: { position: 'absolute', left: 0, right: 0, top: 0, height: '22%' },
  fadeBottom: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '46%' },
  fadeLeft: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '20%' },
  fadeRight: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '20%' },
  // Dimensioni esplicite: con il solo absoluteFill l'immagine del bundle restava a grandezza naturale.
  heroMedia: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  warmTint: { ...StyleSheet.absoluteFillObject, backgroundColor: '#FFF5E1', mixBlendMode: 'multiply' },
  // Nella zona sfumata in fondo alla fascia: metà sopra, metà sotto.
  tileWrap: { alignItems: 'center', marginTop: -TILE / 2 },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: 36,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: { width: 90, height: 90, borderRadius: 18 },
  person: { width: TILE, height: TILE },
  faceRing: {
    width: TILE,
    height: TILE,
    borderRadius: TILE / 2,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  face: { width: TILE - 10, height: TILE - 10, borderRadius: (TILE - 10) / 2, alignItems: 'center', justifyContent: 'center' },
  initials: { fontSize: 40, fontWeight: '600', color: '#FFFFFF', letterSpacing: -0.5 },
  logoChip: {
    position: 'absolute',
    right: -10,
    bottom: -6,
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoSmall: { width: 35, height: 35, borderRadius: 9 },
  texts: { paddingHorizontal: 28, marginTop: 26, alignItems: 'center' },
  textsWarm: { marginTop: 30 },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.8, textAlign: 'center' },
  detail: { fontSize: 16, lineHeight: 22, color: CLAY.ink3, marginTop: 8, textAlign: 'center' },
  // Tavola 1: titolo 36, indirizzo 17 e la domanda 500 17 a 22 pt.
  titleWarm: { fontSize: 36, lineHeight: 40, letterSpacing: -0.6 },
  detailWarm: { fontSize: 17, lineHeight: 24 },
  question: { fontSize: 17, lineHeight: 22, fontWeight: '500', color: CLAY.ink, marginTop: 22, textAlign: 'center' },
  secondary: { marginTop: 10 },
});
