import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Image,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from "react-native";
import { useRouter, type Href } from "expo-router";
import { useSession } from "../context/SessionContext";
import { useStudentPhase } from "../hooks/useStudentPhase";
import { useMyDossier } from "../hooks/queries/useMyDossier";
import { useHomeDossierState } from "../fascicolo/useHomeDossierState";
import { DossierHomeBlock, useOpenDossierStep } from "../components/fascicolo/DossierHomeEntry";
import { dossierSlot } from "./allievoHome/homeModel";
import { Hero, redoHeroText } from "./allievoHome/PracticeHome";
import { useDoneMoment } from "../fascicolo/useDoneMoment";
import {
  useChaptersSchede,
  useExamSchede,
  useQuizPrefetch,
  useQuizStats,
} from "../hooks/queries/useQuiz";
import { useTheoryPrefetch } from "../hooks/queries/useTheory";
import { examDetailStore } from "../stores/examDetailStore";
import { examFromPhase } from "../utils/examNotification";
import { ExamTimeline, ExamTripCard } from "./allievoHome/ExamUpcoming";

/** REG-1005: anteprima delle due card copiate da Viaggi di Airbnb; dopo la scelta di Tiziano resta solo quella scelta. */
const EXAM_CARD_VARIANT = "B" as "A" | "B" | "old";
import {
  Button,
  Carousel,
  Cascade,
  CascadeItem,
  GrowIn,
  ListRow,
  PressableScale,
  RowCard,
  SectionHeader,
  SkCard,
  SkRail,
  SkRowCards,
  SkStatSection,
  SkText,
  SmoothSwap,
  StatBox,
  TabPage,
} from "../components/v2";
import {
  V2,
  V2_CTA_HEIGHT,
  V2_GUTTER,
  V2_SHADOW,
  V2_TYPE,
  ab,
} from "../theme/v2";
import type { QuizChapterSchedeProgress } from "../types/regloApi";
import { homeStyles } from "./allievoHome/PracticeHome";
import { QuizZoomCard } from "./quiz/QuizZoomCard";
import { hasCameraModule } from "../utils/hasCameraModule";
import { TimelineHomeSection, TimelineRowEntry, useHasTimeline } from "../components/timeline/TimelineEntry";
import {
  ExamCalendar,
  QUIZ_ART,
  QuizCover,
  chapterArt,
  modeLabel,
  shortDate,
} from "./quiz/quizUi";
import {
  QUIZ_EXAM_HREF,
  QUIZ_TOPICS_HREF,
  quizChapterHref,
  quizResultHref,
  quizSessionHref,
} from "./quiz/quizNav";

/**
 * Home dell'allievo in TEORIA = tab «Quiz» (piano 014, rifatta in variante C3 col piano 015, Tiziano 16/12/2026).
 * Niente titolo grande: come Viaggi di Airbnb la pagina si apre sotto l'ora su ciò che conta.
 * - Esame FISSATO: UNA protagonista, la card dell'esame come il viaggio imminente di Viaggi / «Starts in 7 days»
 *   di Esplora: «Tra N giorni», «Esame di teoria», la data, il calendario 3D coi giorni, la prontezza a barra e il
 *   bottone nero «Simulazione d'esame» (apre le schede d'esame).
 * - Esame NON fissato: niente card né calendario; la protagonista è «Continua a studiare» e la simulazione è una
 *   riga-card (livello 2) con la prontezza, subito sotto.
 * Poi «Allenati» come le tessere dei Servizi di Airbnb (Esercitazione, Ripassa gli errori, Tutti gli argomenti),
 * i numeri, «Da migliorare» e le ultime prove. Il fascicolo non compare MAI qui (Tiziano 16/12/2026): si completa
 * dal Profilo e dalle notifiche. Dati dalla cache persistita; ciò che si apre di qui si precarica.
 */

type LastTopic = { id: string; chapterNumber: number; description: string };

// OTA-safe: niente AsyncStorage nativo nel binario vecchio, l'ultimo argomento vive in memoria per sessione.
let lastTopicMem: LastTopic | null = null;
const listeners = new Set<() => void>();
export const saveLastTopic = async (topic: LastTopic) => {
  lastTopicMem = topic;
  listeners.forEach((l) => l());
};
function useLastTopic() {
  const [t, setT] = useState(lastTopicMem);
  useEffect(() => {
    const l = () => setT(lastTopicMem);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return t;
}

const daysUntil = (iso: string | null): number | null => {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  const a = new Date();
  a.setHours(0, 0, 0, 0);
  const b = new Date(t);
  b.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / 86_400_000));
};

const examDay = (iso: string | null): string | null => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
};

/** Ordine del carosello: l'ultimo argomento aperto, poi i capitoli iniziati, poi quelli da fare, i finiti in fondo. */
function studyOrder(
  list: QuizChapterSchedeProgress[],
  last: LastTopic | null,
): QuizChapterSchedeProgress[] {
  const rank = (c: QuizChapterSchedeProgress) =>
    last && c.id === last.id
      ? 0
      : c.completedSchede > 0 && c.completedSchede < c.totalSchede
        ? 1
        : c.completedSchede === 0
          ? 2
          : 3;
  return [...list].sort(
    (a, b) => rank(a) - rank(b) || a.chapterNumber - b.chapterNumber,
  );
}

export const AllievoTheoryHomeScreen: React.FC = () => {
  const router = useRouter();
  // Il momento «fascicolo completo» resta (festa a fine fascicolo); la card del fascicolo no.
  const dossierQuery = useMyDossier();
  useDoneMoment(dossierQuery.data);
  const { theoryExamAt, nextTheoryExam } = useStudentPhase();
  const last = useLastTopic();

  const topicsQ = useChaptersSchede();
  const statsQ = useQuizStats();
  const examQ = useExamSchede();
  const prefetch = useQuizPrefetch();
  const [refreshing, setRefreshing] = useState(false);

  const topics = topicsQ.data;
  const stats = statsQ.data;
  const loading = !topics || !stats || dossierQuery.isLoading;

  // Ciò che si apre dalla Home è già in cache prima del tocco: l'ultimo capitolo (gli altri alla pressione).
  useEffect(() => {
    if (last) prefetch({ kind: "chapter", id: last.id });
  }, [last, prefetch]);
  // Piano 025: l'elenco dei temi (righe «N temi», «Studia» degli argomenti, ricerca) c'è prima di ogni tocco.
  const prefetchTheory = useTheoryPrefetch();
  useEffect(() => {
    prefetchTheory({ kind: "overview" });
  }, [prefetchTheory]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    Promise.allSettled([
      topicsQ.refetch(),
      statsQ.refetch(),
      examQ.refetch(),
    ]).finally(() => setRefreshing(false));
  }, [topicsQ, statsQ, examQ]);

  const daysLeft = daysUntil(theoryExamAt);
  const examFixed = daysLeft !== null;
  // Piano allievi/005 fase 8: esame fissato + timeline in cache = la ruota al posto della card esame.
  const hasTimeline = useHasTimeline();
  const wheelOnTop = examFixed && hasTimeline;
  const examWhen = examDay(theoryExamAt);
  const sessions = stats?.totalSessions ?? 0;
  const readiness = stats ? Math.round(stats.readinessScore) : 0;
  const openExam = useCallback(() => {
    prefetch({ kind: "exam" });
    router.push(QUIZ_EXAM_HREF);
  }, [prefetch, router]);
  // REG-1005: la card apre il dettaglio dell'esame (lo stesso form sheet della card della Pratica), costruito
  // dalla fase già in cache: niente rete al tocco. Col backend di prima (solo la data) la card non si apre.
  // REG-1005: l'esame in arrivo per le card copiate da Viaggi. Col backend di prima c'è solo la data.
  const upcoming = useMemo(
    () =>
      theoryExamAt && daysLeft !== null
        ? { startsAt: theoryExamAt, endsAt: nextTheoryExam?.endsAt ?? null, place: nextTheoryExam?.place ?? null, days: daysLeft }
        : null,
    [theoryExamAt, daysLeft, nextTheoryExam],
  );
  const openExamDetail = useMemo(() => {
    if (!nextTheoryExam || daysLeft === null) return undefined;
    return () => {
      examDetailStore.set({ exam: examFromPhase(nextTheoryExam), countdown: { days: daysLeft, label: "" } });
      router.push("/(tabs)/home/exam-detail");
    };
  }, [nextTheoryExam, daysLeft, router]);

  const study = useMemo(
    () => (topics ? studyOrder(topics, last) : []),
    [topics, last],
  );
  // Piano 024: l'ultimo argomento cambia solo a dettaglio aperto (Home coperta). Il carosello torna all'inizio
  // senza animazione, così al ritorno lo zoom si chiude sulla card al suo posto nuovo (prima), in vista.
  const railRef = useRef<FlatList<QuizChapterSchedeProgress>>(null);
  const lastId = last?.id ?? null;
  const seenLast = useRef(lastId);
  useEffect(() => {
    if (seenLast.current === lastId) return;
    seenLast.current = lastId;
    railRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [lastId, study]);

  const correctRate = useMemo(() => {
    if (!stats) return 0;
    const att = stats.chaptersProgress.reduce(
      (n, c) => n + c.attemptedCount,
      0,
    );
    const ok = stats.chaptersProgress.reduce((n, c) => n + c.correctCount, 0);
    return att > 0 ? Math.round((ok / att) * 100) : 0;
  }, [stats]);
  const started = stats
    ? stats.chaptersProgress.filter((c) => c.attemptedCount > 0).length
    : 0;
  const hasErrors =
    !!stats &&
    (stats.examsFailed > 0 ||
      stats.weakChapters.length > 0 ||
      stats.recentSessions.some((r) => r.wrongCount > 0));
  const recent = (stats?.recentSessions ?? [])
    .filter((r) => r.completedAt)
    .slice(0, 5);

  // Card quadrate come l'anteprima C3 approvata: 118 con l'esame fissato (ne stanno quasi 3), 200 senza.
  const railSize = examFixed ? RAIL_FIXED : RAIL_FREE;
  // Callback stabili: le card in memo non si ridisegnano a ogni disegno della Home (piano 024).
  const openTopics = useCallback(() => router.push(QUIZ_TOPICS_HREF), [router]);
  const openPractice = useCallback(() => router.push(quizSessionHref({ kind: "practice" })), [router]);
  const openReview = useCallback(() => router.push(quizSessionHref({ kind: "review" })), [router]);
  // Piano 025 §2.8: «In aula» solo se l'autoscuola ha Reglo Aula accesa (`me.companies[].aulaEnabled`).
  const { companies, activeCompanyId } = useSession();
  const aulaEnabled = !!companies.find((c) => c.id === activeCompanyId)?.aulaEnabled;
  // Come «Associa istruttore»: prima lo scanner del QR sullo schermo dell'aula (lo stesso `InstructorQrScanner`),
  // da lì «Inserisci il codice a mano» apre il foglio. Senza fotocamera nel binario, dritti al foglio.
  const openAula = useCallback(
    () => router.push((hasCameraModule() ? "/(tabs)/home/aula-qr" : "/(tabs)/home/aula-entra") as Href),
    [router],
  );
  const renderChapter = useCallback(
    ({ item }: { item: QuizChapterSchedeProgress }) => (
      <ChapterCard chapter={item} size={railSize} prefetch={prefetch} />
    ),
    [railSize, prefetch],
  );
  const studyBlock = (
    <>
      <SectionHeader
        title={last ? "Continua a studiare" : "Comincia a studiare"}
        onPress={openTopics}
        arrowLabel="Tutti gli argomenti"
      />
      <Carousel
        listRef={railRef}
        data={study}
        itemWidth={railSize}
        keyExtractor={chapterKey}
        renderItem={renderChapter}
      />
    </>
  );
  const railBones = (
    <SkRail w={railSize} h={railSize} r={ab(16)} />
  );

  // REG-981: il fascicolo dopo il via. «Rifai la foto» è la protagonista, ma un esame entro 7 giorni resta sopra
  // (allora il fascicolo scende a card piccola). Stesse regole della home Pratica (`dossierSlot`).
  // Piano 018: con le sole richieste della segreteria, dopo l'ultima la card dice «Inviato» per un attimo.
  const dossierState = useHomeDossierState(dossierQuery.data);
  const dossierSlotNow = dossierSlot(dossierState, examFixed && (daysLeft ?? 99) <= 7);
  const openStep = useOpenDossierStep();
  const dossierHeroOn = dossierSlotNow?.hero === 'redo' && !!dossierState?.redo;
  const dossierBlockOn = !!dossierSlotNow && !!dossierState && (!!dossierSlotNow.card || dossierSlotNow.rows.length > 0);

  let step = 0;
  return (
    <TabPage refreshing={refreshing} onRefresh={onRefresh} testID="theory-home">
      {/* Piano 023 M: solo opacità (card con l'ombra: l'ombra definitiva sfuma con la card, come Airbnb). */}
      <Cascade fast={!loading} pending={loading} fadeOnly>
        {/* Piano 018: le card del fascicolo sono condizionali in cima: entrano ed escono con GrowIn (sempre
            montate, niente scatti); da una richiesta all'altra («3 cose» → «2 cose» → «Inviato») il testo cambia
            in dissolvenza (SmoothSwap). */}
        <CascadeItem pop index={step++}>
          <GrowIn show={dossierHeroOn}>
            {dossierHeroOn && dossierState?.redo ? (
              <SmoothSwap swapKey={dossierState.redo.title}>
                <Hero text={redoHeroText({ kind: 'redo', ...dossierState.redo }, openStep)} />
              </SmoothSwap>
            ) : null}
          </GrowIn>
        </CascadeItem>
        <CascadeItem index={step++}>
          <GrowIn show={dossierBlockOn}>
            {dossierBlockOn && dossierSlotNow && dossierState ? (
              <View style={[t.dossierBlock, dossierSlotNow.hero ? t.dossierUnderHero : null]}>
                <View style={homeStyles.pad}>
                  <DossierHomeBlock state={dossierState} slot={dossierSlotNow} onOpen={openStep} />
                </View>
              </View>
            ) : null}
          </GrowIn>
          <GrowIn show={dossierHeroOn && !dossierBlockOn}>
            <View style={t.dossierGap} />
          </GrowIn>
        </CascadeItem>
        {examFixed ? (
          <>
            {/* Esame fissato: la card dell'esame è la protagonista unica (entra col «pop» di Airbnb, piano 023 M). */}
            <CascadeItem
              pop
              index={step++}
              bones={
                <View style={homeStyles.pad}>
                  <SkCard h={HERO_H} r={ab(24)} />
                </View>
              }
            >
              {wheelOnTop ? (
                // Piano allievi/005 fase 8: la ruota del percorso al posto della card esame. La simulazione (stessa forma
                // e stessa icona della riga dell'esame) scende dopo «Comincia a studiare»: mai attaccata alla ruota.
                <TimelineHomeSection />
              ) : upcoming && EXAM_CARD_VARIANT !== "old" ? (
                <View style={homeStyles.pad}>
                  {EXAM_CARD_VARIANT === "A" ? (
                    <ExamTripCard exam={upcoming} onOpen={openExamDetail} onSimulate={openExam} />
                  ) : (
                    <ExamTimeline exam={upcoming} readiness={readiness} onOpen={openExamDetail} onSimulate={openExam} />
                  )}
                </View>
              ) : (
                <ExamHero
                  days={daysLeft}
                  when={examWhen}
                  readiness={readiness}
                  sessions={sessions}
                  onStart={openExam}
                  onOpen={openExamDetail}
                />
              )}
            </CascadeItem>
            <CascadeItem
              index={step++}
              style={homeStyles.section}
              bones={railBones}
            >
              {studyBlock}
            </CascadeItem>
            {wheelOnTop ? (
              <CascadeItem index={step++} style={t.simRow}>
                <View style={homeStyles.pad}>
                  <RowCard
                    icon={QUIZ_ART.exam}
                    title="Simulazione d'esame"
                    subtitle={`30 domande · Sei pronto al ${readiness}%`}
                    onPress={openExam}
                    testID="theory-exam-card"
                  />
                </View>
              </CascadeItem>
            ) : null}
          </>
        ) : (
          <>
            {/* Esame non fissato: protagonista «Continua a studiare», la simulazione subito sotto (livello 2). */}
            <CascadeItem index={step++} bones={railBones}>
              {studyBlock}
            </CascadeItem>
            <CascadeItem
              index={step++}
              style={t.simRow}
              bones={
                <View style={homeStyles.pad}>
                  <SkRowCards n={1} />
                </View>
              }
            >
              <View style={homeStyles.pad}>
                <RowCard
                  icon={QUIZ_ART.exam}
                  title="Simulazione d'esame"
                  subtitle={`30 domande · Sei pronto al ${readiness}%`}
                  onPress={openExam}
                  testID="theory-exam-card"
                />
              </View>
            </CascadeItem>
          </>
        )}

        <CascadeItem
          index={step++}
          style={homeStyles.section}
          bones={<SkRail w={TILE} h={TILE} arrow={0} />}
        >
          <SectionHeader title="Allenati" />
          <View style={t.tiles}>
            <TrainTile
              art={QUIZ_ART.study}
              label="Esercitazione"
              onPress={openPractice}
              testID="theory-practice"
            />
            {hasErrors ? (
              <TrainTile
                art={QUIZ_ART.review}
                label="Ripassa gli errori"
                onPress={openReview}
                testID="theory-review"
              />
            ) : null}
            <TrainTile
              art={QUIZ_ART.topics}
              label="Tutti gli argomenti"
              onPress={openTopics}
              testID="theory-topics"
            />
            {aulaEnabled ? (
              <TrainTile art={QUIZ_ART.aula} label="In aula" onPress={openAula} testID="theory-aula" />
            ) : null}
          </View>
        </CascadeItem>

        {/* Piano allievi/005 (tavola g3): «Il tuo percorso» come riga-card; la riga dice l'ultima tappa, l'esame
            prenotato sta già nella card in cima. Senza timeline non c'è. Stesso indice della sezione dopo: arrivando
            non sposta la cascata. */}
        <CascadeItem index={step}>
          {wheelOnTop ? null : <TimelineRowEntry focus="last" style={t.timelineEntry} />}
        </CascadeItem>

        <CascadeItem
          index={step++}
          style={homeStyles.section}
          bones={<SkStatSection />}
        >
          <SectionHeader title="I tuoi numeri" />
          <View style={homeStyles.pad}>
            <StatBox
              items={[
                { value: `${correctRate}%`, label: "risposte giuste" },
                {
                  value: String(sessions),
                  label: sessions === 1 ? "prova fatta" : "prove fatte",
                },
                {
                  value: `${started}/${stats?.chaptersProgress.length ?? 0}`,
                  label: "argomenti",
                },
              ]}
              testID="theory-stats"
            />
          </View>
        </CascadeItem>

        {stats && stats.weakChapters.length > 0 ? (
          <CascadeItem index={step++} style={homeStyles.section}>
            <SectionHeader title="Da migliorare" />
            <View style={homeStyles.pad}>
              {stats.weakChapters.map((wc) => {
                const ch = topics?.find(
                  (c) => c.chapterNumber === wc.chapterNumber,
                );
                return (
                  <ListRow
                    key={wc.chapterNumber}
                    label={wc.description}
                    subtitle={`Capitolo ${wc.chapterNumber}`}
                    value={`${wc.correctRate}% giuste`}
                    onPress={
                      ch
                        ? () => {
                            // Le schede del capitolo partono prima della navigazione (una sola richiesta).
                            prefetch({ kind: "chapter", id: ch.id });
                            router.push(quizChapterHref(ch.id));
                          }
                        : undefined
                    }
                    testID={`theory-weak-${wc.chapterNumber}`}
                  />
                );
              })}
            </View>
          </CascadeItem>
        ) : null}

        {recent.length ? (
          <CascadeItem index={step++} style={homeStyles.section}>
            <SectionHeader title="Le ultime prove" />
            <View style={homeStyles.pad}>
              {recent.map((r) => (
                <ListRow
                  key={r.id}
                  label={modeLabel(r.mode)}
                  subtitle={[
                    // Quiz del tema: il titolo del tema nella riga grigia, intero (nel titolo della riga si tagliava).
                    r.mode === "TOPIC" || r.mode === "AULA" ? r.topic?.title ?? null : null,
                    shortDate(r.completedAt),
                    r.passed === true
                      ? "Superata"
                      : r.passed === false
                        ? "Non superata"
                        : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  value={`${r.correctCount}/${r.totalQuestions}`}
                  onPress={() => {
                    prefetch({ kind: "result", id: r.id });
                    router.push(quizResultHref(r.id));
                  }}
                  testID={`theory-recent-${r.id}`}
                />
              ))}
            </View>
          </CascadeItem>
        ) : null}
        <View style={t.end} />
      </Cascade>
    </TabPage>
  );
};

/** Card di un capitolo nel carosello: icona del capitolo sul fondo caldo, zoom sulla pagina del capitolo. */
const RAIL_FIXED = ab(118);
const RAIL_FREE = ab(200);
const chapterKey = (c: QuizChapterSchedeProgress) => c.id;

const ChapterCard = memo(function ChapterCard({
  chapter,
  size,
  prefetch,
}: {
  chapter: QuizChapterSchedeProgress;
  size: number;
  prefetch: ReturnType<typeof useQuizPrefetch>;
}) {
  const id = chapter.id;
  const onPressIn = useCallback(() => prefetch({ kind: "chapter", id }), [prefetch, id]);
  const w = size;
  const h = size;
  const done = chapter.completedSchede;
  const line =
    done === 0
      ? `${chapter.totalSchede} schede`
      : done >= chapter.totalSchede
        ? "Completato"
        : `${done} di ${chapter.totalSchede} schede`;
  return (
    <QuizZoomCard
      href={quizChapterHref(chapter.id)}
      cover={<QuizCover art={chapterArt(chapter.chapterNumber)} />}
      w={w}
      h={h}
      title={chapter.description}
      lines={[`Cap. ${chapter.chapterNumber} · ${line}`]}
      rail
      onPressIn={onPressIn}
      accessibilityLabel={`${chapter.description}, capitolo ${chapter.chapterNumber}, ${line}`}
      testID={`theory-chapter-${chapter.chapterNumber}`}
    />
  );
});

/** Card dell'esame fissato: misure fisse, così lo skeleton (`HERO_H`) ha la stessa altezza della card vera. */
const HERO_PAD = ab(24);
const CAL_W = ab(92);
const CAL_H = CAL_W * (128 / 120);
const READY_H = 18 + ab(8) + 4;
const CTA_H = V2_CTA_HEIGHT;
const HERO_H = HERO_PAD * 2 + CAL_H + ab(20) + READY_H + ab(20) + CTA_H;

function ExamHero({
  days,
  when,
  readiness,
  sessions,
  onStart,
  onOpen,
}: {
  days: number;
  when: string | null;
  readiness: number;
  sessions: number;
  onStart: () => void;
  /** REG-1005: il dettaglio dell'esame; assente col backend di prima. */
  onOpen?: () => void;
}) {
  const big = days === 0 ? "Oggi" : days === 1 ? "Domani" : `Tra ${days} giorni`;
  const date = when ? when.charAt(0).toUpperCase() + when.slice(1) : null;
  // Tutta la card si tocca (scala come le card della Pratica); la CTA dentro resta la simulazione.
  return (
    <View style={homeStyles.pad}>
      <PressableScale
        onPress={onOpen}
        disabled={!onOpen}
        style={[t.hero, V2_SHADOW.card]}
        testID="theory-exam-hero"
      >
        <View
          style={t.heroTop}
          accessible
          accessibilityRole={onOpen ? "button" : undefined}
          accessibilityLabel={[`Esame di teoria ${big.toLowerCase()}`, date].filter(Boolean).join(", ")}
        >
          <View style={t.heroText}>
            <Text style={t.heroBig} numberOfLines={1}>
              {big}
            </Text>
            <Text style={t.heroSub}>Esame di teoria</Text>
            {date ? <Text style={t.heroMeta}>{date}</Text> : null}
          </View>
          <ExamCalendar days={days} width={CAL_W} />
        </View>
        <View style={t.ready} accessible accessibilityLabel={`Sei pronto al ${readiness}%`}>
          <View style={t.readyRow}>
            <Text style={t.readyLabel}>Sei pronto al {readiness}%</Text>
            <Text style={t.readyMeta}>
              {sessions === 0 ? "Nessuna prova ancora" : sessions === 1 ? "1 prova fatta" : `${sessions} prove fatte`}
            </Text>
          </View>
          <View style={t.track}>
            <View style={[t.fill, { width: `${Math.max(0, Math.min(100, readiness))}%` }]} />
          </View>
        </View>
        <View style={t.cta}>
          <Button label="Simulazione d'esame" onPress={onStart} testID="theory-exam-start" />
        </View>
      </PressableScale>
    </View>
  );
}

/** Tessera di «Allenati», come i Servizi di Airbnb: icona 3D nel riquadro grigio, nome sotto. */
const TILE = ab(76);
const TrainTile = memo(function TrainTile({
  art,
  label,
  onPress,
  testID,
}: {
  art: ImageSourcePropType;
  label: string;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <PressableScale
      onPress={onPress}
      style={t.tile}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
    >
      <View style={t.tileBox}>
        <Image source={art} style={t.tileArt} resizeMode="contain" accessibilityIgnoresInvertColors />
      </View>
      <Text style={t.tileLabel} numberOfLines={2}>
        {label}
      </Text>
    </PressableScale>
  );
});

const t = StyleSheet.create({
  // REG-981: il blocco del fascicolo (card piccola + righe) sotto «Rifai …» o in cima.
  dossierBlock: { marginBottom: ab(28) },
  dossierUnderHero: { marginTop: ab(16) },
  dossierGap: { height: ab(28) },
  hero: {
    backgroundColor: V2.bg,
    borderRadius: ab(24),
    padding: HERO_PAD,
    height: HERO_H,
  },
  heroTop: { flexDirection: "row", alignItems: "center", height: CAL_H, gap: ab(12) },
  heroText: { flex: 1 },
  heroBig: { ...V2_TYPE.title },
  heroSub: { ...V2_TYPE.body, marginTop: ab(4) },
  heroMeta: { ...V2_TYPE.meta },
  ready: { marginTop: ab(20), height: READY_H },
  readyRow: { flexDirection: "row", justifyContent: "space-between", height: 18 },
  readyLabel: { ...V2_TYPE.meta, color: V2.ink },
  readyMeta: { ...V2_TYPE.meta },
  track: { height: 4, borderRadius: 2, backgroundColor: V2.line, overflow: "hidden", marginTop: ab(8) },
  fill: { height: 4, borderRadius: 2, backgroundColor: V2.ink },
  cta: { marginTop: ab(20) },
  simRow: { marginTop: ab(28) },
  tiles: { flexDirection: "row", gap: ab(12), paddingHorizontal: V2_GUTTER },
  // Tavola g3: la riga-card 20 sotto le tessere di «Allenati», ai margini di pagina.
  timelineEntry: { marginTop: ab(20), marginHorizontal: V2_GUTTER },
  tile: { width: TILE },
  tileBox: {
    width: TILE,
    height: TILE,
    borderRadius: ab(16),
    backgroundColor: "#F7F7F7",
    alignItems: "center",
    justifyContent: "center",
  },
  tileArt: { width: ab(54), height: ab(54) },
  tileLabel: { ...V2_TYPE.footnote, color: V2.ink, textAlign: "center", marginTop: ab(8) },
  end: { height: ab(24) },
});

export default AllievoTheoryHomeScreen;
