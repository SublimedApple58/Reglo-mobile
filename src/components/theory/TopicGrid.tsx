import React, { memo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Bone, SkText } from '../v2';
import { V2_GUTTER, ab } from '../../theme/v2';
import type { TheoryTopicSummary } from '../../types/regloApi';
import { TopicCard } from './TopicCard';
import { topicQuestionsLine } from './theoryText';

const GAP_X = ab(12);
const GAP_Y = ab(24);

/** Larghezza di una card della griglia a due colonne (pagina larga meno i margini). */
export function useTopicGridWidth(): number {
  const { width } = useWindowDimensions();
  return Math.floor((width - V2_GUTTER * 2 - GAP_X) / 2);
}

/**
 * «Studia» dell'argomento (piano 025, variante col selettore scelta da Tiziano): i temi in griglia a due colonne di
 * card piatte quadrate, come «Mostra tutti» di Airbnb. Ogni card si apre con lo zoom nella lezione.
 */
export const TopicGrid = memo(function TopicGrid({ chapter, topics }: { chapter: number; topics: TheoryTopicSummary[] }) {
  const w = useTopicGridWidth();
  return (
    <View style={s.grid}>
      {topics.map((t) => (
        <TopicCard
          key={t.id}
          chapter={chapter}
          slug={t.slug}
          title={t.title}
          line={topicQuestionsLine(t.questionCount, t.progress?.attemptedCount)}
          media={t.coverMedia}
          w={w}
        />
      ))}
    </View>
  );
});

/** Ossi della griglia: stesse misure delle card (foto quadrata, due righe di titolo, riga grigia). */
export function TopicGridBones({ n = 4 }: { n?: number }) {
  const w = useTopicGridWidth();
  return (
    <View style={s.grid}>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ width: w }}>
          <Bone w={w} h={w} r={ab(16)} />
          <SkText w="85%" line={ab(18)} h={ab(12)} style={{ marginTop: ab(8) }} />
          <SkText w="55%" line={ab(17)} h={ab(11)} />
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP_X, rowGap: GAP_Y },
});
