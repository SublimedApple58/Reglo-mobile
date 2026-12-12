import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { V2, V2_RADIUS_HERO, V2_SHADOW, V2_TYPE } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import { PressableScale } from './PressableScale';
import { Bone, SkeletonPulse } from './Skeleton';

/** `value: null` = dato in arrivo: osso della misura del numero (mai rotelle). */
export type HeroStat = { value: string | null; label: string };

/**
 * Card protagonista del Profilo di Airbnb (§V2.0, `airbnb-profilo`): bianca,
 * raggio 24, ombra `card`. A sinistra il volto 104 (con il suo comando, es.
 * cambia foto), il nome 26 bold e una riga grigia 15; a destra fino a tre
 * numeri 22 bold con l'etichetta 13 sotto, separati da un filo `#DDDDDD`.
 * Senza numeri il volto e il nome stanno al centro. `onStatsPress` rende
 * toccabile la colonna dei numeri (push nativo, mai zoom).
 */
export function ProfileHeroCard({
  face,
  name,
  subtitle,
  stats,
  onStatsPress,
  statsLabel,
  testID,
}: {
  face: React.ReactNode;
  name: string;
  subtitle?: string | null;
  stats?: HeroStat[] | null;
  onStatsPress?: () => void;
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
  return (
    <View style={[s.card, V2_SHADOW.card]} testID={testID}>
      <View style={[s.who, !statList && s.whoAlone]}>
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
      {statList && onStatsPress ? (
        <PressableScale onPress={onStatsPress} accessibilityRole="button" accessibilityLabel={statsLabel} style={s.statsWrap} testID={testID ? `${testID}-stats` : undefined}>
          {statList}
        </PressableScale>
      ) : statList ? (
        <View style={s.statsWrap}>{statList}</View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  // Misure a 3x su `airbnb-profilo`: card 342, alta ~227, padding ~32 sopra.
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: V2.bg,
    borderRadius: V2_RADIUS_HERO,
    paddingVertical: 28,
    paddingHorizontal: 20,
    gap: 16,
  },
  who: { flex: 1.15, alignItems: 'center' },
  whoAlone: { flex: 1 },
  name: { ...V2_TYPE.title, textAlign: 'center', marginTop: 12 },
  sub: { ...V2_TYPE.callout, textAlign: 'center', marginTop: 2 },
  statsWrap: { flex: 1 },
  stats: {},
  stat: { paddingVertical: 12 },
  statLine: { borderTopWidth: 1, borderTopColor: V2.lineStrong },
  statValue: { ...V2_TYPE.stat },
  statBone: { marginVertical: 2 },
  statLabel: { fontFamily: V2_FONT.semibold, fontSize: 13, lineHeight: 17, letterSpacing: -0.1, color: V2.ink, marginTop: 2 },
});
