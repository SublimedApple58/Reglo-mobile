import React, { memo, useEffect, useMemo, useState } from 'react';
import { ImageSourcePropType, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedRef, useAnimatedStyle, useScrollViewOffset, useSharedValue, withTiming } from 'react-native-reanimated';
import { Link, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackArrow, Bone, Button, Cascade, CascadeItem, PressableScale, SkStatBox, SkText, StatBox, useZoomGeometry } from '../../components/v2';
import { useTabBarCover } from '../../components/sheetPresence';
import { useTabPageReserve } from '../../components/tabBarSpace';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../../theme/v2';
import type { QuizSchedaSummary } from '../../types/regloApi';
import { useQuizPrefetch } from '../../hooks/queries/useQuiz';
import { QUIZ_ZOOM, QuizCover, schedaStatus } from './quizUi';
import { quizResultHref, quizSessionHref, type QuizStart } from './quizNav';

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
  testID,
}: {
  art: ImageSourcePropType;
  title: string;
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

  const onTile = (s: QuizSchedaSummary) => {
    if (s.status === 'passed' && s.sessionId) router.push(quizResultHref(s.sessionId));
    else setPicked(s.id);
  };

  const cover = (
    <View collapsable={false} style={StyleSheet.flatten([s.hero, { width: W, height: heroH }])}>
      <QuizCover art={art} />
    </View>
  );

  return (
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
          <Text style={s.title} accessibilityRole="header">
            {title}
          </Text>
          {line ? <Text style={s.line}>{line}</Text> : null}
          <Cascade fast={!loading} pending={loading}>
            <CascadeItem index={0} style={s.stats} bones={<SkStatBox />}>
              <StatBox
                items={[
                  { value: `${summary?.passedCount ?? 0}/${summary?.totalSchede ?? 0}`, label: 'superate' },
                  { value: `${schede?.filter((x) => x.status !== 'not_started').length ?? 0}`, label: 'fatte' },
                  { value: `${rate}%`, label: 'risposte giuste' },
                ]}
              />
            </CascadeItem>
            <CascadeItem index={1} bones={<GridBones tile={tileW} />}>
              <Text style={s.section} accessibilityRole="header">
                Schede
              </Text>
              <View style={s.grid}>
                {(schede ?? []).map((sc) => (
                  <SchedaTile
                    key={sc.id}
                    scheda={sc}
                    w={tileW}
                    selected={chosen?.id === sc.id}
                    onPress={onTile}
                    onPressIn={sc.status === 'passed' && sc.sessionId ? () => prefetch({ kind: 'result', id: sc.sessionId as string }) : undefined}
                  />
                ))}
              </View>
            </CascadeItem>
            {extra ? <CascadeItem index={2}>{extra}</CascadeItem> : null}
          </Cascade>
        </View>
      </Animated.ScrollView>
      <Animated.View pointerEvents="none" style={[s.statusBar, { height: insets.top }, statusBar]} />
      <BackArrow onPress={() => router.back()} onImage style={[s.back, { top: insets.top + ab(8) }]} testID="quiz-page-back" />
      {/* Barra fissa in fondo, come la prenotazione di Airbnb: a sinistra cosa parte, a destra il bottone. */}
      <View style={[s.footer, { bottom: -reserve, paddingBottom: Math.max(insets.bottom, ab(16)) }]}>
        <View style={s.footerText}>
          {loading ? (
            <>
              <SkText w={ab(90)} line={ab(20)} h={ab(14)} />
              <SkText w={ab(130)} line={ab(18)} h={ab(11)} />
            </>
          ) : chosen ? (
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
        </View>
        <Button
          label={chosen?.status === 'in_progress' ? 'Riprendi' : 'Inizia'}
          variant="brand"
          disabled={!chosen}
          onPress={() => chosen && router.push(quizSessionHref(startFor(chosen)))}
          style={s.cta}
          testID="quiz-page-start"
        />
      </View>
    </View>
  );
}

/** Tessera di una scheda: numero e stato a parole; scelta = filo nero (strato a parte, in dissolvenza). */
const SchedaTile = memo(function SchedaTile({
  scheda,
  w,
  selected,
  onPress,
  onPressIn,
}: {
  scheda: QuizSchedaSummary;
  w: number;
  selected: boolean;
  onPress: (s: QuizSchedaSummary) => void;
  onPressIn?: () => void;
}) {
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

function GridBones({ tile }: { tile: number }) {
  return (
    <View>
      <SkText w={ab(80)} line={ab(24)} h={ab(16)} style={{ marginTop: ab(32), marginBottom: ab(16) }} />
      <View style={s.grid}>
        {Array.from({ length: 12 }, (_, i) => (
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

