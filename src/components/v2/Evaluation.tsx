import React, { memo, useEffect } from 'react';
import { Image, ImageSourcePropType, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { V2, V2_EASE, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import { scoreWord } from '../../utils/studentLessons';

/**
 * Valutazione v2 (piano 012, 16/12/2026, dopo il no di Tiziano alla stella 3D e alla card bordata): UN solo
 * modo di mostrare un pagellino, nella guida fatta, nel «Come stai andando» dell'allievo e nel foglio
 * «Pagellino» dell'istruttore. Modello: le recensioni di un annuncio Airbnb.
 *
 * Testa (`EvaluationHero`): il risultato in cifre GRANDE al centro («3,6», 70/78 600), sotto il risultato in
 * parole 26/32 600 e una riga grigia 16/22. Niente icone, niente card: sta sul fondo bianco.
 * Voci (`EvaluationRow`): nome 16/400 a sinistra, valore 16/400 a destra (nero se c'è da lavorare, grigio se
 * «Bene»), sotto la barra sottile di Airbnb (4 pt, #222 su binario #EBEBEB); filo sottile fra una voce e
 * l'altra. La data sta una volta sola sotto il titolo; sulla voce resta solo «Prima 3/5» quando il voto è cambiato.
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
  artGap,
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
  /** Distanza fra il riquadro dell'icona e il titolo (default 20): l'icona ha margini trasparenti diversi. */
  artGap?: number;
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
      <Text style={[card ? s.titleCard : s.title, artGap != null && { marginTop: artGap }]} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={card ? s.subCard : s.sub}>{subtitle}</Text> : null}
    </View>
  );
}

/**
 * Media dei voti come la dice Airbnb («4,6»): una cifra decimale con la virgola, sulla scala della prima voce
 * (le voci con scala diversa vengono riportate a quella). `null` se non ci sono voti.
 */
export function evaluationAverage(items: Array<{ score: number; scaleMax: number }>) {
  const scored = items.filter((i) => i.scaleMax > 0);
  if (!scored.length) return null;
  const max = scored[0].scaleMax;
  const avg = scored.reduce((sum, i) => sum + (i.score / i.scaleMax) * max, 0) / scored.length;
  return { value: formatScore(avg), max };
}

/** 3.64 → «3,6»; sempre una cifra decimale, come Airbnb («5,0»). */
export const formatScore = (n: number) => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');

/**
 * La testa della valutazione (piano 012, 16/12/2026): come le recensioni di un annuncio Airbnb. Il risultato
 * GRANDE al centro («3,6», 600 mai 700), sotto il risultato in parole («Bene in 3 voci su 5») e una riga grigia.
 * Niente icona 3D, niente card intorno: sta sul fondo del foglio.
 */
export function EvaluationHero({
  score,
  title,
  subtitle,
  style,
}: {
  /** Il risultato in cifre, già scritto («3,6»); senza, solo titolo e riga. */
  score?: string | null;
  title: string;
  subtitle?: string | null;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[s.score, style]} accessible accessibilityLabel={[score, title, subtitle].filter(Boolean).join('. ')}>
      {score ? <Text style={s.scoreNum}>{score}</Text> : null}
      <Text style={[s.scoreTitle, !score && s.scoreTitleAlone]} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={s.scoreSub}>{subtitle.charAt(0).toUpperCase() + subtitle.slice(1)}</Text> : null}
    </View>
  );
}

/** Barra del voto: si riempie entrando (solo transform, 420 ms `V2_EASE`, senza rimbalzo). */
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
      <Meter ratio={scaleMax > 0 ? Math.min(1, score / scaleMax) : 0} delay={160 + index * 50} />
      {before ? <Text style={s.before}>{before}</Text> : null}
    </View>
  );
});

// Airbnb (barre della «Valutazione complessiva»): 4 pt, riempimento #222 su binario chiaro, capi tondi.
const BAR = 4;

const s = StyleSheet.create({
  // Misure dalle recensioni di Airbnb (390 pt): cifre alte ~51 pt, titolo con maiuscole ~19 pt, riga grigia sotto.
  score: { alignItems: 'center', paddingTop: ab(8), paddingBottom: ab(4) },
  scoreNum: {
    fontFamily: V2_FONT.semibold,
    fontSize: ab(70),
    lineHeight: ab(78),
    letterSpacing: -2.4,
    color: V2.ink,
    textAlign: 'center',
  },
  scoreTitle: {
    fontFamily: V2_FONT.semibold,
    fontSize: ab(26),
    lineHeight: ab(32),
    letterSpacing: -0.6,
    color: V2.ink,
    textAlign: 'center',
    marginTop: ab(26),
  },
  scoreTitleAlone: { marginTop: 0 },
  scoreSub: { ...V2_TYPE.callout, textAlign: 'center', marginTop: ab(10), paddingHorizontal: ab(12) },
  // SheetHero (fogli protagonisti con icona 3D: invito Road, guida appena finita).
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
  // Valore 16/400 come le righe di dettaglio: nero se c'è da lavorare, grigio se «Bene». Mai grassetto.
  word: { ...V2_TYPE.body, lineHeight: ab(22), color: V2.ink2 },
  wordTodo: { color: V2.ink },
  track: { height: BAR, borderRadius: BAR / 2, backgroundColor: V2.line, overflow: 'hidden', marginTop: ab(12) },
  fill: { height: BAR, width: '100%', borderRadius: BAR / 2, transformOrigin: 'left', backgroundColor: V2.ink },
  before: { ...V2_TYPE.meta, marginTop: ab(10) },
});
