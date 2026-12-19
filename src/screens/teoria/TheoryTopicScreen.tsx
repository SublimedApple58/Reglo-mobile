import React, { memo, useCallback } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedRef, useAnimatedStyle, useScrollViewOffset } from 'react-native-reanimated';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BackArrow, Button, Cascade, CascadeItem, PressableScale, SkText, useZoomGeometry } from '../../components/v2';
import { useTabBarCover } from '../../components/sheetPresence';
import { useTabPageReserve } from '../../components/tabBarSpace';
import { TheoryBlocks, type TheorySignBlock } from '../../components/theory/TheoryBlocks';
import { TheoryFigure } from '../../components/theory/TheoryFigure';
import { TopicCover } from '../../components/theory/TopicCard';
import { sourcesLine, topicQuestionsLine } from '../../components/theory/theoryText';
import { useTheoryPrefetch, useTheoryTopic, useTheoryTopicSummary } from '../../hooks/queries/useTheory';
import { theorySheetStore } from '../../stores/theorySheetStore';
import type { TheoryFigureMedia, TheorySource, TheorySourceQuote } from '../../types/regloApi';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import { QUIZ_COVER_BG, QUIZ_ZOOM, chapterArt } from '../quiz/quizUi';
import { quizSessionHref, theoryTopicHref } from '../quiz/quizNav';

const BAR_H = ab(52);

/**
 * Lezione di un tema (piano 025 §2.2, dettaglio di un'Esperienza di Airbnb). Nasce con lo ZOOM dalla card del tema:
 * la copertina è la stessa figura, allargata. Titolo e copertina arrivano dall'elenco dei temi (in cache) e ci sono
 * dal primo fotogramma; la lezione entra dopo, in dissolvenza sugli ossi della stessa forma (`Cascade still`: con la
 * lezione già in cache niente ossi né cascata). Barra fissa in fondo: il quiz del tema, l'azione chiave in lime.
 */
export function TheoryTopicScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { W, heroH } = useZoomGeometry();
  const params = useLocalSearchParams<{ chapter: string; slug: string; title?: string }>();
  const chapter = Number(params.chapter) || 0;
  const slug = params.slug ?? '';
  const summary = useTheoryTopicSummary(chapter, slug);
  const { data, error, retry, retrying } = useTheoryTopic(chapter, slug);
  const topic = data?.topic ?? null;
  const title = topic?.title ?? summary?.title ?? params.title ?? null;
  const loading = !topic && !error;

  useTabBarCover(true);
  const reserve = useTabPageReserve(useRoute().name);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useScrollViewOffset(scrollRef);
  // Testata a scroll 0: solo l'indietro. Titolo piccolo e filo entrano INSIEME quando il titolo grande passa sotto.
  // Valori calcolati QUI: dentro la worklet `ab()` non esiste (sul thread UI lancia e chiude l'app).
  const titleY = heroH + ab(24) - insets.top - BAR_H;
  const titleY2 = titleY + ab(24);
  const bar = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [titleY, titleY2], [0, 1], Extrapolation.CLAMP),
  }));

  const onSign = useCallback(
    (sign: TheorySignBlock) => {
      theorySheetStore.setSign(sign);
      router.push('/(tabs)/home/teoria-segnale');
    },
    [router],
  );
  const openSources = useCallback(
    (focus: TheorySourceQuote | null) => {
      if (!topic) return;
      theorySheetStore.setSources({ quotes: topic.quotes, sources: topic.sources, focus });
      router.push('/(tabs)/home/teoria-fonti');
    },
    [router, topic],
  );
  const onQuote = useCallback((q: TheorySourceQuote) => openSources(q), [openSources]);

  const cover = (
    <View collapsable={false} style={StyleSheet.flatten([s.hero, { width: W, height: heroH }])}>
      <TopicCover media={summary?.coverMedia} chapter={chapter} />
    </View>
  );
  const progress = topic?.progress ?? summary?.progress ?? null;
  const questionCount = topic?.questionCount ?? summary?.questionCount ?? 0;
  const next = data?.next ?? null;
  const topicId = topic?.id ?? summary?.id ?? null;
  // Un tema senza domande (raro) non propone un quiz che il server rifiuterebbe.
  const noQuestions = (!!topic || !!summary) && questionCount === 0;
  const startQuiz = useCallback(() => {
    if (!topicId || !title) return;
    router.push(quizSessionHref({ kind: 'topic', topicId, chapter: String(chapter), slug, title }));
  }, [router, topicId, chapter, slug, title]);

  return (
    <Cascade fast={!loading} pending={loading} still>
      <View style={s.root} testID="theory-topic">
        <StatusBar style="dark" />
        <Animated.ScrollView
          ref={scrollRef}
          scrollEventThrottle={16}
          contentInsetAdjustmentBehavior="never"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: ab(140) }}
        >
          {QUIZ_ZOOM ? <Link.AppleZoomTarget>{cover}</Link.AppleZoomTarget> : cover}
          <View style={s.body}>
            {title ? (
              <Text style={s.title} accessibilityRole="header">
                {title}
              </Text>
            ) : (
              <SkText w="70%" line={ab(30)} h={ab(22)} />
            )}
            <Text style={s.line}>
              {topic ? `Argomento ${chapter} · Tema ${topic.position} di ${topic.topicCount}` : `Argomento ${chapter}`}
            </Text>
            <CascadeItem index={0} bones={<LessonBones />}>
              {topic ? (
                <>
                  <TheoryBlocks blocks={topic.blocks} sources={topic.sources} onSign={onSign} onQuote={onQuote} />
                  <View style={s.divider} />
                  {topic.sources.length ? <SourcesRow sources={topic.sources} onPress={() => openSources(null)} /> : null}
                  {next ? <NextTopic chapter={chapter} slug={next.slug} title={next.title} /> : null}
                </>
              ) : error ? (
                <LessonError error={error} onRetry={retry} retrying={retrying} />
              ) : null}
            </CascadeItem>
          </View>
        </Animated.ScrollView>
        <Animated.View pointerEvents="none" style={[s.bar, { height: insets.top + BAR_H, paddingTop: insets.top }, bar]}>
          <Text style={s.barTitle} numberOfLines={1}>
            {title ?? ''}
          </Text>
        </Animated.View>
        <BackArrow onPress={() => router.back()} style={[s.back, { top: insets.top + ab(4) }]} testID="theory-topic-back" />
        {/* Tema che il server non dà e che l'elenco non conosce: niente quiz da proporre. */}
        {error && !summary ? null : (
        <View style={[s.footer, { bottom: -reserve, paddingBottom: Math.max(insets.bottom, ab(16)) }]}>
          <View style={s.footerText}>
            <Text style={s.footTitle}>Quiz del tema</Text>
            <Text style={s.footLine}>{topicQuestionsLine(questionCount, progress?.attemptedCount)}</Text>
          </View>
          {/* Quiz del tema (§2.7): push subito, la prova parte dietro (la domanda apre con gli ossi). */}
          <Button label="Fai il quiz" variant="brand" onPress={startQuiz} disabled={!topicId || noQuestions} style={s.cta} testID="theory-topic-quiz" />
        </View>
        )}
      </View>
    </Cascade>
  );
}

/** «Fonti · Reg. artt. 81, 84, 86 · CdS artt. 141…» → foglio Fonti. */
export const SourcesRow = memo(function SourcesRow({ sources, onPress }: { sources: TheorySource[]; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel="Fonti della lezione" style={s.row}>
      <View style={s.rowText}>
        <Text style={s.rowTitle}>Fonti</Text>
        <Text style={s.rowLine}>{sourcesLine(sources)}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={V2.ink3} />
    </PressableScale>
  );
});

/** Tema successivo: miniatura che si apre con lo zoom nella copertina del tema dopo. */
const NextTopic = memo(function NextTopic({ chapter, slug, title }: { chapter: number; slug: string; title: string }) {
  const router = useRouter();
  const summary = useTheoryTopicSummary(chapter, slug);
  const prefetch = useTheoryPrefetch();
  const onPressIn = useCallback(() => prefetch({ kind: 'topic', chapter, slug }), [prefetch, chapter, slug]);
  const href = theoryTopicHref(chapter, slug, title);
  const thumb = (
    <View collapsable={false} style={s.thumb}>
      <Thumb media={summary?.coverMedia} chapter={chapter} />
    </View>
  );
  const body = (
    <PressableScale
      onPressIn={onPressIn}
      onPress={QUIZ_ZOOM ? undefined : () => router.push(href)}
      accessibilityRole="button"
      accessibilityLabel={`Tema successivo, ${title}`}
      // Dentro `Link asChild` uno stile ad array si perde: appiattito.
      style={NEXT_ROW}
      testID="theory-topic-next"
    >
      {QUIZ_ZOOM ? <Link.AppleZoom>{thumb}</Link.AppleZoom> : thumb}
      <View style={s.rowText}>
        <Text style={s.nextKick}>Tema successivo</Text>
        <Text style={s.nextTitle} numberOfLines={2}>
          {title}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={V2.ink3} />
    </PressableScale>
  );
  if (!QUIZ_ZOOM) return body;
  return (
    <Link href={href} asChild push>
      {body}
    </Link>
  );
});

function Thumb({ media, chapter }: { media: TheoryFigureMedia | null | undefined; chapter: number }) {
  return media ? (
    <TheoryFigure media={media} size={ab(44)} />
  ) : (
    <Image source={chapterArt(chapter)} style={{ width: ab(48), height: ab(48) }} resizeMode="contain" accessibilityIgnoresInvertColors />
  );
}

/** Ossi della lezione: paragrafo d'apertura, carosello dei segnali, una sezione. */
/**
 * La lezione non arriva (piano 025 fase 6): al posto degli ossi, nello stesso posto e in dissolvenza, una riga che
 * dice perché. Le parole dal `code`/status (mai dal testo del server, tranne «Blocca app»); «Riprova» solo quando
 * riprovare può servire (rete o server), mai per un rifiuto.
 */
export function LessonError({ error, onRetry, retrying }: { error: unknown; onRetry: () => void; retrying: boolean }) {
  const { title, line, canRetry } = lessonErrorCopy(error);
  return (
    <View style={s.errorBox} testID="theory-lesson-error">
      <Text style={s.errorTitle}>{title}</Text>
      <Text style={s.errorLine}>{line}</Text>
      {canRetry ? (
        <Button label="Riprova" variant="secondary" busy={retrying} onPress={onRetry} style={s.errorCta} testID="theory-lesson-retry" />
      ) : null}
    </View>
  );
}

function lessonErrorCopy(error: unknown): { title: string; line: string; canRetry: boolean } {
  const e = error as { status?: unknown; message?: unknown; payload?: { code?: unknown } } | null;
  if (e?.payload?.code === 'APP_BLOCKED') {
    return {
      title: 'L\'app è bloccata',
      line: typeof e.message === 'string' && e.message ? e.message : 'L\'autoscuola ha bloccato l\'app: completa il fascicolo per rientrare.',
      canRetry: false,
    };
  }
  // Tema che non esiste: la route dà 404 (slug malformato) o 400 senza `code` (azione fallita, `actionHttpStatus`).
  if (e?.status === 404 || e?.status === 400) {
    return { title: 'Questa lezione non c\'è più', line: 'Torna agli argomenti e scegli un altro tema.', canRetry: false };
  }
  if (typeof e?.status === 'number' && e.status >= 400 && e.status < 500) {
    return { title: 'Lezione non disponibile', line: 'Per ora non puoi aprire questa lezione.', canRetry: false };
  }
  return { title: 'La lezione non si è caricata', line: 'Controlla la connessione e riprova.', canRetry: true };
}

export function LessonBones() {
  return (
    <View style={{ marginTop: ab(12) }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <SkText key={i} w={i === 4 ? '60%' : '100%'} line={ab(24)} h={ab(12)} />
      ))}
      <View style={s.bonesRail}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={s.boneSign} />
        ))}
      </View>
      <View style={s.divider} />
      <SkText w={ab(180)} line={ab(24)} h={ab(16)} />
      {[0, 1, 2, 3].map((i) => (
        <SkText key={i} w={i === 3 ? '45%' : '100%'} line={ab(24)} h={ab(12)} style={i === 0 ? { marginTop: ab(12) } : undefined} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  hero: { overflow: 'hidden', backgroundColor: QUIZ_COVER_BG },
  body: { paddingHorizontal: V2_GUTTER, paddingTop: ab(24) },
  title: { ...V2_TYPE.title },
  line: { ...V2_TYPE.callout, marginTop: ab(6) },
  divider: { height: StyleSheet.hairlineWidth * 2, backgroundColor: V2.line, marginVertical: ab(32) },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(8) },
  nextRow: { marginTop: ab(16) },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { ...V2_TYPE.body, lineHeight: ab(20) },
  rowLine: { ...V2_TYPE.meta, marginTop: ab(2) },
  thumb: {
    width: ab(64),
    height: ab(64),
    borderRadius: ab(12),
    backgroundColor: QUIZ_COVER_BG,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  nextKick: { ...V2_TYPE.meta },
  nextTitle: { ...V2_TYPE.subhead, lineHeight: ab(21), marginTop: ab(2), fontFamily: V2_FONT.semibold },
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: V2.bg,
    borderBottomWidth: StyleSheet.hairlineWidth * 2,
    borderBottomColor: V2.line,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: ab(64),
  },
  barTitle: { ...V2_TYPE.subhead },
  back: { position: 'absolute', left: ab(16) },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: V2_GUTTER,
    paddingTop: ab(16),
    backgroundColor: V2.bg,
    borderTopWidth: StyleSheet.hairlineWidth * 2,
    borderTopColor: V2.line,
  },
  footerText: { flex: 1, minWidth: 0, paddingRight: ab(12) },
  footTitle: { ...V2_TYPE.subhead },
  footLine: { ...V2_TYPE.meta, marginTop: ab(2) },
  cta: { width: ab(140) },
  bonesRail: { flexDirection: 'row', gap: ab(12), marginTop: ab(20) },
  errorBox: { marginTop: ab(24), alignItems: 'flex-start' },
  errorTitle: { ...V2_TYPE.headline },
  errorLine: { ...V2_TYPE.callout, marginTop: ab(4) },
  errorCta: { marginTop: ab(20), alignSelf: 'stretch' },
  boneSign: { width: ab(132), height: ab(132), borderRadius: ab(16), backgroundColor: V2.fill },
});

const NEXT_ROW = StyleSheet.flatten([s.row, s.nextRow]);
