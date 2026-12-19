import React, { forwardRef, memo, useCallback, useDeferredValue, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { BackHandler, FlatList, Image, Keyboard, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions, type ListRenderItem } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  measure,
  runOnJS,
  runOnUI,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type AnimatedRef,
  type SharedValue,
} from 'react-native-reanimated';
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
 * Ricerca della teoria (piano 027, tavola board-1 approvata da Tiziano il 19/12/2026), come «Dove vuoi andare?» di
 * Airbnb. Al tocco la capsula parte nello stesso fotogramma: la sua posizione si misura sul thread UI (`measure`),
 * niente andata e ritorno con JS. Si muovono solo transform e opacità: la capsula sale al suo posto (translate), il suo
 * fondo si stringe alla barra (scale dall'angolo in alto a sinistra), l'ombra lascia il posto al filo nero, la pagina
 * sotto si sbianca. Il campo prende il focus a fine corsa (la tastiera non ruba fotogrammi) e solo allora la tab bar
 * si copre (quel render tocca tutto il layout delle tab). Niente `setState` all'apertura; la lista, già montata,
 * entra con una sola dissolvenza.
 */

const PILL_H = ab(56);
const FIELD_H = ab(48);
const PILL_LABEL = 'Cerca un tema';
const PLACEHOLDER = 'Cerca temi, segnali, domande';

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

export type TopicSearchHandle = { open: () => void };

/**
 * La capsula «Cerca un tema» (bianca con l'ombra morbida, come quella di Airbnb). Mentre la ricerca è aperta resta
 * nascosta: al suo posto vola la copia del pannello, così non si vedono due capsule.
 */
export const TopicSearchPill = memo(function TopicSearchPill({
  pillRef,
  progress,
  onPress,
}: {
  pillRef: AnimatedRef<Animated.View>;
  progress: SharedValue<number>;
  onPress: () => void;
}) {
  const hide = useAnimatedStyle(() => ({ opacity: progress.value > 0 ? 0 : 1 }));
  return (
    <PressableScale onPress={onPress} accessibilityRole="search" accessibilityLabel={PILL_LABEL} testID="theory-search-pill">
      <Animated.View ref={pillRef} collapsable={false} style={[s.pill, hide]}>
        <Ionicons name="search" size={ab(20)} color={V2.ink} />
        <Text style={s.pillText}>{PILL_LABEL}</Text>
      </Animated.View>
    </PressableScale>
  );
});

/**
 * Il pannello della ricerca, sempre montato sopra la pagina. Da chiuso è trasparente e fuori schermo (niente tocchi
 * rubati alla pagina), senza stato React: lo guida solo `progress` (0 chiuso → 1 aperto), condiviso con la capsula.
 */
export const TopicSearchOverlay = forwardRef<
  TopicSearchHandle,
  { overview: TheoryOverview | null; pillRef: AnimatedRef<Animated.View>; progress: SharedValue<number> }
>(function TopicSearchOverlay({ overview, pillRef, progress: p }, ref) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const inputRef = useRef<TextInput>(null);
  const openRef = useRef(false);
  const [covered, setCovered] = useState(false);
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  useTabBarCover(covered);

  const index = useMemo(() => (overview ? buildIndex(overview) : []), [overview]);
  const results = useMemo(() => search(index, deferred), [index, deferred]);
  const resume = useMemo(() => index.filter((e) => e.attempted > 0).slice(0, 8), [index]);
  const typing = deferred.trim().length > 0;
  const data = typing ? results : resume;

  // Geometria finale della barra; la capsula di partenza arriva da `measure` sul thread UI.
  const r = useSharedValue(0);
  const from = useSharedValue<Rect>({ x: V2_GUTTER, y: 200, w: W - V2_GUTTER * 2, h: PILL_H });
  const fieldTop = insets.top + ab(8);
  const fieldLeft = ab(60);
  const fieldW = W - fieldLeft - V2_GUTTER;
  // Copie locali per le worklet: una costante di modulo può arrivare vuota sul thread UI.
  const fieldH = FIELD_H;
  const barRadius = ab(12);
  const away = W * 2;

  // A fine corsa: focus (la tastiera sale adesso) e tab bar coperta (render del layout delle tab, a capsula ferma).
  const arrived = useCallback(() => {
    if (!openRef.current) return;
    inputRef.current?.focus();
    setCovered(true);
  }, []);
  const gone = useCallback(() => {
    if (!openRef.current) setCovered(false);
  }, []);

  const close = useCallback(() => {
    if (!openRef.current) return;
    openRef.current = false;
    Keyboard.dismiss();
    r.value = withTiming(0, { duration: 120 });
    p.value = withDelay(
      60,
      withTiming(0, { duration: 280, easing: Easing.bezier(0.3, 0, 0.2, 1) }, (done) => {
        if (done) runOnJS(gone)();
      }),
    );
  }, [p, r, gone]);

  useImperativeHandle(
    ref,
    () => ({
      open: () => {
        if (openRef.current) return;
        openRef.current = true;
        runOnUI(() => {
          'worklet';
          const m = measure(pillRef);
          if (m) from.value = { x: m.pageX, y: m.pageY, w: m.width, h: m.height };
          // Molla smorzata: arriva senza rimbalzo.
          p.value = withSpring(1, { duration: 300, dampingRatio: 1 }, (done) => {
            if (done) runOnJS(arrived)();
          });
          r.value = withDelay(200, withTiming(1, { duration: 180 }));
        })();
      },
    }),
    [from, p, r, pillRef, arrived],
  );

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!openRef.current) return false;
      close();
      return true;
    });
    return () => sub.remove();
  }, [close]);

  const backdrop = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, p.value)),
    transform: [{ translateX: p.value > 0 ? 0 : away }],
  }));
  // Il pannello della capsula: sta già alla misura della barra e parte spostato sulla capsula.
  const capsule = useAnimatedStyle(() => {
    const f = from.value;
    return {
      opacity: p.value > 0 ? 1 : 0,
      transform: [
        { translateX: p.value > 0 ? interpolate(p.value, [0, 1], [f.x - fieldLeft, 0]) : away },
        { translateY: interpolate(p.value, [0, 1], [f.y - fieldTop, 0]) },
      ],
    };
  });
  // Il fondo: dalla capsula (56, tutta larga) alla barra (48), scalato dall'angolo in alto a sinistra.
  const surface = useAnimatedStyle(() => {
    const f = from.value;
    const sx0 = f.w / fieldW;
    const sy0 = f.h / fieldH;
    return { transform: [{ scaleX: interpolate(p.value, [0, 1], [sx0, 1]) }, { scaleY: interpolate(p.value, [0, 1], [sy0, 1]) }] };
  });
  // Raggio dei tre strati, diviso per la scala verticale: sullo schermo resta mezzo pillola all'inizio, 12 alla fine.
  const radius = useAnimatedStyle(() => {
    const f = from.value;
    return { borderRadius: interpolate(p.value, [0, 1], [f.h / 2 / (f.h / fieldH), barRadius]) };
  });
  const shadowStyle = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.3, 0.9], [1, 0], 'clamp') }));
  const ringStyle = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.5, 1], [0, 1], 'clamp') }));
  // Icona e scritta restano centrate sul fondo che si stringe.
  const content = useAnimatedStyle(() => {
    const f = from.value;
    return { transform: [{ translateY: interpolate(p.value, [0, 1], [(f.h - fieldH) / 2, 0]) }] };
  });
  const labelStyle = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.45, 0.85], [1, 0], 'clamp') }));
  const inputStyle = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.6, 1], [0, 1], 'clamp') }));
  const back = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0.55, 1], [0, 1], 'clamp'),
    transform: [{ translateX: p.value > 0 ? 0 : away }],
  }));
  const list = useAnimatedStyle(() => ({ opacity: r.value, transform: [{ translateX: p.value > 0 ? 0 : away }] }));

  const onPick = useCallback(
    (e: Entry) => {
      Keyboard.dismiss();
      router.push(theoryTopicHref(e.chapter, e.slug, e.title));
    },
    [router],
  );
  const clear = useCallback(() => {
    setQuery('');
    inputRef.current?.focus();
  }, []);
  const renderItem = useCallback<ListRenderItem<Entry>>(({ item }) => <ResultRow entry={item} onPick={onPick} />, [onPick]);

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[s.backdrop, backdrop]} />
      <Animated.View style={[s.results, { top: fieldTop + FIELD_H + ab(16) }, list]}>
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
      <Animated.View style={[s.capsule, { top: fieldTop, left: fieldLeft, width: fieldW }, capsule]}>
        <Animated.View pointerEvents="none" style={[s.surface, surface]}>
          <Animated.View style={[s.surfaceShadow, radius, shadowStyle]} />
          <Animated.View style={[s.fill, radius]} />
          <Animated.View style={[s.ring, radius, ringStyle]} />
        </Animated.View>
        <Animated.View style={[s.content, content]}>
          <Ionicons name="search" size={ab(20)} color={V2.ink} />
          <View style={s.inputBox}>
            <Animated.Text pointerEvents="none" style={[s.pillText, s.label, labelStyle]} numberOfLines={1}>
              {PILL_LABEL}
            </Animated.Text>
            <Animated.View style={[s.inputWrap, inputStyle]}>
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
                testID="theory-search-input"
              />
            </Animated.View>
          </View>
          {query.length > 0 ? (
            <Pressable onPress={clear} hitSlop={ab(8)} accessibilityRole="button" accessibilityLabel="Cancella" style={s.clear}>
              <Ionicons name="close" size={ab(18)} color={V2.ink} />
            </Pressable>
          ) : null}
        </Animated.View>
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
    <PressableScale
      onPressIn={() => prefetch({ kind: 'topic', chapter: entry.chapter, slug: entry.slug })}
      onPress={() => onPick(entry)}
      accessibilityRole="button"
      accessibilityLabel={`${entry.title}, ${line}`}
      style={s.row}
    >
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
  );
});

/** Stato vuoto: nessun risultato (con un aiuto) oppure, a campo vuoto e niente da riprendere, l'invito. */
function SearchEmpty({ query, typing }: { query: string; typing: boolean }) {
  return (
    <View style={s.empty}>
      <Text style={s.emptyTitle}>{typing ? `Nessun risultato per «${query}»` : 'Cosa vuoi studiare?'}</Text>
      <Text style={s.emptyLine}>
        {typing
          ? 'Controlla come l’hai scritto o prova con una parola sola, come «sorpasso» o «precedenza».'
          : 'Scrivi una parola o una frase: cerchi fra argomenti, temi e domande.'}
      </Text>
    </View>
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
  // Stesso testo della capsula sulla pagina: all'apertura le due coincidono, niente cambio di scritta.
  pillText: { ...V2_TYPE.body, lineHeight: undefined, color: V2.ink2 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: V2.bg, zIndex: 1 },
  capsule: { position: 'absolute', zIndex: 3, height: FIELD_H },
  surface: { ...StyleSheet.absoluteFillObject, transformOrigin: 'left top' },
  // Ombra, fondo bianco e filo come strati a sé: cambia solo la loro opacità (il fondo resta pieno).
  surfaceShadow: { ...StyleSheet.absoluteFillObject, backgroundColor: V2.bg, ...V2_SHADOW.float },
  fill: { ...StyleSheet.absoluteFillObject, backgroundColor: V2.bg },
  ring: { ...StyleSheet.absoluteFillObject, borderWidth: 2, borderColor: V2.ink },
  content: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
    alignItems: 'center',
    gap: ab(12),
    paddingLeft: ab(18),
    paddingRight: ab(14),
  },
  inputBox: { flex: 1, height: FIELD_H, justifyContent: 'center' },
  label: { position: 'absolute', left: 0, right: 0 },
  inputWrap: { ...StyleSheet.absoluteFillObject },
  input: { flex: 1, height: FIELD_H, fontFamily: V2_FONT.regular, fontSize: ab(16), letterSpacing: -0.2, color: V2.ink, padding: 0 },
  clear: { width: ab(28), height: ab(28), alignItems: 'center', justifyContent: 'center' },
  back: { position: 'absolute', left: ab(12), zIndex: 3 },
  results: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: V2_GUTTER, zIndex: 2 },
  kicker: { ...V2_TYPE.sectionTitle, marginTop: ab(4), marginBottom: ab(4) },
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
