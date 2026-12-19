import React, { memo, useCallback, useEffect, useRef } from 'react';
import { FadeImage } from '../components/FadeImage';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BackArrow,
  Button,
  Cascade,
  CascadeItem,
  ConfettiBurst,
  ListRow,
  PressableScale,
  RowCard,
  SkRows,
  SkStatBox,
  SkText,
  StatBox,
  Bone,
} from '../components/v2';
import { useTabBarCover } from '../components/sheetPresence';
import { useTabPageReserve } from '../components/tabBarSpace';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../theme/v2';
import * as Haptics from '../utils/haptics';
import { useQuiz } from '../context/QuizContext';
import { useQuizResult } from '../hooks/queries/useQuiz';
import { quizHintStore } from '../stores/quizHintStore';
import type { QuizQuestionWithAnswer, QuizSessionResult } from '../types/regloApi';
import { useTheoryPrefetch } from '../hooks/queries/useTheory';
import { QUIZ_ART, chapterArt, durationWords, modeLabel } from './quiz/quizUi';
import { quizSessionHref, theoryTopicHref } from './quiz/quizNav';

/**
 * Com'è andata (piano 014): la pagina finale dei passi di Airbnb. Al centro l'icona 3D (trofeo se superata,
 * piantina se no, i libri per gli allenamenti), il titolo e la prova; i numeri nel riquadro grigio; poi i
 * capitoli e «Da rivedere» (ogni domanda sbagliata apre il foglio con immagine, risposta giusta e spiegazione);
 * «Allenati ancora» (ripasso degli errori, nuova esercitazione). In fondo «Fatto», nero.
 *
 * Si arriva sostituendo la domanda (fine prova) o col push da una scheda superata / «Le ultime prove».
 */

const titleFor = (r: QuizSessionResult): string => {
  if (r.mode === 'SCHEDA' || r.mode === 'SCHEDA_ESAME' || r.mode === 'EXAM') {
    if (r.passed === true) return r.mode === 'SCHEDA' ? 'Scheda superata' : 'Superata, come all\'esame';
    if (r.passed === false) return 'Non superata';
  }
  if (r.mode === 'PRACTICE') return 'Esercitazione finita';
  if (r.mode === 'REVIEW') return 'Ripasso finito';
  if (r.mode === 'CHAPTER') return 'Allenamento finito';
  if (r.mode === 'TOPIC') return 'Quiz del tema finito';
  if (r.mode === 'AULA') return 'Quiz in aula finito';
  return 'Prova finita';
};

const lineFor = (r: QuizSessionResult): string => {
  // Quiz in aula: il titolo dice già cos'era; la riga c'è solo col tema scelto dall'istruttore.
  if (r.mode === 'AULA') return r.topic?.title ?? '';
  const what = modeLabel(r.mode, r.schedaNumber);
  const where =
    r.mode === 'SCHEDA' && r.chapterDescription
      ? ` · ${r.chapterDescription}`
      : r.mode === 'TOPIC' && r.topic
        ? ` · ${r.topic.title}`
        : '';
  const errors = r.wrongCount;
  const verdict =
    r.passed === false
      ? errors > 3
        ? `${errors} errori: se ne possono fare al massimo 3.`
        : 'Non hai risposto a tutte in tempo.'
      : r.passed === true
        ? errors === 0
          ? 'Nessun errore.'
          : errors === 1
            ? 'Un solo errore.'
            : `${errors} errori, entro i 3 concessi.`
        : null;
  return [`${what}${where}`, verdict].filter(Boolean).join('\n');
};

export const QuizResultsScreen = () => {
  const router = useRouter();
  const navigation = useNavigation();
  const prefetchTheory = useTheoryPrefetch();
  const insets = useSafeAreaInsets();
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { clearSession } = useQuiz();
  useTabBarCover(true);
  const reserve = useTabPageReserve(useRoute().name);
  const q = useQuizResult(sessionId);
  const r = q.data;
  const loading = !r;
  const cheered = useRef(false);

  useEffect(() => {
    clearSession();
  }, [clearSession]);

  useEffect(() => {
    if (r && !cheered.current) {
      cheered.current = true;
      if (r.passed === true) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  }, [r]);

  const art = !r
    ? null
    : r.passed === true
      ? QUIZ_ART.passed
      : r.passed === false
        ? QUIZ_ART.failed
        : r.mode === 'AULA'
          ? QUIZ_ART.aula
          : QUIZ_ART.study;
  const skipped = r ? r.skippedCount ?? Math.max(0, r.totalQuestions - r.correctCount - r.wrongCount) : 0;
  const duration = r
    ? durationWords(r.durationSec ?? (r.completedAt ? Math.round((new Date(r.completedAt).getTime() - new Date(r.startedAt).getTime()) / 1000) : null))
    : null;
  const repeated = r ? r.wrongAnswers.filter((w) => (w.wrongCount ?? 0) > 1).length : 0;

  // Stabile: le righe «Da rivedere» sono in memo.
  const openWrong = useCallback(
    (w: QuizQuestionWithAnswer) => {
      quizHintStore.set({
        title: w.hint?.title ?? '',
        descriptionHtml: w.hint?.descriptionHtml ?? '',
        question: w.questionText,
        imageUrl: w.imageUrl,
        correctAnswer: w.correctAnswer,
        theoryTopic: w.theoryTopic ?? null,
      });
      // La lezione si scalda mentre il foglio sale: «Ripassa il tema» la apre già piena.
      if (w.theoryTopic) prefetchTheory({ kind: 'topic', chapter: w.theoryTopic.chapterNumber, slug: w.theoryTopic.slug });
      router.push('/(tabs)/home/quiz-hint');
    },
    [router, prefetchTheory],
  );

  // Quiz del tema (piano 025 §2.7): rifarlo sostituisce questa pagina; «Torna al tema» è un pop se il tema è proprio
  // sotto (si arriva dalla lezione), altrimenti (dallo storico) la lezione prende il posto di questa pagina.
  const topic = r?.mode === 'TOPIC' ? r.topic ?? null : null;
  const topicBelow = useCallback(() => {
    const st = navigation.getState();
    const prev = st?.routes[(st.index ?? 0) - 1] as { name?: string; params?: { slug?: string } } | undefined;
    return !!topic && prev?.name === 'teoria-tema' && prev.params?.slug === topic.slug;
  }, [navigation, topic]);
  const redoTopic = useCallback(() => {
    if (!topic) return;
    router.replace(quizSessionHref({ kind: 'topic', topicId: topic.id, chapter: String(topic.chapterNumber), slug: topic.slug, title: topic.title }));
  }, [router, topic]);
  const backToTopic = useCallback(() => {
    if (!topic) return;
    if (topicBelow()) router.back();
    else router.replace(theoryTopicHref(topic.chapterNumber, topic.slug, topic.title));
  }, [router, topic, topicBelow]);

  return (
    <View style={s.root} testID="quiz-results">
      <StatusBar style="dark" />
      <View style={[s.bar, { paddingTop: insets.top }]}>
        <BackArrow onPress={() => router.back()} testID="quiz-results-back" />
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: ab(130) }} showsVerticalScrollIndicator={false}>
        {/* `still`: risultato già in cache (precaricato da «Le ultime prove» o da una scheda superata) = pagina
            piena dentro il push, senza ossi né cascata (piano 024). */}
        <Cascade fast={!loading} pending={loading} still>
          <CascadeItem index={0} bones={<HeadBones />}>
            <View style={s.head}>
              {art ? <Image source={art} style={s.art} resizeMode="contain" accessibilityIgnoresInvertColors /> : null}
              <Text style={s.title} accessibilityRole="header">
                {r ? titleFor(r) : ' '}
              </Text>
              {r && !lineFor(r) ? null : <Text style={s.line}>{r ? lineFor(r) : ' '}</Text>}
            </View>
          </CascadeItem>
          <CascadeItem index={1} style={s.pad} bones={<SkStatBox top={ab(28)} />}>
            <StatBox
              style={s.stats}
              items={[
                { value: `${r?.correctCount ?? 0}/${r?.totalQuestions ?? 0}`, label: 'giuste' },
                { value: `${r?.wrongCount ?? 0}`, label: r?.wrongCount === 1 ? 'errore' : 'errori' },
                skipped > 0 ? { value: `${skipped}`, label: 'senza risposta' } : { value: duration ?? '—', label: 'tempo' },
              ]}
              testID="quiz-results-stats"
            />
          </CascadeItem>

          {r && r.chaptersBreakdown.length > 1 ? (
            <CascadeItem index={2} style={s.pad}>
              <Text style={s.section}>Per capitolo</Text>
              {r.chaptersBreakdown.map((c) => (
                <ListRow key={c.chapterNumber} label={c.description} subtitle={`Capitolo ${c.chapterNumber}`} value={`${c.correct}/${c.total}`} noChevron />
              ))}
            </CascadeItem>
          ) : null}

          {/*
            Sempre lo stesso blocco (prima erano due rami diversi: all'arrivo dei dati gli ossi sparivano di botto
            invece di sfumare). Senza errori niente ossi (`null`) e niente contenuto.
          */}
          <CascadeItem
            index={3}
            style={s.pad}
            bones={loading || r.wrongAnswers.length ? <SkRows n={3} thumb={ab(64)} lines={2} /> : null}
          >
            {r && r.wrongAnswers.length ? (
              <>
                <Text style={s.section}>Da rivedere</Text>
                {repeated > 0 ? (
                  <Text style={s.sectionLine}>{repeated === 1 ? 'Una l\'hai sbagliata più volte.' : `${repeated} le hai sbagliate più volte.`}</Text>
                ) : null}
                {r.wrongAnswers.map((w, i) => (
                  <WrongRow key={w.id} w={w} first={i === 0} onPress={openWrong} />
                ))}
              </>
            ) : null}
          </CascadeItem>

          {r && topic ? (
            <CascadeItem index={4} style={s.pad}>
              <Text style={s.section}>Allenati ancora</Text>
              <View style={s.cards}>
                <RowCard
                  icon={QUIZ_ART.study}
                  title="Rifai il quiz del tema"
                  subtitle="Domande nuove sullo stesso tema"
                  onPress={redoTopic}
                  testID="quiz-results-redo-topic"
                />
                <RowCard
                  icon={chapterArt(topic.chapterNumber)}
                  title={topicBelow() ? 'Torna al tema' : 'Apri il tema'}
                  subtitle={topic.title}
                  onPress={backToTopic}
                  testID="quiz-results-topic"
                />
              </View>
            </CascadeItem>
          ) : r ? (
            <CascadeItem index={4} style={s.pad}>
              <Text style={s.section}>Allenati ancora</Text>
              <View style={s.cards}>
                {r.wrongCount > 0 ? (
                  <RowCard
                    icon={QUIZ_ART.review}
                    title="Ripassa gli errori"
                    subtitle="Le domande che hai sbagliato"
                    onPress={() => router.replace(quizSessionHref({ kind: 'review' }))}
                    testID="quiz-results-review"
                  />
                ) : null}
                <RowCard
                  icon={QUIZ_ART.study}
                  title="Nuova esercitazione"
                  subtitle="30 domande a caso, la risposta subito"
                  onPress={() => router.replace(quizSessionHref({ kind: 'practice' }))}
                  testID="quiz-results-practice"
                />
              </View>
            </CascadeItem>
          ) : null}
        </Cascade>
      </ScrollView>
      <View style={[s.footer, { bottom: -reserve, paddingBottom: Math.max(insets.bottom, ab(16)) }]}>
        <Button label="Fatto" onPress={() => router.back()} testID="quiz-results-done" />
      </View>
      {r?.passed === true ? <ConfettiBurst /> : null}
    </View>
  );
};

/** Una domanda sbagliata: miniatura dell'immagine (se c'è), la domanda, la risposta giusta. Apre il foglio. */
const WrongRow = memo(function WrongRow({ w, first, onPress }: { w: QuizQuestionWithAnswer; first: boolean; onPress: (w: QuizQuestionWithAnswer) => void }) {
  const times = (w.wrongCount ?? 0) > 1 ? ` · sbagliata ${w.wrongCount} volte` : '';
  return (
    <PressableScale onPress={() => onPress(w)} accessibilityRole="button" accessibilityLabel={`${w.questionText}. Risposta giusta: ${w.correctAnswer ? 'Vero' : 'Falso'}`} style={[s.row, !first && s.rowLine]}>
      {w.imageUrl ? (
        <View style={s.thumb}>
          <FadeImage source={{ uri: w.imageUrl }} style={s.thumbImg} resizeMode="contain" skeleton={false} />
        </View>
      ) : null}
      <View style={s.rowText}>
        <Text style={s.rowTitle} numberOfLines={2}>
          {w.questionText}
        </Text>
        <Text style={s.rowSub} numberOfLines={1}>{`Risposta giusta: ${w.correctAnswer ? 'Vero' : 'Falso'}${times}`}</Text>
      </View>
    </PressableScale>
  );
});

function HeadBones() {
  return (
    <View style={s.head}>
      <Bone w={ab(120)} h={ab(120)} r={ab(24)} />
      <SkText w={ab(200)} line={ab(30)} h={ab(22)} style={{ marginTop: ab(24) }} />
      <SkText w={ab(160)} line={ab(22)} h={ab(13)} style={{ marginTop: ab(8) }} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  bar: { minHeight: ab(52), justifyContent: 'center', paddingHorizontal: ab(16), boxSizing: 'content-box' },
  head: { alignItems: 'center', paddingHorizontal: V2_GUTTER, paddingTop: ab(8) },
  art: { width: ab(120), height: ab(120) },
  title: { ...V2_TYPE.title, textAlign: 'center', marginTop: ab(24) },
  line: { ...V2_TYPE.callout, textAlign: 'center', marginTop: ab(8) },
  pad: { paddingHorizontal: V2_GUTTER },
  stats: { marginTop: ab(28) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(36), marginBottom: ab(8) },
  sectionLine: { ...V2_TYPE.meta, marginBottom: ab(8) },
  cards: { gap: ab(12), marginTop: ab(8) },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(16) },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: V2.line },
  thumb: { width: ab(64), height: ab(64), borderRadius: ab(12), backgroundColor: '#F7F7F7', alignItems: 'center', justifyContent: 'center', padding: ab(8) },
  thumbImg: { width: '100%', height: '100%' },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { ...V2_TYPE.body, lineHeight: ab(22) },
  rowSub: { ...V2_TYPE.meta, marginTop: ab(4) },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: V2_GUTTER,
    paddingTop: ab(16),
    backgroundColor: V2.bg,
    borderTopWidth: StyleSheet.hairlineWidth * 2,
    borderTopColor: V2.line,
  },
});

export default QuizResultsScreen;
