import React, { memo, useMemo } from 'react';
import { RefreshControl, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Bone, Cascade, CascadeItem, PushPage, SkText, StatBox } from '../components/v2';
import { V2_GUTTER, ab } from '../theme/v2';
import { useChaptersSchede, useQuizPrefetch } from '../hooks/queries/useQuiz';
import type { QuizChapterSchedeProgress } from '../types/regloApi';
import { QuizZoomCard } from './quiz/QuizZoomCard';
import { QuizCover, chapterArt } from './quiz/quizUi';
import { quizChapterHref } from './quiz/quizNav';

const GAP = ab(16);

/**
 * «Tutti gli argomenti» (piano 014): la griglia a due colonne delle liste dei preferiti di Airbnb. Ogni capitolo
 * è una card piatta con la sua icona sul fondo caldo che, con lo ZOOM, diventa la copertina della pagina del
 * capitolo. I dati sono in cache (la Home li ha già); il capitolo si precarica alla pressione.
 */
export function TopicListScreen() {
  const q = useChaptersSchede();
  const prefetch = useQuizPrefetch();
  const { width } = useWindowDimensions();
  const w = Math.floor((width - V2_GUTTER * 2 - GAP) / 2);
  const h = Math.round(w * 0.95);
  const list = q.data;
  const loading = !list;

  const totals = useMemo(() => {
    const all = list ?? [];
    const total = all.reduce((n, c) => n + c.totalSchede, 0);
    const done = all.reduce((n, c) => n + c.completedSchede, 0);
    const passed = all.reduce((n, c) => n + c.passedSchede, 0);
    const started = all.filter((c) => c.completedSchede > 0).length;
    return { total, done, passed, started, chapters: all.length };
  }, [list]);

  return (
    <PushPage
      title="Tutti gli argomenti"
      lead={loading ? null : `${totals.done} di ${totals.total} schede fatte`}
      leadPending={loading}
      scrollProps={{ refreshControl: <RefreshControl refreshing={q.isRefetching && !q.isLoading} onRefresh={() => q.refetch()} /> }}
      testID="topic-list"
    >
      <Cascade fast={!loading} pending={loading}>
        {totals.done > 0 ? (
          <CascadeItem index={0} style={s.stats}>
            <StatBox
              items={[
                { value: `${totals.passed}`, label: 'schede superate' },
                { value: `${totals.done}`, label: 'schede fatte' },
                { value: `${totals.started}/${totals.chapters}`, label: 'argomenti' },
              ]}
            />
          </CascadeItem>
        ) : null}
        <CascadeItem index={1} bones={<GridBones w={w} h={h} />}>
          <View style={s.grid}>
            {(list ?? []).map((c) => (
              <TopicCard key={c.id} chapter={c} w={w} h={h} onPressIn={prefetch} />
            ))}
          </View>
        </CascadeItem>
      </Cascade>
    </PushPage>
  );
}

const TopicCard = memo(function TopicCard({
  chapter,
  w,
  h,
  onPressIn,
}: {
  chapter: QuizChapterSchedeProgress;
  w: number;
  h: number;
  onPressIn: ReturnType<typeof useQuizPrefetch>;
}) {
  const done = chapter.completedSchede;
  const line =
    done === 0 ? `${chapter.totalSchede} schede` : done >= chapter.totalSchede ? 'Completato' : `${done} di ${chapter.totalSchede} schede`;
  return (
    <QuizZoomCard
      href={quizChapterHref(chapter.id)}
      cover={<QuizCover art={chapterArt(chapter.chapterNumber)} />}
      w={w}
      h={h}
      title={chapter.description}
      lines={[`Capitolo ${chapter.chapterNumber} · ${line}`]}
      onPressIn={() => onPressIn({ kind: 'chapter', id: chapter.id })}
      accessibilityLabel={`${chapter.description}, capitolo ${chapter.chapterNumber}, ${line}`}
      testID={`topic-${chapter.chapterNumber}`}
    />
  );
});

function GridBones({ w, h }: { w: number; h: number }) {
  return (
    <View style={s.grid}>
      {Array.from({ length: 6 }, (_, i) => (
        <View key={i} style={{ width: w }}>
          <Bone w={w} h={h} r={ab(12)} />
          <SkText w="80%" line={ab(19)} h={ab(12)} style={{ marginTop: ab(11) }} />
          <SkText w="56%" line={ab(19)} h={ab(11)} />
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  stats: { marginTop: ab(24) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: ab(24), marginTop: ab(24) },
});

export default TopicListScreen;
