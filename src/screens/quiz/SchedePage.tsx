import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { ImageSourcePropType, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedRef, useAnimatedStyle, useScrollViewOffset, useSharedValue, withTiming } from 'react-native-reanimated';
import { Link, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackArrow, Bone, Button, Cascade, CascadeItem, PressableScale, Segmented, SkStatBox, SkText, StatBox, useReveal, useZoomGeometry } from '../../components/v2';
import { StudyPager } from '../../components/theory/StudyPager';
import { TopicGrid, TopicGridBones } from '../../components/theory/TopicGrid';
import type { TheoryTopicSummary } from '../../types/regloApi';
import { useTabBarCover } from '../../components/sheetPresence';
import { useTabPageReserve } from '../../components/tabBarSpace';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../../theme/v2';
import type { QuizSchedaSummary } from '../../types/regloApi';
import { useQuizPrefetch } from '../../hooks/queries/useQuiz';
import { QUIZ_ZOOM, QuizCover, schedaStatus } from './quizUi';
import { quizResultHref, quizSessionHref, type QuizStart } from './quizNav';

type StudyTab = 'studia' | 'schede';
const STUDY_TABS: Array<{ value: StudyTab; label: string; testID: string }> = [
  { value: 'studia', label: 'Studia', testID: 'topic-tab-studia' },
  { value: 'schede', label: 'Schede', testID: 'topic-tab-schede' },
];
/** Ultima vista scelta per argomento (solo in memoria). */
const LAST_TAB = new Map<string, StudyTab>();

const COLS = 4;
const GAP = ab(8);

/**
 * Pagina di un capitolo o delle schede d'esame (piano 014). Nasce con lo ZOOM dalla card della Home o degli
 * argomenti: la copertina è la stessa foto, allargata. Sotto: titolo, riga grigia, i numeri, la griglia delle
 * schede. Come il calendario di Airbnb, toccare una scheda la SCEGLIE (filo nero) e la barra fissa in fondo —
 * l'azione chiave, in lime — la fa partire; una scheda superata apre il suo risultato.
 */
export function SchedePage({
  art,
  title,
  line,
  schede,
  summary,
  startFor,
  questionsLine,
  extra,
  count,
  study,
  testID,
}: {
  /**
   * Argomento con la teoria (piano 025): selettore «Studia | Schede» sotto il titolo; «Studia» = i temi in griglia.
   * Senza (schede d'esame) la pagina è quella di sempre.
   */
  study?: { chapter: number; topics: TheoryTopicSummary[] | null };
  /** Quante schede ci saranno, se si sa già (lista degli argomenti in cache): gli ossi della griglia sono tanti così. */
  count?: number | null;
  art: ImageSourcePropType;
  /** null = non si sa ancora (capitolo aperto a freddo, lista degli argomenti non in cache): ossi del titolo. */
  title: string | null;
  line: string | null;
  /** null = in arrivo (skeleton con la forma vera). */
  schede: QuizSchedaSummary[] | null;
  summary: { totalSchede: number; passedCount: number } | null;
  startFor: (s: QuizSchedaSummary) => QuizStart;
  /** Sotto il nome della scheda nella barra in fondo («30 domande · 20 minuti»). */
  questionsLine: string;
  /** Righe in più sotto la griglia (capitolo: domande a caso). */
  extra?: React.ReactNode;
  testID?: string;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { W, heroH } = useZoomGeometry();
  const { width } = useWindowDimensions();
  const prefetch = useQuizPrefetch();
  useTabBarCover(true);
  const reserve = useTabPageReserve(useRoute().name);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useScrollViewOffset(scrollRef);
  const statusBar = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [heroH - insets.top - 64, heroH - insets.top - 24], [0, 1], Extrapolation.CLAMP),
  }));

  // La scheda proposta: quella in corso, poi la prima da fare, poi la prima non superata.
  const suggested = useMemo(() => {
    if (!schede) return null;
    return schede.find((s) => s.status === 'in_progress') ?? schede.find((s) => s.status === 'not_started') ?? schede.find((s) => s.status === 'failed') ?? null;
  }, [schede]);
  const [picked, setPicked] = useState<string | null>(null);
  // Al ritorno da una prova la proposta cambia: la scelta manuale vale finché la scheda non è superata.
  useEffect(() => {
    if (picked && schede?.find((s) => s.id === picked)?.status === 'passed') setPicked(null);
  }, [schede, picked]);
  const chosen = schede?.find((s) => s.id === picked) ?? suggested;

  // Risposte giuste sulle schede fatte (il `correctRate` del server conta sulle domande di TUTTE le schede).
  const rate = useMemo(() => {
    const done = (schede ?? []).filter((x) => x.correctCount != null || x.errorCount != null);
    const ok = done.reduce((n, x) => n + (x.correctCount ?? 0), 0);
    const ko = done.reduce((n, x) => n + (x.errorCount ?? 0), 0);
    return ok + ko > 0 ? Math.round((ok / (ok + ko)) * 100) : 0;
  }, [schede]);
  const tileW = Math.floor((width - V2_GUTTER * 2 - GAP * (COLS - 1)) / COLS);
  const loading = !schede;

  // Stabile: scegliere una scheda ridisegna solo le due tessere che cambiano (filo), non tutta la griglia.
  const onTile = useCallback(
    (s: QuizSchedaSummary) => {
      if (s.status === 'passed' && s.sessionId) router.push(quizResultHref(s.sessionId));
      else setPicked(s.id);
    },
    [router],
  );

  const cover = (
    <View collapsable={false} style={StyleSheet.flatten([s.hero, { width: W, height: heroH }])}>
      <QuizCover art={art} />
    </View>
  );

  // Selettore «Studia | Schede» (piano 025): la scelta resta per argomento finché l'app è aperta.
  const tabKey = study ? String(study.chapter) : '';
  const [tab, setTab] = useState<StudyTab>(() => LAST_TAB.get(tabKey) ?? 'studia');
  const onTab = useCallback(
    (v: StudyTab) => {
      LAST_TAB.set(tabKey, v);
      setTab(v);
    },
    [tabKey],
  );

  const schedeView = (
    <>
      <CascadeItem index={0} style={s.stats} bones={<SkStatBox />}>
        <StatBox
          items={[
            { value: `${summary?.passedCount ?? 0}/${summary?.totalSchede ?? 0}`, label: 'superate' },
            { value: `${schede?.filter((x) => x.status !== 'not_started').length ?? 0}`, label: 'fatte' },
            { value: `${rate}%`, label: 'risposte giuste' },
          ]}
        />
      </CascadeItem>
      <CascadeItem index={1} bones={<GridBones tile={tileW} n={count || 12} />}>
        {schede ? (
          <>
            <Text style={s.section} accessibilityRole="header">
              Schede
            </Text>
            <View style={s.grid}>
              {schede.map((sc) => (
                <SchedaTile key={sc.id} scheda={sc} w={tileW} selected={chosen?.id === sc.id} onPress={onTile} prefetch={prefetch} />
              ))}
            </View>
          </>
        ) : null}
      </CascadeItem>
      {extra ? <CascadeItem index={2}>{extra}</CascadeItem> : null}
    </>
  );

  return (
    // Una `Cascade` per tutta la pagina: anche la barra in fondo sfuma dagli ossi al testo insieme alla griglia.
    // `still`: con le schede in cache la pagina entra già piena dentro lo zoom, senza ossi né cascata (piano 024).
    <Cascade fast={!loading} pending={loading} still>
    <View style={s.root} testID={testID}>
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
          <TitleBlock title={title} line={line} />
          {study ? (
            <>
              <View style={s.segment}>
                <Segmented options={STUDY_TABS} value={tab} onChange={onTab} testID="topic-tabs" />
              </View>
              <StudyPager index={tab === 'studia' ? 0 : 1}>
                {[
                  // Cascata sua: i temi arrivano da un'altra chiamata (elenco della teoria) e possono mancare anche con
                  // le schede in cache. In cache = niente ossi; altrimenti ossi della griglia → dissolvenza sui temi.
                  <Cascade key="studia" fast pending={!study.topics} still>
                    <CascadeItem index={1} style={s.study} bones={<TopicGridBones n={4} />}>
                      {study.topics ? <TopicGrid chapter={study.chapter} topics={study.topics} /> : null}
                    </CascadeItem>
                  </Cascade>,
                  <View key="schede">{schedeView}</View>,
                ]}
              </StudyPager>
            </>
          ) : (
            schedeView
          )}
        </View>
      </Animated.ScrollView>
      <Animated.View pointerEvents="none" style={[s.statusBar, { height: insets.top }, statusBar]} />
      <BackArrow onPress={() => router.back()} style={[s.back, { top: insets.top + ab(8) }]} testID="quiz-page-back" />
      {/* Barra fissa in fondo, come la prenotazione di Airbnb: a sinistra cosa parte, a destra il bottone. */}
      <View style={[s.footer, { bottom: -reserve, paddingBottom: Math.max(insets.bottom, ab(16)) }]}>
        {/* Ossi → testo in dissolvenza con la griglia (prima il testo arrivava di botto). */}
        <CascadeItem index={0} style={s.footerText} bones={<FooterBones />}>
          {loading ? null : chosen ? (
            <>
              <Text style={s.footTitle}>{`Scheda ${chosen.schedaNumber}`}</Text>
              <Text style={s.footLine}>{chosen.status === 'in_progress' ? 'Riprendi da dove eri' : questionsLine}</Text>
            </>
          ) : (
            <>
              <Text style={s.footTitle}>Tutte superate</Text>
              <Text style={s.footLine}>Bravo, qui hai finito</Text>
            </>
          )}
        </CascadeItem>
        <Button
          label={chosen?.status === 'in_progress' ? 'Riprendi' : 'Inizia'}
          fadeLabel
          variant="brand"
          // Mentre arrivano le schede resta lime (il tocco non fa niente): spenta e poi accesa lampeggerebbe.
          disabled={!loading && !chosen}
          onPress={() => chosen && router.push(quizSessionHref(startFor(chosen)))}
          style={s.cta}
          testID="quiz-page-start"
        />
      </View>
    </View>
    </Cascade>
  );
}

/**
 * Titolo e riga grigia. Senza titolo (capitolo aperto a freddo) ossi della stessa altezza; quando arriva, il testo
 * entra in 200 ms sopra gli ossi che sfumano (`useReveal`), niente spazio vuoto né comparsa di botto.
 */
function TitleBlock({ title, line }: { title: string | null; line: string | null }) {
  const r = useReveal(title == null);
  return (
    <View>
      {title != null ? (
        <Animated.View style={r.content}>
          <Text style={s.title} accessibilityRole="header">
            {title}
          </Text>
          {line ? <Text style={s.line}>{line}</Text> : null}
        </Animated.View>
      ) : null}
      {r.skeleton ? (
        <Animated.View pointerEvents="none" style={[title != null && StyleSheet.absoluteFill, r.bones]}>
          <SkText w="70%" line={s.title.lineHeight ?? 30} h={ab(22)} />
          <SkText w={ab(140)} line={s.line.lineHeight ?? 22} h={ab(13)} style={{ marginTop: ab(6) }} />
        </Animated.View>
      ) : null}
    </View>
  );
}

function FooterBones() {
  return (
    <View>
      <SkText w={ab(90)} line={ab(20)} h={ab(14)} />
      <SkText w={ab(130)} line={ab(18)} h={ab(11)} style={{ marginTop: ab(2) }} />
    </View>
  );
}

/** Tessera di una scheda: numero e stato a parole; scelta = filo nero (strato a parte, in dissolvenza). */
const SchedaTile = memo(function SchedaTile({
  scheda,
  w,
  selected,
  onPress,
  prefetch,
}: {
  scheda: QuizSchedaSummary;
  w: number;
  selected: boolean;
  onPress: (s: QuizSchedaSummary) => void;
  /** Scheda superata: il suo risultato si precarica alla pressione. */
  prefetch: ReturnType<typeof useQuizPrefetch>;
}) {
  const sessionId = scheda.status === 'passed' ? scheda.sessionId : null;
  const onPressIn = useMemo(() => (sessionId ? () => prefetch({ kind: 'result', id: sessionId }) : undefined), [prefetch, sessionId]);
  const ring = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    ring.value = withTiming(selected ? 1 : 0, { duration: 180 });
  }, [selected, ring]);
  const ringStyle = useAnimatedStyle(() => ({ opacity: ring.value }));
  const passed = scheda.status === 'passed';
  const status = schedaStatus(scheda);
  return (
    <PressableScale
      onPress={() => onPress(scheda)}
      onPressIn={onPressIn}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`Scheda ${scheda.schedaNumber}, ${status}`}
      style={[s.tile, { width: w, height: Math.round(w * 0.92) }, passed && s.tilePassed]}
      testID={`scheda-${scheda.schedaNumber}`}
    >
      <Text style={s.tileNum}>{scheda.schedaNumber}</Text>
      <Text style={[s.tileStatus, scheda.status === 'failed' && s.tileFailed]} numberOfLines={1}>
        {status}
      </Text>
      <Animated.View pointerEvents="none" style={[s.ring, ringStyle]} />
    </PressableScale>
  );
});

function GridBones({ tile, n }: { tile: number; n: number }) {
  return (
    <View>
      <SkText w={ab(80)} line={ab(24)} h={ab(16)} style={{ marginTop: ab(32), marginBottom: ab(16) }} />
      <View style={s.grid}>
        {Array.from({ length: n }, (_, i) => (
          <Bone key={i} w={tile} h={Math.round(tile * 0.92)} r={ab(12)} />
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  hero: { overflow: 'hidden', backgroundColor: V2.fill },
  body: { paddingHorizontal: V2_GUTTER, paddingTop: ab(24) },
  title: { ...V2_TYPE.title },
  line: { ...V2_TYPE.callout, marginTop: ab(6) },
  stats: { marginTop: ab(24) },
  segment: { marginTop: ab(24) },
  study: { marginTop: ab(24) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(32), marginBottom: ab(16) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  tile: { borderRadius: ab(12), borderWidth: 1, borderColor: V2.lineStrong, alignItems: 'center', justifyContent: 'center', backgroundColor: V2.bg },
  tilePassed: { backgroundColor: V2.fill, borderColor: V2.fill },
  tileNum: { ...V2_TYPE.headline },
  tileStatus: { ...V2_TYPE.footnote, fontSize: ab(12), marginTop: ab(2) },
  tileFailed: { color: V2.danger },
  ring: { ...StyleSheet.absoluteFillObject, borderRadius: ab(12), borderWidth: 2, borderColor: V2.ink, margin: -1 },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: V2.bg, borderBottomWidth: 0.5, borderBottomColor: V2.line },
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
});

