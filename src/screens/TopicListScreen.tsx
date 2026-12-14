import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { Bone, PushPage, RowCard, SkeletonPulse, StatBox } from '../components/v2';
import { V2, ab } from '../theme/v2';
import { regloApi } from '../services/regloApi';
import type { QuizChapterSchedeProgress } from '../types/regloApi';

/* eslint-disable @typescript-eslint/no-var-requires */
const CHAPTER_ICONS: Record<number, ReturnType<typeof require>> = {
  1: require('../../assets/icons/chapters/chapter-01.png'),
  2: require('../../assets/icons/chapters/chapter-02.png'),
  3: require('../../assets/icons/chapters/chapter-03.png'),
  4: require('../../assets/icons/chapters/chapter-04.png'),
  5: require('../../assets/icons/chapters/chapter-05.png'),
  6: require('../../assets/icons/chapters/chapter-06.png'),
  7: require('../../assets/icons/chapters/chapter-07.png'),
  8: require('../../assets/icons/chapters/chapter-08.png'),
  9: require('../../assets/icons/chapters/chapter-09.png'),
  10: require('../../assets/icons/chapters/chapter-10.png'),
  11: require('../../assets/icons/chapters/chapter-11.png'),
  12: require('../../assets/icons/chapters/chapter-12.png'),
  13: require('../../assets/icons/chapters/chapter-13.png'),
  14: require('../../assets/icons/chapters/chapter-14.png'),
  15: require('../../assets/icons/chapters/chapter-15.png'),
  16: require('../../assets/icons/chapters/chapter-16.png'),
  17: require('../../assets/icons/chapters/chapter-17.png'),
  18: require('../../assets/icons/chapters/chapter-18.png'),
  19: require('../../assets/icons/chapters/chapter-19.png'),
  20: require('../../assets/icons/chapters/chapter-20.png'),
  21: require('../../assets/icons/chapters/chapter-21.png'),
  22: require('../../assets/icons/chapters/chapter-22.png'),
  23: require('../../assets/icons/chapters/chapter-23.png'),
  24: require('../../assets/icons/chapters/chapter-24.png'),
  25: require('../../assets/icons/chapters/chapter-25.png'),
};
/* eslint-enable @typescript-eslint/no-var-requires */

const FADE = FadeIn.duration(220).reduceMotion(ReduceMotion.Never);

/**
 * «Studio per argomento» dalla Home TEORIA (piano 004 fase 5, 14/12/2026):
 * pagina spinta v2 (`PushPage`: tondo indietro, titolo grande che scorre via),
 * i tre numeri nel riquadro grigio (`StatBox`), poi un capitolo per riga-card
 * (`RowCard`: l'icona del capitolo, il titolo, sotto capitolo · schede · %).
 * Via le pillole colorate della percentuale, il bollino verde e le barre.
 */
export const TopicListScreen: React.FC = () => {
  const router = useRouter();
  const [chapters, setChapters] = useState<QuizChapterSchedeProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await regloApi.getChaptersWithSchedeProgress();
      setChapters(data);
    } catch {
      /* silent */
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const totalSchede = chapters.reduce((sum, c) => sum + c.totalSchede, 0);
  const totalCompleted = chapters.reduce((sum, c) => sum + c.completedSchede, 0);
  const totalPassed = chapters.reduce((sum, c) => sum + c.passedSchede, 0);
  const globalCorrectRate = (() => {
    const withRate = chapters.filter((c) => c.correctRate > 0);
    if (withRate.length === 0) return 0;
    return Math.round(withRate.reduce((sum, c) => sum + c.correctRate, 0) / withRate.length);
  })();

  const stats = [
    { value: `${totalCompleted}/${totalSchede}`, label: 'Schede' },
    { value: String(totalPassed), label: 'Superate' },
    ...(globalCorrectRate > 0 ? [{ value: `${globalCorrectRate}%`, label: 'Correttezza' }] : []),
  ];

  return (
    <PushPage
      title="Studio per argomento"
      lead={loading ? null : `${totalCompleted} di ${totalSchede} schede completate`}
      leadPending={loading}
      testID="topic-list"
      scrollProps={{
        refreshControl: (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={V2.ink}
          />
        ),
      }}
    >
      {loading ? (
        <SkeletonPulse>
          {[0, 1, 2, 3, 4].map((i) => (
            <Bone key={i} w="100%" h={ab(80)} r={20} style={s.skel} />
          ))}
        </SkeletonPulse>
      ) : (
        <Animated.View entering={FADE}>
          {totalCompleted > 0 ? <StatBox items={stats} style={s.stats} /> : null}
          <View style={s.list}>
            {chapters.map((item) => {
              const pct = item.totalSchede > 0 ? Math.round((item.completedSchede / item.totalSchede) * 100) : 0;
              const parts = [`Capitolo ${item.chapterNumber}`, `${item.completedSchede}/${item.totalSchede} schede`];
              if (pct === 100) parts.push('completato');
              else if (item.correctRate > 0) parts.push(`${item.correctRate}% giuste`);
              return (
                <RowCard
                  key={item.id}
                  icon={CHAPTER_ICONS[item.chapterNumber]}
                  title={item.description}
                  subtitle={parts.join(' · ')}
                  onPress={() =>
                    router.push({ pathname: '/(tabs)/home/scheda-grid', params: { chapterId: item.id } } as never)
                  }
                  testID={`topic-${item.chapterNumber}`}
                />
              );
            })}
          </View>
        </Animated.View>
      )}
    </PushPage>
  );
};

const s = StyleSheet.create({
  stats: { marginTop: ab(24) },
  list: { marginTop: ab(24), gap: ab(12) },
  skel: { marginTop: ab(12) },
});

export default TopicListScreen;
