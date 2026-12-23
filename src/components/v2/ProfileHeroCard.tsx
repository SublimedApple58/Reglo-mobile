import { Link } from 'expo-router';
import { Platform } from 'react-native';
import React from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
import { V2, V2_GUTTER, V2_RADIUS_HERO, V2_SHADOW, V2_TYPE, ab } from '../../theme/v2';
import { PressableScale } from './PressableScale';
import { Bone, SkeletonPulse } from './Skeleton';

/** `value: null` = dato in arrivo: osso della misura del numero (mai rotelle). */

/**
 * Misure prese come RAPPORTI sulla card di Airbnb (`airbnb-profilo`, px a 3x:
 * card 1025 × 682, volto 308, colonna del volto 646, distintivo 95) e
 * riportate sulla nostra card, arrotondando per difetto al mezzo punto: così
 * volto e distintivo occupano la stessa parte della card qualunque sia lo
 * schermo (Tiziano 12/12: «sembra più grande», era la cattura più larga).
 */
const floorHalf = (n: number) => Math.floor(n * 2) / 2;
const CARD_W = Math.min(Dimensions.get('window').width, 430) - V2_GUTTER * 2;
/** Volto: 308 / 1025 della larghezza della card. */
export const HERO_FACE = floorHalf(CARD_W * (308 / 1025));
/** Distintivo sul volto (cambia foto): 95 / 308 del volto. */
export const HERO_BADGE = floorHalf(HERO_FACE * (95 / 308));
/** Colonna del volto: 646 / 1025 della larghezza della card. */
export const HERO_WHO_W = floorHalf(CARD_W * (646 / 1025));
export type HeroStat = { value: string | null; label: string };

/**
 * Card protagonista del Profilo di Airbnb (`airbnb-profilo`), misurata col
 * righello (12/12/2026, «misure Airbnb 1:1, mai più grandi»): a 390 pt la card
 * è alta 227 e larga 342; colonna del volto larga 215 col volto 102 al centro,
 * 34 dal bordo alto; nome 25/700 a 16 sotto il volto; riga grigia 12; colonna
 * dei numeri da 215 a 24 dal bordo destro, numeri 21/700, etichette 12/500,
 * passo 62 con un filo `#DDDDDD`; tutto centrato in verticale. Ogni misura
 * passa da `ab()` (scala alla larghezza, mai per eccesso). `onStatsPress` rende
 * toccabile la colonna dei numeri. Con `statsHref` su iOS si apre con lo zoom
 * nativo (sorgente = la colonna, piatta dentro la card: l'ombra della card resta
 * ferma, provato 12/12/2026); Android e senza `statsHref`: push nativo.
 */
export function ProfileHeroCard({
  face,
  name,
  subtitle,
  stats,
  info,
  onStatsPress,
  statsHref,
  statsLabel,
  testID,
}: {
  face: React.ReactNode;
  name: string;
  subtitle?: string | null;
  stats?: HeroStat[] | null;
  /**
   * Senza numeri, a destra i dati della persona (Tiziano 23/12/2026: «solo foto e nome è troppo scarna»): stesso
   * passo e stessi fili dei numeri, valore 15/400 nero e sotto l'etichetta 12 grigia («Email»). Sola lettura.
   */
  info?: { value: string; label: string }[] | null;
  onStatsPress?: () => void;
  /** iOS: apre il dettaglio dei numeri con lo zoom nativo (sorgente = colonna dei numeri). */
  statsHref?: string;
  statsLabel?: string;
  testID?: string;
}) {
  const statList = stats?.length ? (
    <View style={s.stats}>
      {stats.map((st, i) => (
        <View key={st.label} style={[s.stat, i > 0 && s.statLine]}>
          {st.value === null ? (
            <SkeletonPulse>
              <Bone w={64} h={22} r={6} style={s.statBone} />
            </SkeletonPulse>
          ) : (
            <Text style={s.statValue} numberOfLines={1}>
              {st.value}
            </Text>
          )}
          <Text style={s.statLabel} numberOfLines={1}>
            {st.label}
          </Text>
        </View>
      ))}
    </View>
  ) : null;
  const infoList =
    !statList && info?.length ? (
      <View style={s.statsWrap}>
        {info.map((it, i) => (
          <View key={it.label} style={[s.stat, i > 0 && s.statLine]}>
            <Text style={s.infoValue} numberOfLines={1} ellipsizeMode="middle">
              {it.value}
            </Text>
            <Text style={s.infoLabel} numberOfLines={1}>
              {it.label}
            </Text>
          </View>
        ))}
      </View>
    ) : null;
  return (
    <View style={[s.card, V2_SHADOW.card]} testID={testID}>
      <View style={[s.who, !statList && !infoList && s.whoAlone]}>
        {face}
        <Text style={s.name} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {name}
        </Text>
        {subtitle ? (
          <Text style={s.sub} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {statList && statsHref && Platform.OS === 'ios' ? (
        <Link href={statsHref as never} asChild>
          <PressableScale accessibilityRole="button" accessibilityLabel={statsLabel} style={s.statsWrap} testID={testID ? `${testID}-stats` : undefined}>
            <Link.AppleZoom>
              <View collapsable={false} style={{ backgroundColor: V2.bg }}>{statList}</View>
            </Link.AppleZoom>
          </PressableScale>
        </Link>
      ) : statList && onStatsPress ? (
        <PressableScale onPress={onStatsPress} accessibilityRole="button" accessibilityLabel={statsLabel} style={s.statsWrap} testID={testID ? `${testID}-stats` : undefined}>
          {statList}
        </PressableScale>
      ) : statList ? (
        <View style={s.statsWrap}>{statList}</View>
      ) : (
        infoList
      )}
    </View>
  );
}

// Le misure in pt sono quelle di Airbnb a 390 (px / 3), poi `ab()`. I margini
// del testo compensano lo spazio sopra le maiuscole e sotto la linea di base
// di Figtree (ascendente 0,95, discendente 0,25), così le distanze VISIBILI
// sono quelle misurate: volto → maiuscole del nome 16, linee di base nome →
// riga grigia 19, linea di base → bordo 36; nei numeri: filo → maiuscole 15,
// linee di base numero → etichetta 17, etichetta → filo 15.
const s = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: V2.bg,
    borderRadius: V2_RADIUS_HERO,
  },
  who: { width: HERO_WHO_W, alignItems: 'center', paddingTop: ab(34), paddingBottom: ab(34) },
  whoAlone: { width: undefined, flex: 1 },
  name: { ...V2_TYPE.heroName, textAlign: 'center', marginTop: ab(10), paddingHorizontal: ab(12) },
  sub: { ...V2_TYPE.footnote, fontSize: ab(12), lineHeight: ab(16), letterSpacing: -0.1, textAlign: 'center', marginTop: ab(1), paddingHorizontal: ab(12) },
  statsWrap: { flex: 1, paddingRight: ab(24) },
  stats: {},
  stat: { paddingTop: ab(10), paddingBottom: ab(11) },
  statLine: { borderTopWidth: 1, borderTopColor: V2.lineStrong },
  statValue: { ...V2_TYPE.stat },
  statBone: { marginVertical: 2 },
  statLabel: { ...V2_TYPE.statLabel },
  infoValue: { ...V2_TYPE.body, fontSize: 15, lineHeight: 20 },
  infoLabel: { ...V2_TYPE.statLabel, color: V2.ink2 },
});
