import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useStudentPhase } from '../hooks/useStudentPhase';
import { useMyDossier } from '../hooks/queries/useMyDossier';
import { useDoneMoment } from '../fascicolo/useDoneMoment';
import { DossierHomeEntry } from '../components/fascicolo/DossierHomeEntry';
import { useQuiz } from '../context/QuizContext';
import { regloApi } from '../services/regloApi';
import { Cascade, CascadeItem, GrowIn, ListRow, LoadingDots, PressableScale, SectionHeader, SkHomePrimary, SkStatSection, StatBox } from '../components/v2';
import { V2, V2_GAP, V2_GUTTER, V2_RADIUS, V2_TYPE, ab } from '../theme/v2';
import type { QuizChapterProgress, QuizStudentStats } from '../types/regloApi';
import { HomeFrame, Hero, PromoCardView, homeStyles } from './allievoHome/PracticeHome';

/* eslint-disable @typescript-eslint/no-var-requires */
const ART = {
  // Un concetto = un'icona (14/12/2026): esame = la cartellina dell'esame, studio = i libri della teoria
  // (come nella Home in attesa), tempo = l'orologio.
  exam: require('../../assets/vita/esame.png'),
  practice: require('../../assets/web/plan/icon-licenza.png'),
  review: require('../../assets/icons/review-retry.png'),
  countdown: require('../../assets/vita/orologio.png'),
  books: require('../../assets/web/plan/icon-licenza.png'),
};
/* eslint-enable @typescript-eslint/no-var-requires */

/**
 * Home dell'allievo in teoria (piano 004, fase 4), con la cornice della Home
 * pratica: capsula «Tutti gli argomenti» come la ricerca di Esplora; card
 * protagonista = l'esame di teoria se ha la data, altrimenti «Continua a
 * studiare»; poi le due tessere «Pronto per l'esame?», i suggerimenti
 * (riprendi l'argomento, ripassa gli errori), i numeri e i capitoli deboli.
 * Nessuna funzione in meno rispetto alla versione clay.
 */

const formatExamDate = (iso: string | null): string | null => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const t = d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};

const computeDaysLeft = (iso: string | null): number | null => {
  if (!iso) return null;
  const exam = new Date(iso).getTime();
  if (Number.isNaN(exam)) return null;
  return Math.max(0, Math.ceil((exam - Date.now()) / (1000 * 60 * 60 * 24)));
};

type LastTopic = { id: string; chapterNumber: number; description: string };

// OTA-safe: the production binary doesn't bundle async-storage's native module,
// so "last topic" persists in-memory (per session) until the next native build.
let lastTopicMem: LastTopic | null = null;

const saveLastTopic = async (topic: LastTopic) => {
  lastTopicMem = topic;
};

const loadLastTopic = async (): Promise<LastTopic | null> => lastTopicMem;

export const AllievoTheoryHomeScreen: React.FC = () => {
  const router = useRouter();
  // REG-862: fascicolo da completare (modulo «Gestionale» acceso) in cima.
  const dossierQuery = useMyDossier();
  // m13: se l'ultima voce si chiude tornando qui, il momento finale.
  useDoneMoment(dossierQuery.data);
  const dossier = dossierQuery.data?.enabled && !dossierQuery.data.complete ? dossierQuery.data : null;
  const { theoryExamAt } = useStudentPhase();
  const { startSession } = useQuiz();
  const { width } = useWindowDimensions();
  const daysLeft = useMemo(() => computeDaysLeft(theoryExamAt), [theoryExamAt]);
  const examDateLabel = useMemo(() => formatExamDate(theoryExamAt), [theoryExamAt]);

  const [stats, setStats] = useState<QuizStudentStats | null>(null);
  const [chapters, setChapters] = useState<QuizChapterProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [starting, setStarting] = useState<string | null>(null);
  const [lastTopic, setLastTopic] = useState<LastTopic | null>(null);

  const load = useCallback(async () => {
    try {
      const [c, st, lt] = await Promise.all([regloApi.getQuizChapters(), regloApi.getQuizStudentStats(), loadLastTopic()]);
      setChapters(c);
      setStats(st);
      setLastTopic(lt);
    } catch {
      /* silent */
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const correctRate = useMemo(() => {
    if (!stats) return 0;
    const attempted = stats.chaptersProgress.reduce((sum, c) => sum + c.attemptedCount, 0);
    const correct = stats.chaptersProgress.reduce((sum, c) => sum + c.correctCount, 0);
    return attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
  }, [stats]);
  const chaptersRemaining = useMemo(() => (stats ? stats.chaptersProgress.filter((c) => c.attemptedCount === 0).length : 0), [stats]);
  const hasErrors = !!stats && (stats.examsFailed > 0 || stats.weakChapters.length > 0);

  const handleStart = async (mode: 'EXAM' | 'PRACTICE' | 'REVIEW') => {
    if (starting) return;
    setStarting(mode);
    try {
      const r = await regloApi.startQuizSession({ mode });
      startSession({ sessionId: r.sessionId, questions: r.questions, mode, timeLimitSec: r.timeLimitSec });
      router.push('/(tabs)/home/quiz-session');
    } catch {
      /* silent */
    } finally {
      setStarting(null);
    }
  };
  const goTopics = () => router.push('/(tabs)/home/topic-list');
  const openChapter = (id: string) => router.push({ pathname: '/(tabs)/home/scheda-grid', params: { chapterId: id } } as never);
  const continueTopic = () => (lastTopic ? openChapter(lastTopic.id) : goTopics());
  const goExam = () => router.push('/(tabs)/home/exam-schede');

  const study = lastTopic
    ? { title: 'Continua a studiare', sub: `Cap. ${lastTopic.chapterNumber} · ${lastTopic.description}` }
    : { title: 'Comincia a studiare', sub: chapters.length ? chapters.length === 1 ? "1 capitolo da studiare" : `${chapters.length} capitoli da studiare` : 'Tutti gli argomenti' };

  // Protagonista: l'esame con la data; senza, lo studio.
  const exam = daysLeft !== null && examDateLabel;
  const promos: { key: string; title: string; cta: string; onPress: () => void; art: number; busy?: boolean }[] = [];
  if (exam) promos.push({ key: 'study', title: lastTopic ? `Riprendi da qui: ${study.sub}` : 'Comincia dagli argomenti', cta: lastTopic ? 'Continua' : 'Sfoglia', onPress: continueTopic, art: ART.books });
  if (hasErrors) promos.push({ key: 'review', title: 'Ripassa le domande che hai sbagliato', cta: 'Ripassa', onPress: () => handleStart('REVIEW'), art: ART.review, busy: starting === 'REVIEW' });

  const tileW = (width - V2_GUTTER * 2 - V2_GAP) / 2;
  let step = 0;
  return (
    <HomeFrame
      entry={{ label: 'Tutti gli argomenti', icon: 'search', onPress: goTopics }}
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        load();
      }}
      testID="theory-home"
    >
      {/* Skeleton (piano 013): la card protagonista (dipende dall'ultimo argomento) e «I tuoi numeri» con la loro
          forma finché i dati del quiz non ci sono; il resto aspetta nascosto al suo posto, poi una cascata. */}
      <Cascade fast={!loading} pending={loading}>
        {/* Fascicolo da completare: card condizionale in cima (Tiziano 16/12/2026), niente skeleton; se arriva
            dopo il resto cresce in 250 ms (`GrowIn`), il margine sta dentro. */}
        <CascadeItem index={step++}>
          <GrowIn show={!!dossier}>
            {dossier ? (
              <View style={t.dossier}>
                <DossierHomeEntry dossier={dossier} />
              </View>
            ) : null}
          </GrowIn>
        </CascadeItem>

        <CascadeItem index={step++} bones={<SkHomePrimary />}>
          {exam ? (
            <Hero
              text={{
                icon: 'school-outline',
                label: daysLeft === 0 ? 'Esame di teoria · oggi' : `Esame di teoria · tra ${daysLeft} ${daysLeft === 1 ? 'giorno' : 'giorni'}`,
                title: examDateLabel,
                sub: 'Allenati con le schede d\'esame',
                art: ART.countdown,
                action: goExam,
                testID: 'theory-exam-card',
              }}
            />
          ) : (
            <Hero
              text={{
                icon: 'book-outline',
                label: 'Teoria',
                title: study.title,
                sub: study.sub,
                art: ART.books,
                action: continueTopic,
                testID: 'theory-study-card',
              }}
            />
          )}
        </CascadeItem>

        <CascadeItem index={step++} style={homeStyles.section}>
          <SectionHeader title="Pronto per l'esame?" />
          <View style={[homeStyles.rail, t.grid]}>
            <QuizTile w={tileW} art={ART.exam} title="Simulazione" line="Schede d'esame" onPress={goExam} testID="theory-exam" />
            <QuizTile
              w={tileW}
              art={ART.practice}
              title="Esercitazione"
              line="30 domande"
              onPress={() => handleStart('PRACTICE')}
              busy={starting === 'PRACTICE'}
              testID="theory-practice"
            />
          </View>
        </CascadeItem>

        {promos.length ? (
          <CascadeItem index={step++} style={homeStyles.promos}>
            <FlatList
              horizontal
              data={promos}
              keyExtractor={(p) => p.key}
              renderItem={({ item }) => (
                <PromoCardView title={item.title} cta={item.cta} onPress={item.onPress} art={item.art} busy={item.busy} wide={promos.length === 1} testID={`theory-promo-${item.key}`} />
              )}
              showsHorizontalScrollIndicator={false}
              style={homeStyles.promoList}
              contentContainerStyle={homeStyles.promoRail}
              ItemSeparatorComponent={() => <View style={{ width: V2_GAP }} />}
              decelerationRate="fast"
              removeClippedSubviews={false}
            />
          </CascadeItem>
        ) : null}

        <CascadeItem index={step++} style={homeStyles.section} bones={<SkStatSection />}>
          <SectionHeader title="I tuoi numeri" />
          <View style={homeStyles.pad}>
            <StatBox
              items={[
                { value: `${correctRate}%`, label: 'risposte giuste' },
                { value: String(stats?.totalSessions ?? 0), label: 'quiz fatti' },
                { value: `${chapters.length - chaptersRemaining}/${chapters.length}`, label: 'argomenti' },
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
                const ch = chapters.find((c) => c.chapterNumber === wc.chapterNumber);
                return (
                  <ListRow
                    key={wc.chapterNumber}
                    label={wc.description}
                    subtitle={`Capitolo ${wc.chapterNumber}`}
                    value={`${wc.correctRate}%`}
                    onPress={ch ? () => openChapter(ch.id) : undefined}
                    testID={`theory-weak-${wc.chapterNumber}`}
                  />
                );
              })}
            </View>
          </CascadeItem>
        ) : null}
      </Cascade>
    </HomeFrame>
  );
};

/** Tessera quadrata con l'oggetto 3D al centro e la didascalia sotto (come le guide). */
function QuizTile({ w, art, title, line, onPress, busy, testID }: { w: number; art: number; title: string; line: string; onPress: () => void; busy?: boolean; testID: string }) {
  return (
    <PressableScale onPress={onPress} disabled={busy} accessibilityRole="button" accessibilityLabel={`${title}, ${line}`} style={{ width: w }} testID={testID}>
      <View style={[t.tile, { width: w, height: w }]}>
        {busy ? <LoadingDots color={V2.ink} /> : <Image source={art} style={t.art} resizeMode="contain" accessibilityIgnoresInvertColors />}
      </View>
      <Text style={t.caption} numberOfLines={1}>
        {title}
      </Text>
      <Text style={t.line} numberOfLines={1}>
        {line}
      </Text>
    </PressableScale>
  );
}

const t = StyleSheet.create({
  dossier: { marginBottom: ab(24), paddingHorizontal: V2_GUTTER },
  grid: { flexDirection: 'row', gap: V2_GAP },
  tile: { borderRadius: V2_RADIUS, backgroundColor: '#F7F6F3', alignItems: 'center', justifyContent: 'center' },
  art: { width: '52%', height: '52%' },
  caption: { ...V2_TYPE.caption, marginTop: ab(11), paddingHorizontal: ab(4) },
  line: { ...V2_TYPE.footnote, paddingHorizontal: ab(4) },
});

export { saveLastTopic };

export default AllievoTheoryHomeScreen;
