import React, { useEffect, useMemo } from 'react';
import { ImageSourcePropType, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { Icon3D } from '../clay';
import { CLAY } from '../../theme/clay';
import { MORALE_ART } from '../../theme/moraleArt';
import { VITA_ART } from '../../theme/vitaArt';

/**
 * Flusso unico (10/12/2026) — i momenti di festa della registrazione: il
 * benvenuto («Eccoti, Sara») e il finale («Fatto, Sara»). Richiesta di
 * Tiziano: qui l'app è viva e giocosa (icone 3D calde, coriandoli una volta
 * sola), mentre i passi seri restano sobri. Niente rimbalzi: tutto entra in
 * dissolvenza e scala corta, e «Riduci movimento» non spegne niente.
 *
 * Ordine di Tiziano del 10/12: l'auto 3D rossa con la «L» qui NON si usa (sta
 * solo dove si parla di veicoli). Il protagonista è la tessera (benvenuto) o
 * il fascicolo (rientro, chiusure), con le icone calde attorno.
 */

const EASE = Easing.bezier(0.22, 1, 0.36, 1);
const NEVER = ReduceMotion.Never;

/** I colori caldi delle icone 3D (certificato rosso, stella e trofeo arancio, spunta verde). */
const CONFETTI = ['#F59E0B', '#EF5B3C', '#FACC15', '#35B36B', '#F59E0B', '#EF5B3C', '#F7B955'];

/** Numeri uguali a ogni apertura (niente salti fra un render e l'altro). */
const seeded = (seed: number) => {
  let x = seed;
  return () => {
    x = (x * 16807) % 2147483647;
    return (x - 1) / 2147483646;
  };
};

type Piece = { x: number; delay: number; fall: number; drift: number; spin: number; w: number; h: number; color: string; round: boolean };

function ConfettiPiece({ piece, progress, height }: { piece: Piece; progress: SharedValue<number>; height: number }) {
  const style = useAnimatedStyle(() => {
    // Ogni pezzo parte un filo dopo e cade a velocità sua.
    const t = Math.min(Math.max((progress.value - piece.delay) / (1 - piece.delay), 0), 1);
    return {
      opacity: t <= 0 ? 0 : t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25,
      transform: [
        { translateX: piece.drift * t },
        { translateY: -24 + height * piece.fall * t },
        { rotate: `${piece.spin * t}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        s.piece,
        { left: piece.x, width: piece.w, height: piece.h, backgroundColor: piece.color, borderRadius: piece.round ? piece.w / 2 : 2 },
        style,
      ]}
    />
  );
}

/** Coriandoli: una caduta sola, poi spariscono. Non intercettano i tocchi. */
export function Confetti({ count = 34, delayMs = 120, colors = CONFETTI }: { count?: number; delayMs?: number; colors?: readonly string[] }) {
  const { width, height } = useWindowDimensions();
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = 0;
    progress.value = withDelay(delayMs, withTiming(1, { duration: 2200, easing: Easing.out(Easing.quad), reduceMotion: NEVER }));
  }, [progress, delayMs]);
  const pieces = useMemo<Piece[]>(() => {
    const rnd = seeded(count * 7919 + 13);
    return Array.from({ length: count }, (_, i) => {
      const round = rnd() < 0.3;
      const w = round ? 7 + rnd() * 3 : 6 + rnd() * 4;
      return {
        x: rnd() * (width - 12),
        delay: rnd() * 0.32,
        fall: 0.5 + rnd() * 0.42,
        drift: (rnd() - 0.5) * 90,
        spin: (rnd() - 0.5) * 720,
        w,
        h: round ? w : 10 + rnd() * 8,
        color: colors[i % colors.length],
        round,
      };
    });
  }, [count, width, colors]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="confetti">
      {pieces.map((piece, i) => (
        <ConfettiPiece key={i} piece={piece} progress={progress} height={height} />
      ))}
    </View>
  );
}

/** Un'icona che entra: dissolvenza e scala corta, senza rimbalzo. */
export function Pop({
  delay,
  from = 0.86,
  duration = 300,
  style,
  children,
}: {
  delay: number;
  from?: number;
  duration?: number;
  style?: object;
  children: React.ReactNode;
}) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withTiming(1, { duration, easing: EASE, reduceMotion: NEVER }));
  }, [p, delay, duration]);
  const anim = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ scale: from + (1 - from) * p.value }] }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}

/** Una riga che sale di poco in dissolvenza. */
export function Rise({ delay, children }: { delay: number; children: React.ReactNode }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withTiming(1, { duration: 280, easing: EASE, reduceMotion: NEVER }));
  }, [p, delay]);
  const anim = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateY: 8 * (1 - p.value) }] }));
  return <Animated.View style={anim}>{children}</Animated.View>;
}

const STAGE = 260;

/** L'icona protagonista con le compagne attorno. */
function Stage({
  hero,
  heroSize,
  heroWidth,
  around,
}: {
  hero: ImageSourcePropType;
  heroSize: number;
  heroWidth?: number;
  around: { source: ImageSourcePropType; size: number; left: number; top: number; rotate: string; delay: number }[];
}) {
  return (
    <View style={s.stage}>
      {around.map((a, i) => (
        <View key={i} style={[s.around, { left: a.left, top: a.top, transform: [{ rotate: a.rotate }] }]}>
          <Pop delay={a.delay}>
            <Icon3D source={a.source} size={a.size} />
          </Pop>
        </View>
      ))}
      <Pop delay={60} from={0.82} duration={320}>
        <Icon3D source={hero} size={heroSize} width={heroWidth} />
      </Pop>
    </View>
  );
}

/**
 * «Rieccoti, Sara»: il rientro di chi aveva lasciato a metà. Il fascicolo al
 * centro con l'orologio, la stella e la tessera attorno, senza coriandoli: non è un
 * traguardo, è un «bentornato». Richiesta di Tiziano del 10/12: non asettico.
 */
export function ResumeMoment({ title, line }: { title: string; line?: string | null }) {
  return (
    <View style={s.moment} testID="enrollment-resume-moment">
      <Stage
        hero={VITA_ART.cartellina}
        heroSize={150}
        around={[
          { source: VITA_ART.orologio, size: 60, left: 4, top: 14, rotate: '-10deg', delay: 240 },
          { source: VITA_ART.stella, size: 54, left: STAGE - 62, top: 6, rotate: '12deg', delay: 320 },
          { source: VITA_ART.tessera, size: 56, left: STAGE - 62, top: STAGE - 84, rotate: '-6deg', delay: 400 },
        ]}
      />
      <Rise delay={220}>
        <Text style={s.title}>{title}</Text>
      </Rise>
      {line ? (
        <Rise delay={300}>
          <Text style={s.line} lineBreakStrategyIOS="push-out">
            {line}
          </Text>
        </Rise>
      ) : null}
    </View>
  );
}

/** «Eccoti, Sara»: la tua tessera al centro (lo stesso «Ciao Sara» del primo accesso) e quello che si prepara attorno. */
export function WelcomeMoment({ name, line }: { name?: string | null; line: string }) {
  return (
    <View style={s.moment} testID="enrollment-welcome">
      <Stage
        hero={VITA_ART.tessera}
        heroSize={150}
        around={[
          { source: VITA_ART.stella, size: 56, left: 4, top: 10, rotate: '-12deg', delay: 260 },
          { source: VITA_ART.cartellina, size: 58, left: STAGE - 62, top: 2, rotate: '10deg', delay: 340 },
          { source: VITA_ART.certificato, size: 52, left: STAGE - 58, top: STAGE - 78, rotate: '-6deg', delay: 420 },
        ]}
      />
      <Rise delay={240}>
        <Text style={s.title}>{name ? `Eccoti, ${name}` : 'Eccoti'}</Text>
      </Rise>
      <Rise delay={320}>
        <Text style={s.line} lineBreakStrategyIOS="push-out">
          {line}
        </Text>
      </Rise>
    </View>
  );
}

/** «Fatto, Sara»: il trofeo, le stelle e i coriandoli. */
export function DoneMoment({ title, line }: { title: string; line: string }) {
  return (
    <View style={s.moment} testID="dossier-done">
      <Stage
        hero={MORALE_ART.trofeo}
        heroSize={164}
        around={[
          { source: VITA_ART.stella, size: 54, left: 14, top: 26, rotate: '-14deg', delay: 280 },
          { source: VITA_ART.stella, size: 40, left: STAGE - 66, top: 8, rotate: '12deg', delay: 360 },
          { source: VITA_ART.cartellina, size: 58, left: STAGE - 70, top: STAGE - 92, rotate: '8deg', delay: 440 },
        ]}
      />
      <Rise delay={240}>
        <Text style={s.title}>{title}</Text>
      </Rise>
      <Rise delay={320}>
        <Text style={s.line} lineBreakStrategyIOS="push-out">
          {line}
        </Text>
      </Rise>
    </View>
  );
}

/** Chiusura senza festa («Inviato», «Sistemato», «A posto così»): il fascicolo e due righe. */
export function CalmMoment({ title, line, art }: { title: string; line?: string | null; art?: ImageSourcePropType }) {
  return (
    <View style={s.moment} testID="enrollment-calm">
      <Pop delay={40} from={0.9}>
        <Icon3D source={art ?? VITA_ART.cartellina} size={112} />
      </Pop>
      <Rise delay={200}>
        <Text style={[s.title, s.calmTitle]}>{title}</Text>
      </Rise>
      {line ? (
        <Rise delay={280}>
          <Text style={s.line}>{line}</Text>
        </Rise>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  piece: { position: 'absolute', top: 0 },
  moment: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingBottom: 24 },
  stage: { width: STAGE, height: STAGE, alignItems: 'center', justifyContent: 'center' },
  around: { position: 'absolute' },
  title: { fontSize: 34, lineHeight: 40, fontWeight: '600', color: CLAY.ink, letterSpacing: -1, textAlign: 'center', marginTop: 8 },
  calmTitle: { marginTop: 22, fontSize: 30, lineHeight: 36, letterSpacing: -0.8 },
  line: { fontSize: 17, lineHeight: 24, color: CLAY.ink3, textAlign: 'center', marginTop: 10, letterSpacing: -0.2 },
});
