import React, { memo, useCallback, useMemo, useRef } from 'react';
import { RefreshControl, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedRef, useSharedValue } from 'react-native-reanimated';
import { Bone, Cascade, CascadeItem, GrowIn, PushPage, SkText, StatBox } from '../components/v2';
import { V2_GUTTER, ab } from '../theme/v2';
import { useChaptersSchede, useQuizPrefetch } from '../hooks/queries/useQuiz';
import type { QuizChapterSchedeProgress } from '../types/regloApi';
import { QuizZoomCard } from './quiz/QuizZoomCard';
import { QuizCover, chapterArt } from './quiz/quizUi';
import { quizChapterHref } from './quiz/quizNav';
import { useTheoryOverview } from '../hooks/queries/useTheory';
import { TopicSearchOverlay, TopicSearchPill, type TopicSearchHandle } from '../components/theory/TopicSearch';

const GAP = ab(16);

/**
 * «Tutti gli argomenti» (piano 014): la griglia a due colonne delle liste dei preferiti di Airbnb. Ogni capitolo
 * è una card piatta con la sua icona sul fondo caldo che, con lo ZOOM, diventa la copertina della pagina del
 * capitolo. I dati sono in cache (la Home li ha già): allora la pagina entra già piena, senza ossi né cascata
 * (`Cascade still`, piano 024). Il capitolo si precarica alla pressione.
 */
export function TopicListScreen() {
  const q = useChaptersSchede();
  const prefetch = useQuizPrefetch();
  const { width } = useWindowDimensions();
  const w = Math.floor((width - V2_GUTTER * 2 - GAP) / 2);
  const h = Math.round(w * 0.95);
  const list = q.data;
  const loading = !list;
  // I numeri c'erano al primo disegno (cache)? Allora stanno nel flusso da subito; se no arrivano con `GrowIn`.
  const statsAtMount = useRef(!!list && list.some((c) => c.completedSchede > 0)).current;

  const totals = useMemo(() => {
    const all = list ?? [];
    const total = all.reduce((n, c) => n + c.totalSchede, 0);
    const done = all.reduce((n, c) => n + c.completedSchede, 0);
    const passed = all.reduce((n, c) => n + c.passedSchede, 0);
    const started = all.filter((c) => c.completedSchede > 0).length;
    return { total, done, passed, started, chapters: all.length };
  }, [list]);
  const onRefresh = useCallback(() => {
    q.refetch();
  }, [q]);

  const stats = (
    <View style={s.stats}>
      <StatBox
        items={[
          { value: `${totals.passed}`, label: 'schede superate' },
          { value: `${totals.done}`, label: 'schede fatte' },
          { value: `${totals.started}/${totals.chapters}`, label: 'argomenti' },
        ]}
      />
    </View>
  );

  // Piano 027: la ricerca (capsula che sale a barra). La capsula si misura sul thread UI dentro `open`.
  const overview = useTheoryOverview().data;
  const pillRef = useAnimatedRef<Animated.View>();
  // Il posto della capsula a riposo (fuori dalla scala del tocco): lì torna il pannello in chiusura.
  const pillRestRef = useAnimatedRef<Animated.View>();
  const searchProgress = useSharedValue(0);
  const searchRef = useRef<TopicSearchHandle>(null);
  const openSearch = useCallback(() => searchRef.current?.open(), []);

  return (
    <View style={s.root}>
    <PushPage
      title="Tutti gli argomenti"
      lead={loading ? null : `${totals.done} di ${totals.total} schede fatte`}
      leadPending={loading}
      scrollProps={{ refreshControl: <RefreshControl refreshing={q.isRefetching && !q.isLoading} onRefresh={onRefresh} /> }}
      testID="topic-list"
    >
      {/* Impalcatura: c'è sempre, anche prima dell'elenco dei temi (sennò entrerebbe spingendo giù la griglia). */}
      <View style={s.search}>
        <TopicSearchPill pillRef={pillRef} restRef={pillRestRef} progress={searchProgress} onPress={openSearch} />
      </View>
      <Cascade fast={!loading} pending={loading} still>
        {/*
          I numeri ci sono solo dopo la prima scheda. Senza cache non si sa se ci saranno: niente ossi (sparirebbero
          e la griglia salterebbe su), ma `GrowIn`: lo spazio si apre in 250 ms e i numeri entrano in dissolvenza.
        */}
        {statsAtMount ? (
          <CascadeItem index={0}>{stats}</CascadeItem>
        ) : (
          <GrowIn show={totals.done > 0}>{stats}</GrowIn>
        )}
        <CascadeItem index={1} bones={<GridBones w={w} h={h} />}>
          {list ? (
            <View style={s.grid}>
              {list.map((c) => (
                <TopicCard key={c.id} chapter={c} w={w} h={h} prefetch={prefetch} />
              ))}
            </View>
          ) : null}
        </CascadeItem>
      </Cascade>
    </PushPage>
    <TopicSearchOverlay ref={searchRef} overview={overview} pillRef={pillRef} restRef={pillRestRef} progress={searchProgress} />
    </View>
  );
}

const TopicCard = memo(function TopicCard({
  chapter,
  w,
  h,
  prefetch,
}: {
  chapter: QuizChapterSchedeProgress;
  w: number;
  h: number;
  prefetch: ReturnType<typeof useQuizPrefetch>;
}) {
  const id = chapter.id;
  const onPressIn = useCallback(() => prefetch({ kind: 'chapter', id }), [prefetch, id]);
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
      onPressIn={onPressIn}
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
  root: { flex: 1 },
  search: { paddingTop: ab(24) },
  stats: { paddingTop: ab(24) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: ab(24), marginTop: ab(24) },
});

export default TopicListScreen;
