import React, { memo, useEffect } from 'react';
import { Image, ImageSourcePropType, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { V2, V2_EASE, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import { VITA_ART } from '../../theme/vitaArt';
import { scoreWord } from '../../utils/studentLessons';

/**
 * Valutazione v2 (piano 011, notte del 16/12/2026; secondo giro sulle misure
 * del foglio di Airbnb con la casetta): UN solo modo di mostrare un pagellino,
 * nella guida fatta e nel «Come stai andando» dell'allievo e nel foglio
 * «Pagellino» dell'istruttore.
 *
 * Testa: la stella 3D protagonista (~140 pt come la casetta), titolo grande
 * centrato che dice il risultato in parole (Airbnb: altezza delle maiuscole
 * 30 pt, interlinea 46 → Figtree 40/46, 600 come da regola fissa, mai 700),
 * riga grigia 18/24. Voci: nome a sinistra, parola del voto a destra (nera se
 * c'è da lavorare, grigia se «Bene»), barra sottile da 3 pt: lime (token
 * `V2.brand`) per «Bene», grigio scuro morbido per il resto; mai lime accanto
 * al nero. Righe come le liste di Airbnb: 20 sopra e sotto, filo fra una e
 * l'altra. Niente date ripetute sotto ogni voce: la data sta una volta sola
 * sotto il titolo; sulla voce resta solo «Prima 3/5» quando il voto è cambiato.
 */

/** «Bene in 2 voci su 4» / «Bene in tutte le voci» / «Tutte le voci da allenare». */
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
 * Testa protagonista di un foglio (piano 011): il foglio di Airbnb con la casetta 3D. Icona 3D centrata
 * (`artSize`, di norma 140 nel foglio), titolo grande centrato 40/46 600 (Airbnb: maiuscole 30 pt, interlinea
 * 46; mai 700), riga grigia 18/24. `card`: dentro una card a filo (icona 96, titolo 28/32, riga 15/20).
 */
export function SheetHero({
  art,
  lead,
  artSize,
  title,
  subtitle,
  size = 'sheet',
  style,
}: {
  /** L'icona 3D; in alternativa `lead` (es. il volto dell'allievo). */
  art?: ImageSourcePropType;
  lead?: React.ReactNode;
  /** Larghezza e altezza dell'icona (default 140 nel foglio, 96 nella card). */
  artSize?: { width: number; height: number };
  title: string;
  subtitle?: string | null;
  size?: 'sheet' | 'card';
  style?: StyleProp<ViewStyle>;
}) {
  const card = size === 'card';
  return (
    <View style={[s.hero, card && s.heroCard, style]}>
      {lead ??
        (art ? (
          <Image
            source={art}
            style={artSize ?? (card ? s.artCard : s.art)}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
            fadeDuration={0}
          />
        ) : null)}
      <Text style={card ? s.titleCard : s.title} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={card ? s.subCard : s.sub}>{subtitle}</Text> : null}
    </View>
  );
}

/** La testa della valutazione: `SheetHero` con la stella 3D. */
export function EvaluationHero(props: {
  title: string;
  subtitle?: string | null;
  size?: 'sheet' | 'card';
  style?: StyleProp<ViewStyle>;
}) {
  return <SheetHero art={VITA_ART.pagellinoHero} {...props} />;
}

/** Barra del voto: si riempie entrando (solo transform, 420 ms `V2_EASE`, senza rimbalzo). */
function Meter({ ratio, good, delay }: { ratio: number; good: boolean; delay: number }) {
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.value = withDelay(delay, withTiming(ratio, { duration: 420, easing: V2_EASE, reduceMotion: ReduceMotion.Never }));
  }, [fill, ratio, delay]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.max(0.0001, fill.value) }] }));
  return (
    <View style={s.track}>
      <Animated.View style={[s.fill, good ? s.fillGood : s.fillTodo, style]} />
    </View>
  );
}

/**
 * Una voce: nome a sinistra, parola del voto a destra, barra sotto. `before`:
 * il voto di prima SOLO se era diverso («Prima 3/5, il 7 dic»). `showScore`
 * aggiunge «· 2/5» alla parola (istruttore). `last`: niente filo sotto.
 */
export const EvaluationRow = memo(function EvaluationRow({
  label,
  score,
  scaleMax,
  before,
  showScore,
  index = 0,
  last = false,
}: {
  label: string;
  score: number;
  scaleMax: number;
  before?: string | null;
  showScore?: boolean;
  index?: number;
  last?: boolean;
}) {
  const word = scoreWord(score, scaleMax);
  const good = word === 'Bene';
  const value = showScore ? `${word} · ${score}/${scaleMax}` : word;
  return (
    <View
      style={[s.row, !last && s.rowLine]}
      accessible
      accessibilityLabel={`${label}: ${word}, ${score} su ${scaleMax}${before ? `, ${before}` : ''}`}
    >
      <View style={s.head}>
        <Text style={s.label} numberOfLines={2}>
          {label}
        </Text>
        <Text style={[s.word, !good && s.wordTodo]}>{value}</Text>
      </View>
      <Meter ratio={scaleMax > 0 ? Math.min(1, score / scaleMax) : 0} good={good} delay={160 + index * 50} />
      {before ? <Text style={s.before}>{before}</Text> : null}
    </View>
  );
});

const BAR = 3;

const s = StyleSheet.create({
  // Aria come il foglio di Airbnb: icona staccata dalla testata, titolo vicino all'icona, riga grigia sotto.
  hero: { alignItems: 'center', paddingTop: ab(12), paddingBottom: ab(8) },
  heroCard: { paddingTop: 0, paddingBottom: 0 },
  art: { width: ab(140), height: ab(140) },
  artCard: { width: ab(96), height: ab(96) },
  title: {
    fontFamily: V2_FONT.semibold,
    fontSize: ab(40),
    lineHeight: ab(46),
    letterSpacing: -1.2,
    color: V2.ink,
    textAlign: 'center',
    marginTop: ab(20),
  },
  titleCard: {
    fontFamily: V2_FONT.semibold,
    fontSize: ab(28),
    lineHeight: ab(32),
    letterSpacing: -0.7,
    color: V2.ink,
    textAlign: 'center',
    marginTop: ab(14),
  },
  sub: { ...V2_TYPE.callout, fontSize: ab(18), lineHeight: ab(24), textAlign: 'center', marginTop: ab(14), paddingHorizontal: ab(12) },
  subCard: { ...V2_TYPE.callout, fontSize: ab(15), lineHeight: ab(20), textAlign: 'center', marginTop: ab(8) },
  row: { paddingVertical: ab(20) },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: V2.line },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: ab(12) },
  label: { ...V2_TYPE.body, lineHeight: ab(22), flex: 1 },
  word: { ...V2_TYPE.meta, fontSize: ab(15), lineHeight: ab(20) },
  wordTodo: { color: V2.ink, fontFamily: V2_FONT.medium },
  track: { height: BAR, borderRadius: BAR / 2, backgroundColor: V2.fill, overflow: 'hidden', marginTop: ab(14) },
  fill: { height: BAR, width: '100%', borderRadius: BAR / 2, transformOrigin: 'left' },
  // «Bene»: il brand un po' più scuro (`brandEdge`, dal token): il lime pieno sul binario grigio chiaro quasi spariva.
  // Solo riempimento, mai accanto al nero. Il resto: grigio scuro morbido.
  fillGood: { backgroundColor: V2.brandEdge },
  fillTodo: { backgroundColor: V2.ink2 },
  before: { ...V2_TYPE.meta, marginTop: ab(10) },
});
