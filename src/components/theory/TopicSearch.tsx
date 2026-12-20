import React, { forwardRef, memo, useCallback, useDeferredValue, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  FlatList,
  Image,
  InteractionManager,
  Keyboard,
  PixelRatio,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type ListRenderItem,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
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
import { BackArrow, Bone, Button, CloseX, LineIcon, PressableScale, SkeletonPulse } from '../v2';
import { useTabBarCover } from '../sheetPresence';
import { useSession } from '../../context/SessionContext';
import { ensureQuestionPack, questionPackReadyAt, useQuestionPack } from '../../services/theorySearchPack';
import { clearSearches, forgetSearch, rememberSearch, useRecentSearches } from '../../services/theorySearchRecent';
import { questionsSearchable, searchQuestions, type QuestionResult } from '../../features/theorySearch/questions';
import { V2, V2_GUTTER, V2_SHADOW, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import { QUIZ_COVER_BG, chapterArt } from '../../screens/quiz/quizUi';
import { quizChapterHref, theoryTopicHref } from '../../screens/quiz/quizNav';
import type { TheoryOverview } from '../../types/regloApi';
import { TheoryFigure } from './TheoryFigure';
import { useTheoryPrefetch } from '../../hooks/queries/useTheory';
import { useQuizPrefetch } from '../../hooks/queries/useQuiz';
import {
  buildTheoryIndex,
  chapterLine,
  searchRows,
  searchTheory,
  topicLine,
  type ChapterResult,
  type QuestionRows,
  type SearchGroup,
  type SearchRow,
  type TheorySearchIndex,
  type TopicResult,
} from '../../features/theorySearch/theoryIndex';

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

const NO_GROUPS: ReadonlySet<SearchGroup> = new Set();
/** Ricerche recenti mostrate (come Airbnb): le stesse 5 che si salvano. */
const RECENT_MAX = 5;

/**
 * A campo vuoto (board-1): le ricerche recenti, poi i temi già iniziati, con le stesse chiavi delle righe della
 * ricerca (niente rimontaggi).
 */
function emptyRows(index: TheorySearchIndex, recent: string[]): SearchRow[] {
  const rows: SearchRow[] = [];
  if (recent.length > 0) {
    rows.push({ type: 'recents', key: 'recents', items: recent.slice(0, RECENT_MAX), followed: index.resume.length > 0 });
  }
  if (index.resume.length > 0) {
    rows.push({ type: 'section', key: 's-resume', title: 'Da riprendere' });
    for (const item of index.resume) rows.push({ type: 'topic', key: item.key, item });
  }
  return rows;
}

export type TopicSearchHandle = { open: () => void };

/**
 * La capsula «Cerca un tema» (bianca con l'ombra morbida, come quella di Airbnb). Mentre la ricerca è aperta resta
 * nascosta: al suo posto vola la copia del pannello, così non si vedono due capsule.
 */
export const TopicSearchPill = memo(function TopicSearchPill({
  pillRef,
  restRef,
  progress,
  onPress,
}: {
  pillRef: AnimatedRef<Animated.View>;
  /** Il contenitore fermo (niente scala del tocco): misura della capsula a riposo, per la chiusura. */
  restRef: AnimatedRef<Animated.View>;
  progress: SharedValue<number>;
  onPress: () => void;
}) {
  const hide = useAnimatedStyle(() => ({ opacity: progress.value > 0 ? 0 : 1 }));
  return (
    <Animated.View ref={restRef} collapsable={false}>
      <PressableScale onPress={onPress} accessibilityRole="search" accessibilityLabel={PILL_LABEL} testID="theory-search-pill">
        <Animated.View ref={pillRef} collapsable={false} style={[s.pill, hide]}>
          <Ionicons name="search" size={ab(20)} color={V2.ink} />
          <Text style={s.pillText}>{PILL_LABEL}</Text>
        </Animated.View>
      </PressableScale>
    </Animated.View>
  );
});

/**
 * Il pannello della ricerca, sempre montato sopra la pagina. Da chiuso è trasparente e fuori schermo (niente tocchi
 * rubati alla pagina), senza stato React: lo guida solo `progress` (0 chiuso → 1 aperto), condiviso con la capsula.
 */
export const TopicSearchOverlay = forwardRef<
  TopicSearchHandle,
  {
    overview: TheoryOverview | null;
    pillRef: AnimatedRef<Animated.View>;
    restRef: AnimatedRef<Animated.View>;
    progress: SharedValue<number>;
  }
>(function TopicSearchOverlay({ overview, pillRef, restRef, progress: p }, ref) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const inputRef = useRef<TextInput>(null);
  const openRef = useRef(false);
  const [covered, setCovered] = useState(false);
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  useTabBarCover(covered);

  // L'indice si costruisce una volta, fuori dal primo fotogramma della pagina (a transizione finita).
  const [index, setIndex] = useState<TheorySearchIndex | null>(null);
  useEffect(() => {
    if (!overview) return;
    const task = InteractionManager.runAfterInteractions(() => setIndex(buildTheoryIndex(overview)));
    return () => task.cancel();
  }, [overview]);
  // Le domande (fase 4): pacchetto dal disco o dal server, a transizione finita; di solito c'è già dalla Teoria.
  const { activeCompanyId } = useSession();
  useEffect(() => {
    const task = InteractionManager.runAfterInteractions(() => ensureQuestionPack(activeCompanyId));
    return () => task.cancel();
  }, [activeCompanyId]);
  const pack = useQuestionPack();
  const recent = useRecentSearches();
  // Argomento di una domanda per numero (riga grigia «Falso · Segnali di obbligo»).
  const chapterTitles = useMemo(() => {
    const m = new Map<number, string>();
    for (const c of overview ?? []) m.set(c.chapterNumber, c.description);
    return (n: number) => m.get(n) ?? null;
  }, [overview]);
  // «Mostra tutti» vale per la ricerca su cui lo si è toccato: a ogni lettera i gruppi si richiudono.
  const [expanded, setExpanded] = useState<{ q: string; groups: ReadonlySet<SearchGroup> }>({ q: '', groups: NO_GROUPS });
  const groups = expanded.q === deferred ? expanded.groups : NO_GROUPS;
  const typing = deferred.trim().length > 0;
  const data = useMemo(() => {
    if (!index) return [];
    if (!typing) return emptyRows(index, recent);
    const theory = searchTheory(index, deferred);
    // Le domande degli argomenti trovati vengono prima (piano 027, fase 5).
    const focus = new Set(theory.chapters.map((c) => c.chapter));
    const questions: QuestionRows = !questionsSearchable(deferred)
      ? { state: 'none' }
      : pack.status === 'ready'
        ? { state: 'ready', items: searchQuestions(pack.data, deferred, focus), chapterTitle: chapterTitles }
        : { state: pack.status };
    return searchRows(theory, groups, questions);
  }, [index, typing, deferred, groups, pack, chapterTitles, recent]);
  // Callback stabile (la ricerca corrente da un ref): `renderItem` non cambia a ogni lettera.
  const deferredRef = useRef(deferred);
  deferredRef.current = deferred;
  const showAll = useCallback((g: SearchGroup) => {
    const q = deferredRef.current;
    setExpanded((cur) => ({ q, groups: new Set([...(cur.q === q ? cur.groups : []), g]) }));
  }, []);

  // Geometria finale della barra; la capsula di partenza arriva da `measure` sul thread UI.
  const r = useSharedValue(0);
  const from = useSharedValue<Rect>({ x: V2_GUTTER, y: 200, w: W - V2_GUTTER * 2, h: PILL_H });
  // Sulla griglia dei pixel: il layout del pannello cade proprio qui, quindi a p = 0 la traslazione verso la capsula
  // (misurata, già sulla griglia) è un numero intero di pixel e lente e scritta coincidono al pixel con quelle vere.
  const fieldTop = PixelRatio.roundToNearestPixel(insets.top + ab(8));
  const fieldLeft = PixelRatio.roundToNearestPixel(ab(60));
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
    runOnUI(() => {
      'worklet';
      // Si torna sulla capsula A RIPOSO: all'apertura la misura cade col dito giù (scala 0,98 del tocco) e la
      // chiusura finirebbe un filo più piccola e spostata, poi la capsula vera «salterebbe» alla sua forma.
      // A pannello aperto (p = 1) cambiare `from` non si vede: tutto è già sulla barra.
      const m = measure(restRef);
      if (m) from.value = { x: m.pageX, y: m.pageY, w: m.width, h: m.height };
      r.value = withTiming(0, { duration: 120 });
      p.value = withDelay(
        60,
        withTiming(0, { duration: 280, easing: Easing.bezier(0.3, 0, 0.2, 1) }, (done) => {
          if (done) runOnJS(gone)();
        }),
      );
    })();
  }, [p, r, from, restRef, gone]);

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
  // Vicino alla capsula (p < 0,2) si vede il suo clone esatto, non scalato: stessa misura, raggio mezzo pillola e
  // ombra della capsula vera. Il fondo scalato in modo diverso in larghezza e altezza avrebbe gli angoli ellittici e
  // l'ombra stirata: l'ultimo fotogramma della chiusura (e il primo dell'apertura) è identico alla capsula a riposo.
  const restStyle = useAnimatedStyle(() => {
    const f = from.value;
    return { width: f.w, height: f.h, borderRadius: f.h / 2, opacity: interpolate(p.value, [0, 0.2], [1, 0], 'clamp') };
  });
  const shadowStyle = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0, 0.2, 0.3, 0.9], [0, 1, 1, 0], 'clamp') }));
  const fillStyle = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0, 0.2], [0, 1], 'clamp') }));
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

  // Argomento e tema = push (§4.1, piano 027): tornando indietro la ricerca è com'era. Domanda = foglio.
  // Aprire un risultato mette la ricerca fra le recenti.
  const onTopic = useCallback(
    (t: TopicResult) => {
      Keyboard.dismiss();
      rememberSearch(deferredRef.current);
      router.push(theoryTopicHref(t.chapter, t.slug, t.title));
    },
    [router],
  );
  const onChapter = useCallback(
    (c: ChapterResult) => {
      Keyboard.dismiss();
      rememberSearch(deferredRef.current);
      router.push(quizChapterHref(c.id));
    },
    [router],
  );
  const onQuestion = useCallback(
    (q: QuestionResult) => {
      Keyboard.dismiss();
      rememberSearch(deferredRef.current);
      router.push({ pathname: '/(tabs)/home/teoria-domanda', params: { id: String(q.id) } });
    },
    [router],
  );
  const onRecent = useCallback((q: string) => setQuery(q), []);
  const submit = useCallback(() => rememberSearch(deferredRef.current), []);
  const clear = useCallback(() => {
    setQuery('');
    inputRef.current?.focus();
  }, []);
  const renderItem = useCallback<ListRenderItem<SearchRow>>(
    ({ item, index: i }) => {
      switch (item.type) {
        case 'section':
          return <SectionRow title={item.title} first={i === 0} />;
        case 'chapter':
          return <ChapterRow item={item.item} onPick={onChapter} />;
        case 'topic':
          return <TopicRow item={item.item} onPick={onTopic} />;
        case 'question':
          return <QuestionRow item={item.item} line={item.line} onPick={onQuestion} />;
        case 'bones':
          return <QuestionBones />;
        case 'recents':
          return <RecentBlock items={item.items} followed={item.followed} onPick={onRecent} />;
        case 'more':
          return <MoreRow group={item.group} label={item.label} onPress={showAll} />;
      }
    },
    [onChapter, onTopic, onQuestion, onRecent, showAll],
  );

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
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + ab(24) }}
          ListEmptyComponent={index ? <SearchEmpty query={deferred.trim()} typing={typing} /> : null}
          initialNumToRender={12}
        />
      </Animated.View>
      <Animated.View style={[s.capsule, { top: fieldTop, left: fieldLeft, width: fieldW }, capsule]}>
        <Animated.View pointerEvents="none" style={[s.surface, surface]}>
          <Animated.View style={[s.surfaceShadow, radius, shadowStyle]} />
          <Animated.View style={[s.fill, radius, fillStyle]} />
          <Animated.View style={[s.ring, radius, ringStyle]} />
        </Animated.View>
        <Animated.View pointerEvents="none" style={[s.rest, restStyle]} />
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
                onSubmitEditing={submit}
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

const keyOf = (r: SearchRow) => r.key;

/** Titolo del gruppo (board-2): 18/600, 16 sopra e 4 sotto; il primo sta a 4 dal campo. */
const SectionRow = memo(function SectionRow({ title, first }: { title: string; first: boolean }) {
  return (
    <Text style={[s.section, first && s.sectionFirst]} accessibilityRole="header">
      {title}
    </Text>
  );
});

/** Riga della ricerca: miniatura 64 sul fondo caldo, titolo 16/400, riga grigia 14. */
const ResultRow = memo(function ResultRow({
  thumb,
  title,
  line,
  onPress,
  onPressIn,
}: {
  thumb: React.ReactNode;
  title: string;
  line?: string;
  onPress: () => void;
  onPressIn?: () => void;
}) {
  return (
    <PressableScale onPressIn={onPressIn} onPress={onPress} accessibilityRole="button" accessibilityLabel={line ? `${title}, ${line}` : title} style={s.row}>
      <View style={s.thumb}>{thumb}</View>
      <View style={s.rowText}>
        <Text style={s.rowTitle} numberOfLines={2}>
          {title}
        </Text>
        {line ? (
          <Text style={s.rowLine} numberOfLines={2}>
            {line}
          </Text>
        ) : null}
      </View>
    </PressableScale>
  );
});

/**
 * Una domanda (board-2): figura, testo su due righe, «Falso · Segnali di obbligo» (la risposta giusta si vede subito).
 * Se la riga nasce mentre arriva il pacchetto (prima volta, al posto degli ossi) entra in dissolvenza; dopo, a ogni
 * lettera, niente animazioni d'entrata.
 */
const QuestionRow = memo(function QuestionRow({ item, line, onPick }: { item: QuestionResult; line: string; onPick: (q: QuestionResult) => void }) {
  const [fresh] = useState(() => Date.now() - questionPackReadyAt() < 600);
  const onPress = useCallback(() => onPick(item), [onPick, item]);
  const row = (
    <ResultRow
      thumb={
        item.media ? (
          <TheoryFigure media={item.media} size={ab(46)} />
        ) : (
          <Image source={chapterArt(item.chapter)} style={s.thumbArt} resizeMode="contain" accessibilityIgnoresInvertColors />
        )
      }
      title={item.text}
      line={line}
      onPress={onPress}
    />
  );
  return fresh ? <Animated.View entering={FadeIn.duration(200)}>{row}</Animated.View> : row;
});

/** Ossi delle domande (board-2, quarto telefono): due righe con la forma vera, solo la prima volta. */
const QuestionBones = memo(function QuestionBones() {
  return (
    <SkeletonPulse>
      {[
        ['92%', '70%', '40%'],
        ['88%', '62%', '36%'],
      ].map(([a, b, c]) => (
        <View key={a} style={s.row}>
          <Bone w={ab(64)} h={ab(64)} r={ab(12)} />
          <View style={s.rowText}>
            <Bone w={a as `${number}%`} h={14} />
            <Bone w={b as `${number}%`} h={14} style={{ marginTop: 8 }} />
            <Bone w={c as `${number}%`} h={12} style={{ marginTop: 10 }} />
          </View>
        </View>
      ))}
    </SkeletonPulse>
  );
});

/**
 * Uscita morbida di una riga o di un blocco, tutta sul thread UI: prima la dissolvenza, poi l'altezza misurata scende
 * a 0 (chi sta sotto sale piano, niente salti) e solo a fine corsa il dato sparisce (`done`). `extra`: spazio da
 * togliere in più a fine corsa (il margine del titolo che sotto diventa il primo), così anche quel cambio non si vede.
 */
function useCollapse(extra = 0) {
  const t = useSharedValue(0);
  const h = useSharedValue(0);
  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      if (t.value === 0) h.value = e.nativeEvent.layout.height;
    },
    [t, h],
  );
  const style = useAnimatedStyle(() => {
    if (t.value === 0) return { opacity: 1 };
    const k = interpolate(t.value, [0.3, 1], [0, 1], 'clamp');
    return { opacity: interpolate(t.value, [0, 0.45], [1, 0], 'clamp'), height: h.value * (1 - k), marginBottom: -extra * k };
  });
  const run = useCallback(
    (done: () => void) => {
      t.value = withTiming(1, { duration: 320, easing: Easing.bezier(0.3, 0, 0.2, 1) }, (fin) => {
        if (fin) runOnJS(done)();
      });
    },
    [t],
  );
  return { style, onLayout, run };
}

type RemoveRecent = (query: string, collapseRow: (done: () => void) => void) => void;

/**
 * Ricerche recenti (come Airbnb): titolo con «Cancella» a destra, al massimo 5 righe con la X. Togliendo l'ultima (o
 * con «Cancella») esce tutto il blocco, titolo compreso.
 */
const RecentBlock = memo(function RecentBlock({ items, followed, onPick }: { items: string[]; followed: boolean; onPick: (q: string) => void }) {
  // Sotto c'è «Da riprendere»: oggi ha 16 sopra, da primo ne avrà 4.
  const block = useCollapse(followed ? ab(12) : 0);
  const closing = useRef(false);
  const pending = useRef(0);
  const clearAll = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    block.run(clearSearches);
  }, [block.run]);
  const itemsLeft = items.length;
  const removeOne = useCallback<RemoveRecent>(
    (q, collapseRow) => {
      if (closing.current) return;
      if (itemsLeft - pending.current <= 1) return clearAll();
      pending.current += 1;
      collapseRow(() => {
        pending.current -= 1;
        forgetSearch(q);
      });
    },
    [itemsLeft, clearAll],
  );
  return (
    <Animated.View onLayout={block.onLayout} style={[s.collapse, block.style]}>
      <View style={s.recentHead}>
        <Text style={s.recentTitle} accessibilityRole="header">
          Ricerche recenti
        </Text>
        <Button label="Cancella" variant="plain" size="small" onPress={clearAll} style={s.recentClear} testID="theory-search-recent-clear" />
      </View>
      {items.map((q) => (
        <RecentItem key={q} query={q} onPick={onPick} onRemove={removeOne} />
      ))}
    </Animated.View>
  );
});

/** Ricerca recente (board-1): orologio sul riquadro caldo, il testo (il tocco la riscrive nel campo), la X. */
const RecentItem = memo(function RecentItem({ query, onPick, onRemove }: { query: string; onPick: (q: string) => void; onRemove: RemoveRecent }) {
  const row = useCollapse();
  const onPress = useCallback(() => onPick(query), [onPick, query]);
  const remove = useCallback(() => onRemove(query, row.run), [onRemove, query, row.run]);
  return (
    <Animated.View onLayout={row.onLayout} style={[s.collapse, row.style]}>
      <View style={s.recentRow}>
        <View style={s.recentMain}>
          <ResultRow thumb={<LineIcon name="clock" size={ab(22)} />} title={query} onPress={onPress} />
        </View>
        <CloseX onPress={remove} label={`Togli «${query}» dalle ricerche recenti`} style={s.recentX} />
      </View>
    </Animated.View>
  );
});

const ChapterRow = memo(function ChapterRow({ item, onPick }: { item: ChapterResult; onPick: (c: ChapterResult) => void }) {
  const prefetch = useQuizPrefetch();
  const onPressIn = useCallback(() => prefetch({ kind: 'chapter', id: item.id }), [prefetch, item.id]);
  const onPress = useCallback(() => onPick(item), [onPick, item]);
  return (
    <ResultRow
      thumb={<Image source={chapterArt(item.chapter)} style={s.thumbArt} resizeMode="contain" accessibilityIgnoresInvertColors />}
      title={item.title}
      line={chapterLine(item)}
      onPress={onPress}
      onPressIn={onPressIn}
    />
  );
});

const TopicRow = memo(function TopicRow({ item, onPick }: { item: TopicResult; onPick: (t: TopicResult) => void }) {
  const prefetch = useTheoryPrefetch();
  const onPressIn = useCallback(() => prefetch({ kind: 'topic', chapter: item.chapter, slug: item.slug }), [prefetch, item.chapter, item.slug]);
  const onPress = useCallback(() => onPick(item), [onPick, item]);
  return (
    <ResultRow
      thumb={
        item.media ? (
          <TheoryFigure media={item.media} size={ab(46)} />
        ) : (
          <Image source={chapterArt(item.chapter)} style={s.thumbArt} resizeMode="contain" accessibilityIgnoresInvertColors />
        )
      }
      title={item.title}
      line={topicLine(item)}
      onPress={onPress}
      onPressIn={onPressIn}
    />
  );
});

/** «Mostra tutti i 7 temi» (board-2): bottone secondario vero, 48 col filo `#222`; apre il gruppo sul posto. */
const MoreRow = memo(function MoreRow({ group, label, onPress }: { group: SearchGroup; label: string; onPress: (g: SearchGroup) => void }) {
  const press = useCallback(() => onPress(group), [onPress, group]);
  return <Button label={label} variant="secondary" onPress={press} style={s.more} testID={`theory-search-more-${group}`} />;
});

/** Stato vuoto: nessun risultato (con un aiuto) oppure, a campo vuoto e niente da riprendere, l'invito. */
function SearchEmpty({ query, typing }: { query: string; typing: boolean }) {
  // In dissolvenza: compare anche quando «Cancella» ha appena svuotato la lista.
  return (
    <Animated.View entering={FadeIn.duration(200)} style={s.empty}>
      <Text style={s.emptyTitle}>{typing ? `Nessun risultato per «${query}»` : 'Cosa vuoi studiare?'}</Text>
      <Text style={s.emptyLine}>
        {typing
          ? 'Controlla come l’hai scritto o prova con una parola sola, come «sorpasso» o «precedenza».'
          : 'Scrivi una parola o una frase: cerchi fra argomenti, temi e domande.'}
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
  // Stesso testo della capsula sulla pagina: all'apertura le due coincidono, niente cambio di scritta.
  pillText: { ...V2_TYPE.body, lineHeight: undefined, color: V2.ink2 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: V2.bg, zIndex: 1 },
  capsule: { position: 'absolute', zIndex: 3, height: FIELD_H },
  surface: { ...StyleSheet.absoluteFillObject, transformOrigin: 'left top' },
  // Ombra, fondo bianco e filo come strati a sé: cambia solo la loro opacità (il fondo resta pieno).
  surfaceShadow: { ...StyleSheet.absoluteFillObject, backgroundColor: V2.bg, ...V2_SHADOW.float },
  fill: { ...StyleSheet.absoluteFillObject, backgroundColor: V2.bg },
  // Clone della capsula a riposo (stesso fondo e stessa ombra di `pill`); misura e raggio da `from`.
  rest: { position: 'absolute', left: 0, top: 0, backgroundColor: V2.bg, ...V2_SHADOW.float },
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
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(16), marginBottom: ab(4) },
  sectionFirst: { marginTop: ab(4) },
  collapse: { overflow: 'hidden' },
  // Stesso titolo dei gruppi (primo: 4 sopra, 4 sotto); «Cancella» sottolineato a destra, alto 44 senza allargare la riga.
  recentHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: ab(4), marginBottom: ab(4) },
  recentTitle: { ...V2_TYPE.sectionTitle, flexShrink: 1 },
  recentClear: { marginVertical: -10, marginRight: -8 },
  recentRow: { flexDirection: 'row', alignItems: 'center' },
  recentMain: { flex: 1, minWidth: 0 },
  // X nuda (12 pt, bersaglio 44): il glifo finisce sul margine della pagina.
  recentX: { marginRight: -16 },
  // Board-2: il filo del secondario è nero `#222` (non il grigio dei fogli d'azione), 8 sopra e 4 sotto.
  more: { borderColor: V2.ink, marginTop: ab(8), marginBottom: ab(4) },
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
