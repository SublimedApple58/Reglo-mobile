import React, { forwardRef, memo, useCallback, useDeferredValue, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { BackHandler, FlatList, Image, Keyboard, StyleSheet, Text, TextInput, View, useWindowDimensions, type ListRenderItem } from 'react-native';
import Animated, { Easing, FadeIn, interpolate, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BackArrow, PressableScale } from '../v2';
import { useTabBarCover } from '../sheetPresence';
import { V2, V2_GUTTER, V2_SHADOW, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import { QUIZ_COVER_BG, chapterArt } from '../../screens/quiz/quizUi';
import { theoryTopicHref } from '../../screens/quiz/quizNav';
import type { TheoryFigureMedia, TheoryOverview } from '../../types/regloApi';
import { TheoryFigure } from './TheoryFigure';
import { useTheoryPrefetch } from '../../hooks/queries/useTheory';

/*
 * Ricerca dei 229 temi (piano 025, sì di Tiziano 19/12/2026), come «Dove vuoi andare?» di Airbnb: la pillola nella
 * pagina «Tutti gli argomenti» si ESPANDE a tutto schermo sul thread UI (il fondo bianco cresce dal rettangolo della
 * pillola, il campo sale in cima, la tastiera sale insieme), poi i risultati entrano in dissolvenza. Tutto resta
 * montato; filtrare costa poco (indice normalizzato una volta) e corre dietro alla digitazione (`useDeferredValue`).
 */

const PILL_H = ab(56);
const FIELD_H = ab(48);
const OPEN = { duration: 340, easing: Easing.bezier(0.2, 0.9, 0.25, 1) };
const CLOSE = { duration: 280, easing: Easing.bezier(0.3, 0, 0.2, 1) };
const PLACEHOLDER = 'Cerca un tema';

type Rect = { x: number; y: number; w: number; h: number };
type Entry = {
  key: string;
  chapter: number;
  chapterTitle: string;
  slug: string;
  title: string;
  questionCount: number;
  attempted: number;
  media: TheoryFigureMedia | null;
  norm: string;
  words: string[];
};

const normalize = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

function buildIndex(overview: TheoryOverview): Entry[] {
  return overview.flatMap((c) =>
    c.topics.map((t) => {
      const norm = normalize(t.title);
      return {
        key: `${c.chapterNumber}-${t.slug}`,
        chapter: c.chapterNumber,
        chapterTitle: c.description,
        slug: t.slug,
        title: t.title,
        questionCount: t.questionCount,
        attempted: t.progress?.attemptedCount ?? 0,
        media: t.coverMedia,
        norm,
        words: norm.split(' '),
      };
    }),
  );
}

/** Ogni parola cercata deve stare nel titolo; prima i titoli che cominciano così, poi le parole che cominciano così. */
function search(index: Entry[], query: string): Entry[] {
  const q = normalize(query);
  if (!q) return [];
  const terms = q.split(' ');
  const scored: { e: Entry; score: number }[] = [];
  for (const e of index) {
    let score = 0;
    let ok = true;
    for (const term of terms) {
      if (e.words.some((w) => w.startsWith(term))) score += 2;
      else if (e.norm.includes(term)) score += 1;
      else {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    if (e.norm.startsWith(q)) score += 3;
    scored.push({ e, score });
  }
  scored.sort((a, b) => b.score - a.score || a.e.chapter - b.e.chapter);
  return scored.slice(0, 40).map((x) => x.e);
}

export type TopicSearchHandle = { open: (from: Rect) => void };

/** La pillola «Cerca un tema» (bianca con l'ombra morbida, come quella di Airbnb). */
export const TopicSearchPill = memo(
  forwardRef<View, { onPress: () => void }>(function TopicSearchPill({ onPress }, ref) {
    return (
      <PressableScale onPress={onPress} accessibilityRole="search" accessibilityLabel={PLACEHOLDER} testID="theory-search-pill">
        <View ref={ref} collapsable={false} style={s.pill}>
          <Ionicons name="search" size={ab(20)} color={V2.ink} />
          <Text style={s.pillText}>{PLACEHOLDER}</Text>
        </View>
      </PressableScale>
    );
  }),
);

/**
 * Il pannello della ricerca, sempre montato sopra la pagina (invisibile e senza tocchi finché è chiuso).
 * `open(rect)` lo apre dal rettangolo della pillola in coordinate di finestra.
 */
export const TopicSearchOverlay = forwardRef<TopicSearchHandle, { overview: TheoryOverview | null }>(function TopicSearchOverlay(
  { overview },
  ref,
) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const inputRef = useRef<TextInput>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  useTabBarCover(open);

  const index = useMemo(() => (overview ? buildIndex(overview) : []), [overview]);
  const results = useMemo(() => search(index, deferred), [index, deferred]);
  const resume = useMemo(() => index.filter((e) => e.attempted > 0).slice(0, 8), [index]);
  const typing = deferred.trim().length > 0;
  const data = typing ? results : resume;

  // Geometria: p 0 → 1 porta pillola → pagina intera; r = risultati (entrano a pannello aperto).
  const p = useSharedValue(0);
  const r = useSharedValue(0);
  const from = useSharedValue<Rect>({ x: V2_GUTTER, y: 200, w: W - V2_GUTTER * 2, h: PILL_H });
  const fieldTop = insets.top + ab(8);
  const fieldLeft = ab(60);
  // Copie locali per le worklet: una costante di modulo può arrivare vuota sul thread UI.
  const fieldH = FIELD_H;
  const gutter = V2_GUTTER;

  const close = useCallback(() => {
    Keyboard.dismiss();
    r.value = withTiming(0, { duration: 120 });
    p.value = withDelay(60, withTiming(0, CLOSE, (done) => done && runOnJS(setOpen)(false)));
  }, [p, r]);

  useImperativeHandle(
    ref,
    () => ({
      open: (rect: Rect) => {
        from.value = rect;
        setOpen(true);
        // Il tocco anima SUBITO; la tastiera sale insieme al campo.
        p.value = withTiming(1, OPEN);
        r.value = withDelay(220, withTiming(1, { duration: 200 }));
        requestAnimationFrame(() => inputRef.current?.focus());
      },
    }),
    [from, p, r],
  );

  useEffect(() => {
    if (!open) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => sub.remove();
  }, [open, close]);

  const sheet = useAnimatedStyle(() => {
    const f = from.value;
    return {
      left: interpolate(p.value, [0, 1], [f.x, 0]),
      top: interpolate(p.value, [0, 1], [f.y, 0]),
      width: interpolate(p.value, [0, 1], [f.w, W]),
      height: interpolate(p.value, [0, 1], [f.h, H]),
      borderRadius: interpolate(p.value, [0, 1], [f.h / 2, 0]),
      opacity: p.value > 0 ? 1 : 0,
    };
  });
  const field = useAnimatedStyle(() => {
    const f = from.value;
    return {
      left: interpolate(p.value, [0, 1], [f.x, fieldLeft]),
      top: interpolate(p.value, [0, 1], [f.y + (f.h - fieldH) / 2, fieldTop]),
      width: interpolate(p.value, [0, 1], [f.w, W - fieldLeft - gutter]),
      opacity: p.value > 0 ? 1 : 0,
    };
  });
  const ring = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.5, 1], [0, 1], 'clamp') }));
  const back = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.55, 1], [0, 1], 'clamp') }));
  const list = useAnimatedStyle(() => ({ opacity: r.value }));

  const onPick = useCallback(
    (e: Entry) => {
      Keyboard.dismiss();
      router.push(theoryTopicHref(e.chapter, e.slug, e.title));
    },
    [router],
  );
  const renderItem = useCallback<ListRenderItem<Entry>>(({ item }) => <ResultRow entry={item} onPick={onPick} />, [onPick]);

  return (
    <View pointerEvents={open ? 'box-none' : 'none'} style={StyleSheet.absoluteFill}>
      <Animated.View style={[s.sheet, sheet]} />
      <Animated.View style={[s.results, { top: fieldTop + FIELD_H + ab(16) }, list]} pointerEvents={open ? 'auto' : 'none'}>
        <FlatList
          data={data}
          keyExtractor={keyOf}
          renderItem={renderItem}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingBottom: insets.bottom + ab(24) }}
          ListHeaderComponent={!typing && resume.length ? <Text style={s.kicker}>Da riprendere</Text> : null}
          ListEmptyComponent={<SearchEmpty query={deferred.trim()} typing={typing} />}
          initialNumToRender={12}
        />
      </Animated.View>
      <Animated.View style={[s.field, field]}>
        <Ionicons name="search" size={ab(20)} color={V2.ink} />
        <TextInput
          ref={inputRef}
          value={query}
          onChangeText={setQuery}
          placeholder={PLACEHOLDER}
          placeholderTextColor={V2.ink2}
          style={s.input}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
          testID="theory-search-input"
        />
        <Animated.View pointerEvents="none" style={[s.ring, ring]} />
      </Animated.View>
      <Animated.View style={[s.back, { top: fieldTop + (FIELD_H - ab(44)) / 2 }, back]}>
        <BackArrow onPress={close} testID="theory-search-back" />
      </Animated.View>
    </View>
  );
});

const keyOf = (e: Entry) => e.key;

const ResultRow = memo(function ResultRow({ entry, onPick }: { entry: Entry; onPick: (e: Entry) => void }) {
  const line = `${entry.chapterTitle} · ${entry.questionCount === 1 ? '1 domanda' : `${entry.questionCount} domande`}`;
  const prefetch = useTheoryPrefetch();
  return (
    <Animated.View entering={FadeIn.duration(180)}>
      <PressableScale
        onPressIn={() => prefetch({ kind: 'topic', chapter: entry.chapter, slug: entry.slug })}
        onPress={() => onPick(entry)} accessibilityRole="button" accessibilityLabel={`${entry.title}, ${line}`} style={s.row}>
        <View style={s.thumb}>
          {entry.media ? (
            <TheoryFigure media={entry.media} size={ab(44)} />
          ) : (
            <Image source={chapterArt(entry.chapter)} style={s.thumbArt} resizeMode="contain" accessibilityIgnoresInvertColors />
          )}
        </View>
        <View style={s.rowText}>
          <Text style={s.rowTitle} numberOfLines={2}>
            {entry.title}
          </Text>
          <Text style={s.rowLine} numberOfLines={2}>
            {line}
          </Text>
        </View>
      </PressableScale>
    </Animated.View>
  );
});

/** Stato vuoto: nessun risultato (con un aiuto) oppure, a campo vuoto e niente da riprendere, l'invito. */
function SearchEmpty({ query, typing }: { query: string; typing: boolean }) {
  return (
    <Animated.View key={typing ? 'none' : 'hint'} entering={FadeIn.duration(180)} style={s.empty}>
      <Text style={s.emptyTitle}>{typing ? `Nessun tema per «${query}»` : 'Cosa vuoi studiare?'}</Text>
      <Text style={s.emptyLine}>
        {typing
          ? 'Controlla come l’hai scritto o prova con una parola sola, come «sorpasso» o «precedenza».'
          : 'Scrivi una parola: cerchi fra tutti i temi della teoria, dai segnali alle norme.'}
      </Text>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  pill: {
    height: PILL_H,
    borderRadius: PILL_H / 2,
    backgroundColor: V2.bg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: ab(12),
    paddingHorizontal: ab(18),
    ...V2_SHADOW.float,
  },
  // Stesso testo del segnaposto del campo: all'apertura pillola e campo coincidono, niente cambio di scritta.
  pillText: { ...V2_TYPE.body, lineHeight: undefined, color: V2.ink2 },
  sheet: { position: 'absolute', backgroundColor: V2.bg, zIndex: 1 },
  field: {
    position: 'absolute',
    zIndex: 3,
    height: FIELD_H,
    flexDirection: 'row',
    alignItems: 'center',
    gap: ab(12),
    paddingHorizontal: ab(18),
  },
  input: { flex: 1, height: FIELD_H, fontFamily: V2_FONT.regular, fontSize: ab(16), letterSpacing: -0.2, color: V2.ink, padding: 0 },
  ring: { ...StyleSheet.absoluteFillObject, borderRadius: ab(12), borderWidth: 2, borderColor: V2.ink },
  back: { position: 'absolute', left: ab(12), zIndex: 3 },
  results: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: V2_GUTTER, zIndex: 2 },
  kicker: { ...V2_TYPE.sectionTitle, marginTop: ab(8), marginBottom: ab(4) },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(10) },
  thumb: {
    width: ab(64),
    height: ab(64),
    borderRadius: ab(12),
    backgroundColor: QUIZ_COVER_BG,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbArt: { width: ab(48), height: ab(48) },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { ...V2_TYPE.body, lineHeight: ab(22) },
  rowLine: { ...V2_TYPE.meta, marginTop: ab(2) },
  empty: { paddingTop: ab(24) },
  emptyTitle: { ...V2_TYPE.sectionTitle },
  emptyLine: { ...V2_TYPE.callout, marginTop: ab(8) },
});
