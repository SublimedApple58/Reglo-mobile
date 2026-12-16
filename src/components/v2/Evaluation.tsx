import React, { memo, useEffect } from 'react';
import { Image, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { V2, V2_EASE, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import { VITA_ART } from '../../theme/vitaArt';
import { scoreWord } from '../../utils/studentLessons';

/**
 * Valutazione v2 (piano 011, notte del 16/12/2026): UN solo modo di mostrare un
 * pagellino, nella guida fatta e nel «Come stai andando» dell'allievo e nel
 * foglio «Pagellino» dell'istruttore. Modello: il foglio di Airbnb con l'icona
 * 3D protagonista (video della recensione): icona al centro, titolo grande
 * centrato che dice il risultato in parole, riga grigia; sotto le voci, ognuna
 * col nome, la parola del voto (nera se c'è da lavorare, grigia se va bene,
 * come «Molto facile» sotto le stelle) e una barra sottile nera su grigio che
 * si riempie entrando. Niente stelle, niente numeri grandi da decifrare.
 */

/** «Bene in 2 voci su 4» / «Bene in tutte le voci» / «Da rivedere in tutte le voci». */
export function evaluationHeadline(items: Array<{ score: number; scaleMax: number }>) {
  const good = items.filter((i) => scoreWord(i.score, i.scaleMax) === 'Bene').length;
  if (!items.length) return 'Nessun voto';
  if (good === items.length) return items.length === 1 ? 'Bene' : 'Bene in tutte le voci';
  if (good === 0) return items.length === 1 ? 'Da allenare' : 'Tutte le voci da allenare';
  return `Bene in ${good} ${good === 1 ? 'voce' : 'voci'} su ${items.length}`;
}

/** Le voci da allenare prima, poi le altre (a parità, l'ordine dell'autoscuola). */
export const weakestFirst = <T extends { score: number; scaleMax: number }>(items: T[]) =>
  [...items].sort((a, b) => a.score / a.scaleMax - b.score / b.scaleMax);

/**
 * Testa protagonista. `sheet`: in un foglio (icona 96, titolo 30/600);
 * `card`: dentro la card a filo di una pagina (icona 64, titolo 22/600).
 */
export function EvaluationHero({
  title,
  subtitle,
  size = 'sheet',
  style,
}: {
  title: string;
  subtitle?: string | null;
  size?: 'sheet' | 'card';
  style?: StyleProp<ViewStyle>;
}) {
  const card = size === 'card';
  return (
    <View style={[s.hero, style]}>
      <Image
        source={VITA_ART.pagellino}
        style={card ? s.artCard : s.art}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
        fadeDuration={0}
      />
      <Text style={card ? s.titleCard : s.title} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={card ? s.subCard : s.sub}>{subtitle}</Text> : null}
    </View>
  );
}

/** Barra del voto: si riempie entrando (solo transform, 280 ms, senza rimbalzo). */
function Meter({ ratio, delay }: { ratio: number; delay: number }) {
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.value = withDelay(delay, withTiming(ratio, { duration: 420, easing: V2_EASE, reduceMotion: ReduceMotion.Never }));
  }, [fill, ratio, delay]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.max(0.0001, fill.value) }] }));
  return (
    <View style={s.track}>
      <Animated.View style={[s.fill, style]} />
    </View>
  );
}

/**
 * Una voce: nome a sinistra, parola del voto a destra, barra sotto. `meta`:
 * la riga grigia sotto (data dell'ultimo voto, voto di prima). `score` mostra
 * anche «2/5» accanto alla parola (istruttore).
 */
export const EvaluationRow = memo(function EvaluationRow({
  label,
  score,
  scaleMax,
  meta,
  showScore,
  index = 0,
}: {
  label: string;
  score: number;
  scaleMax: number;
  meta?: string | null;
  showScore?: boolean;
  index?: number;
}) {
  const word = scoreWord(score, scaleMax);
  const todo = word !== 'Bene';
  const value = showScore ? `${word} · ${score}/${scaleMax}` : word;
  return (
    <View style={s.row} accessible accessibilityLabel={`${label}: ${word}, ${score} su ${scaleMax}${meta ? `, ${meta}` : ''}`}>
      <View style={s.head}>
        <Text style={s.label} numberOfLines={2}>
          {label}
        </Text>
        <Text style={[s.word, todo && s.wordTodo]}>{value}</Text>
      </View>
      <Meter ratio={scaleMax > 0 ? Math.min(1, score / scaleMax) : 0} delay={120 + index * 40} />
      {meta ? <Text style={s.meta}>{meta}</Text> : null}
    </View>
  );
});

const BAR = 4;

const s = StyleSheet.create({
  hero: { alignItems: 'center' },
  // Icona protagonista: come la casetta del foglio Airbnb (~100 pt).
  art: { width: ab(96), height: ab(96) },
  artCard: { width: ab(64), height: ab(64) },
  // Titolo grande centrato, interlinea stretta (Airbnb ~1,1); 600, mai 700.
  title: {
    fontFamily: V2_FONT.semibold,
    fontSize: ab(30),
    lineHeight: ab(34),
    letterSpacing: -0.6,
    color: V2.ink,
    textAlign: 'center',
    marginTop: ab(20),
  },
  titleCard: { ...V2_TYPE.title, fontSize: ab(22), lineHeight: ab(26), letterSpacing: -0.4, textAlign: 'center', marginTop: ab(14) },
  sub: { ...V2_TYPE.callout, lineHeight: ab(22), textAlign: 'center', marginTop: ab(10), paddingHorizontal: ab(8) },
  subCard: { ...V2_TYPE.meta, lineHeight: ab(20), textAlign: 'center', marginTop: ab(6) },
  row: { paddingVertical: ab(14) },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: ab(12) },
  label: { ...V2_TYPE.body, flex: 1 },
  word: { ...V2_TYPE.meta, fontSize: ab(15) },
  wordTodo: { color: V2.ink, fontFamily: V2_FONT.medium },
  track: { height: BAR, borderRadius: BAR / 2, backgroundColor: V2.line, overflow: 'hidden', marginTop: ab(10) },
  fill: { height: BAR, width: '100%', borderRadius: BAR / 2, backgroundColor: V2.ink, transformOrigin: 'left' },
  meta: { ...V2_TYPE.meta, marginTop: ab(8) },
});
