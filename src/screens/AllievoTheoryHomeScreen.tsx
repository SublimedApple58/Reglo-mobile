import React, { memo, useCallback, useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useStudentPhase } from "../hooks/useStudentPhase";
import { useMyDossier } from "../hooks/queries/useMyDossier";
import { useDoneMoment } from "../fascicolo/useDoneMoment";
import { DossierHomeEntry } from "../components/fascicolo/DossierHomeEntry";
import {
  useChaptersSchede,
  useExamSchede,
  useQuizPrefetch,
  useQuizStats,
} from "../hooks/queries/useQuiz";
import {
  Carousel,
  Cascade,
  CascadeItem,
  GrowIn,
  ListRow,
  RowCard,
  SectionHeader,
  SkCover,
  SkRail,
  SkRowCards,
  SkStatSection,
  SkText,
  StatBox,
  TabPage,
  useZoomGeometry,
} from "../components/v2";
import { V2_CAROUSEL, V2_GUTTER, ab } from "../theme/v2";
import type { QuizChapterSchedeProgress } from "../types/regloApi";
import { homeStyles } from "./allievoHome/PracticeHome";
import { QuizZoomCard } from "./quiz/QuizZoomCard";
import {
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
 * Home dell'allievo in TEORIA = tab «Quiz» (piano 014, rifatta da zero sul design system v2, come Airbnb
 * Esperienze). In cima il titolo grande «Quiz» che collassa scorrendo (`TabPage`, come Viaggi e Preferiti di
 * Airbnb: niente capsula di ricerca, qui non si cerca niente; Tiziano 16/12/2026) e, se c'è, il fascicolo da
 * completare. «Tutti gli argomenti» si apre dalla freccia di «Continua a studiare». Poi UNA protagonista: la card «Simulazione d'esame», che con lo ZOOM diventa la pagina delle
 * schede d'esame. Sotto: il carosello «Continua a studiare» (card zoom dei capitoli, l'ultimo aperto per
 * primo), «Allenati» (esercitazione, ripasso degli errori), i numeri, «Da migliorare» e le ultime prove.
 * I dati vengono dalla cache persistita; le pagine che si aprono di qui si precaricano al caricamento.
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
  const dossierQuery = useMyDossier();
  useDoneMoment(dossierQuery.data);
  const dossier =
    dossierQuery.data?.enabled && !dossierQuery.data.complete
      ? dossierQuery.data
      : null;
  const { theoryExamAt } = useStudentPhase();
  const { cardW, imgH } = useZoomGeometry();
  const last = useLastTopic();

  const topicsQ = useChaptersSchede();
  const statsQ = useQuizStats();
  const examQ = useExamSchede();
  const prefetch = useQuizPrefetch();
  const [refreshing, setRefreshing] = useState(false);

  const topics = topicsQ.data;
  const stats = statsQ.data;
  const exam = examQ.data;
  const loading = !topics || !stats;

  // Ciò che si apre dalla Home è già in cache prima del tocco: l'ultimo capitolo (gli altri alla pressione).
  useEffect(() => {
    if (last) prefetch({ kind: "chapter", id: last.id });
  }, [last, prefetch]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    Promise.allSettled([
      topicsQ.refetch(),
      statsQ.refetch(),
      examQ.refetch(),
    ]).finally(() => setRefreshing(false));
  }, [topicsQ, statsQ, examQ]);

  const daysLeft = daysUntil(theoryExamAt);
  const examWhen = examDay(theoryExamAt);
  const passedExam = exam?.summary.passedCount ?? 0;
  const examLines = [
    examWhen ? `Esame ${examWhen}` : "30 domande in 20 minuti",
    stats && stats.totalSessions > 0 && stats.readinessScore >= 30
      ? `Sei pronto al ${Math.round(stats.readinessScore)}%`
      : exam
        ? `${passedExam} di ${exam.summary.totalSchede} schede superate`
        : null,
  ];
  const examLabel =
    daysLeft === null
      ? null
      : daysLeft === 0
        ? "Esame oggi"
        : daysLeft === 1
          ? "Esame domani"
          : daysLeft <= 60
            ? `Tra ${daysLeft} giorni`
            : null;

  const study = useMemo(
    () => (topics ? studyOrder(topics, last) : []),
    [topics, last],
  );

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

  let step = 0;
  return (
    <TabPage
      title="Quiz"
      refreshing={refreshing}
      onRefresh={onRefresh}
      testID="theory-home"
    >
      <Cascade fast={!loading} pending={loading}>
        {/* Fascicolo da completare: condizionale in cima, niente skeleton (§4.3), cresce in 250 ms. */}
        <CascadeItem index={step++}>
          <GrowIn show={!!dossier}>
            {dossier ? (
              <View style={t.dossier}>
                <DossierHomeEntry dossier={dossier} />
              </View>
            ) : null}
          </GrowIn>
        </CascadeItem>

        {/* La protagonista: la simulazione d'esame, zoom sulla pagina delle schede d'esame. */}
        <CascadeItem index={step++} bones={<ExamCardBones h={imgH} />}>
          <View style={homeStyles.pad}>
            <QuizZoomCard
              href={QUIZ_EXAM_HREF}
              cover={<QuizCover art={QUIZ_ART.exam} />}
              w={cardW}
              h={imgH}
              big
              title="Simulazione d'esame"
              lines={examLines}
              label={examLabel}
              onPressIn={() => prefetch({ kind: "exam" })}
              accessibilityLabel={["Simulazione d'esame", ...examLines]
                .filter(Boolean)
                .join(", ")}
              testID="theory-exam-card"
            />
          </View>
        </CascadeItem>

        <CascadeItem
          index={step++}
          style={homeStyles.section}
          bones={<SkRail w={V2_CAROUSEL.large.w} h={V2_CAROUSEL.large.h} />}
        >
          <SectionHeader
            title={last ? "Continua a studiare" : "Comincia a studiare"}
            onPress={() => router.push(QUIZ_TOPICS_HREF)}
            arrowLabel="Tutti gli argomenti"
          />
          <Carousel
            data={study}
            keyExtractor={(c) => c.id}
            renderItem={({ item }) => (
              <ChapterCard
                chapter={item}
                onPressIn={() => prefetch({ kind: "chapter", id: item.id })}
              />
            )}
          />
        </CascadeItem>

        <CascadeItem
          index={step++}
          style={homeStyles.section}
          bones={
            <View style={homeStyles.pad}>
              <SkRowCards n={hasErrors ? 2 : 1} title />
            </View>
          }
        >
          <SectionHeader title="Allenati" />
          <View style={[homeStyles.pad, t.cards]}>
            <RowCard
              icon={QUIZ_ART.study}
              title="Esercitazione"
              subtitle="30 domande a caso, la risposta subito"
              onPress={() => router.push(quizSessionHref({ kind: "practice" }))}
              testID="theory-practice"
            />
            {hasErrors ? (
              <RowCard
                icon={QUIZ_ART.review}
                title="Ripassa gli errori"
                subtitle="Le domande che hai sbagliato"
                onPress={() => router.push(quizSessionHref({ kind: "review" }))}
                testID="theory-review"
              />
            ) : null}
          </View>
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
                  value: String(stats?.totalSessions ?? 0),
                  label:
                    stats?.totalSessions === 1 ? "prova fatta" : "prove fatte",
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
                      ch ? () => router.push(quizChapterHref(ch.id)) : undefined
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
const ChapterCard = memo(function ChapterCard({
  chapter,
  onPressIn,
}: {
  chapter: QuizChapterSchedeProgress;
  onPressIn: () => void;
}) {
  const { w, h } = V2_CAROUSEL.large;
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
      onPressIn={onPressIn}
      accessibilityLabel={`${chapter.description}, capitolo ${chapter.chapterNumber}, ${line}`}
      testID={`theory-chapter-${chapter.chapterNumber}`}
    />
  );
});

function ExamCardBones({ h }: { h: number }) {
  return (
    <View style={homeStyles.pad}>
      <SkCover h={h} />
      <SkText w="52%" line={ab(20)} h={ab(14)} style={{ marginTop: ab(12) }} />
      <SkText w="40%" line={ab(20)} h={ab(12)} />
      <SkText w="34%" line={ab(20)} h={ab(12)} />
    </View>
  );
}

const t = StyleSheet.create({
  dossier: { marginBottom: ab(24), paddingHorizontal: V2_GUTTER },
  cards: { gap: ab(12) },
  end: { height: ab(24) },
});

export default AllievoTheoryHomeScreen;
