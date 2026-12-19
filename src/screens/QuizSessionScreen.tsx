import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, InteractionManager, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bone, Button, Cascade, CascadeItem, CloseX, EmptyMoment, PressableScale, SkText } from '../components/v2';
import { FadeImage } from '../components/FadeImage';
import { useTabBarCover } from '../components/sheetPresence';
import { useTabPageReserve } from '../components/tabBarSpace';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../theme/v2';
import { V2_FONT } from '../theme/fonts';
import * as Haptics from '../utils/haptics';
import { regloApi } from '../services/regloApi';
import { quizHintStore } from '../stores/quizHintStore';
import { useQuizInvalidate, useQuizPrefetch } from '../hooks/queries/useQuiz';
import { useTheoryPrefetch } from '../hooks/queries/useTheory';
import { ReviewTopicRow } from '../components/theory/ReviewTopicRow';
import type { QuizQuestionWithAnswer, QuizSessionMode, QuizTheoryTopicRef } from '../types/regloApi';
import { QUIZ_ART, QUIZ_RIGHT, QUIZ_RIGHT_SOFT, QUIZ_WRONG, QUIZ_WRONG_SOFT, modeLabel } from './quiz/quizUi';
import { quizResultHref, type QuizStart } from './quiz/quizNav';

/**
 * La domanda (piano 014), rifatta sul modello dei passi della recensione di Airbnb: in alto la X e «3 di 30», in
 * mezzo l'immagine su fondo grigio e la domanda come titolo, sotto due tessere «Vero» e «Falso»; in fondo la barra
 * sottile dell'avanzamento e «Avanti». Fra una domanda e l'altra la pagina scorre in orizzontale (250 ms, niente
 * rimbalzo).
 *
 * - Allenamento (esercitazione, ripasso, capitolo, schede di capitolo): il tocco risponde, la tessera si colora
 *   (verde/rosso Airbnb) con l'haptic, sotto «Giusto · 3 di fila» o la risposta giusta e «Perché?» (spiegazione
 *   in form sheet). Scheda di capitolo: al 4° errore è finita.
 * - Esame (schede d'esame, simulazione): come all'esame vero niente esito; la tessera scelta ha il filo nero, si
 *   può cambiare idea, «Avanti» conferma. Tempo che scende in alto a destra (rosso nell'ultimo minuto).
 *
 * La pagina si apre SUBITO con lo skeleton e la prova parte dietro (prima l'animazione, poi il contenuto).
 */

const MAX_ERRORS = 3;

type Answer = { choice: boolean; correct: boolean };
type Loaded = {
  sessionId: string;
  mode: QuizSessionMode;
  questions: (QuizQuestionWithAnswer & { answered?: { studentAnswer: boolean; isCorrect: boolean } | null })[];
  timeLimitSec: number | null;
  startedAt: number;
  n: number | null;
};

const isExamMode = (m: QuizSessionMode) => m === 'EXAM' || m === 'SCHEDA_ESAME';

async function startSession(p: QuizStart): Promise<Loaded> {
  const now = Date.now();
  switch (p.kind) {
    case 'exam': {
      const r = await regloApi.startExamSchedaSession(p.schedaId);
      return { sessionId: r.sessionId, mode: 'SCHEDA_ESAME', questions: r.questions, timeLimitSec: r.timeLimitSec, startedAt: now, n: r.schedaNumber };
    }
    case 'scheda': {
      const r = await regloApi.startSchedaSession(p.schedaId);
      return { sessionId: r.sessionId, mode: 'SCHEDA', questions: r.questions, timeLimitSec: null, startedAt: now, n: r.schedaNumber };
    }
    case 'chapter': {
      const r = await regloApi.startQuizSession({ mode: 'CHAPTER', chapterId: p.chapterId });
      return { sessionId: r.sessionId, mode: 'CHAPTER', questions: r.questions, timeLimitSec: r.timeLimitSec, startedAt: now, n: null };
    }
    case 'topic': {
      const r = await regloApi.startQuizSession({ mode: 'TOPIC', topicId: p.topicId });
      return { sessionId: r.sessionId, mode: 'TOPIC', questions: r.questions, timeLimitSec: r.timeLimitSec, startedAt: now, n: null };
    }
    case 'review': {
      const r = await regloApi.startQuizSession({ mode: 'REVIEW' });
      return { sessionId: r.sessionId, mode: 'REVIEW', questions: r.questions, timeLimitSec: r.timeLimitSec, startedAt: now, n: null };
    }
    default: {
      const r = await regloApi.startQuizSession({ mode: 'PRACTICE' });
      return { sessionId: r.sessionId, mode: 'PRACTICE', questions: r.questions, timeLimitSec: r.timeLimitSec, startedAt: now, n: null };
    }
  }
}

export const QuizSessionScreen = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<Record<string, string>>();
  const start = useMemo(() => ({ ...params, n: params.n ? Number(params.n) : undefined }) as unknown as QuizStart, []); // eslint-disable-line react-hooks/exhaustive-deps
  useTabBarCover(true);
  const reserve = useTabPageReserve(useRoute().name);
  const invalidate = useQuizInvalidate();
  const prefetch = useQuizPrefetch();
  const prefetchTheory = useTheoryPrefetch();

  const [s, setS] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, Answer>>({});
  // «Ripassa il tema»: il tema di ogni domanda arriva con la risposta del server (piano 025 §2.6).
  const [topics, setTopics] = useState<Record<number, QuizTheoryTopicRef>>({});
  const [pending, setPending] = useState<boolean | null>(null); // esame: scelta non ancora confermata
  // «Avanti» toccato sulla domanda corrente: la barra avanza ora, non alla risposta (Tiziano 19/12/2026).
  const [stepped, setStepped] = useState(false);
  const [streak, setStreak] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  // Avvio dietro la transizione: la pagina entra subito, i dati arrivano dopo.
  useEffect(() => {
    let alive = true;
    setFailed(false);
    const task = InteractionManager.runAfterInteractions(() => {
      startSession(start)
        .then((r) => {
          if (!alive) return;
          const done: Record<number, Answer> = {};
          r.questions.forEach((q, i) => {
            if (q.answered) done[i] = { choice: q.answered.studentAnswer, correct: q.answered.isCorrect };
          });
          const first = r.questions.findIndex((_, i) => !done[i]);
          setAnswers(done);
          setIndex(first === -1 ? 0 : first);
          if (r.timeLimitSec) setTimeLeft(r.timeLimitSec);
          setS(r);
        })
        .catch(() => alive && setFailed(true));
    });
    return () => {
      alive = false;
      task.cancel();
    };
  }, [start, round]);

  const exam = !!s && isExamMode(s.mode);
  const total = s?.questions.length ?? 0;
  const wrong = useMemo(() => Object.values(answers).filter((a) => !a.correct).length, [answers]);
  const right = useMemo(() => Object.values(answers).filter((a) => a.correct).length, [answers]);
  const answeredCount = Object.keys(answers).length;
  const current = s?.questions[index] ?? null;
  const answer = answers[index] ?? null;
  // Scheda di capitolo (e simulazione libera): al 4° errore la prova è finita.
  const knockedOut = !!s && (s.mode === 'SCHEDA' || s.mode === 'EXAM') && wrong > MAX_ERRORS;

  const finish = useCallback(async () => {
    if (!s || finishing) return;
    setFinishing(true);
    if (!knockedOut) {
      try {
        await regloApi.completeQuizSession(s.sessionId);
      } catch {
        /* il risultato si legge comunque */
      }
    }
    /*
     * Piano 024: il risultato si legge SOTTO i puntini del bottone, prima di navigare (una sola richiesta, condivisa
     * con la pagina): «Com'è andata» entra già piena, senza ossi. Al massimo 2,5 s, poi si va comunque (skeleton).
     */
    await Promise.race([prefetch({ kind: 'result', id: s.sessionId }).catch(() => {}), new Promise((ok) => setTimeout(ok, 2500))]);
    invalidate();
    router.replace(quizResultHref(s.sessionId));
  }, [s, finishing, knockedOut, invalidate, router, prefetch]);

  // Tempo dell'esame.
  useEffect(() => {
    if (!s?.timeLimitSec) return undefined;
    const id = setInterval(() => {
      const left = Math.max(0, s.timeLimitSec! - Math.floor((Date.now() - s.startedAt) / 1000));
      setTimeLeft(left);
      if (left === 0) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [s]);
  useEffect(() => {
    if (timeLeft === 0) finish();
  }, [timeLeft]); // eslint-disable-line react-hooks/exhaustive-deps

  // Passaggio di domanda: esce a sinistra, entra da destra (250 ms in tutto, ease-out, niente rimbalzo).
  const x = useSharedValue(0);
  const o = useSharedValue(1);
  const pageStyle = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateX: x.value }] }));
  const swapTo = useCallback(
    (i: number) => {
      setIndex(i);
      setPending(null);
      setStepped(false);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      x.value = ab(28);
      x.value = withTiming(0, { duration: 170, easing: Easing.out(Easing.cubic) });
      o.value = withTiming(1, { duration: 170 });
    },
    [x, o],
  );
  const goTo = useCallback(
    (i: number) => {
      x.value = withTiming(-ab(28), { duration: 110, easing: Easing.in(Easing.quad) });
      o.value = withTiming(0, { duration: 110 }, (ok) => {
        if (ok) runOnJS(swapTo)(i);
      });
    },
    [x, o, swapTo],
  );

  const nextIndex = useCallback(
    (done: Record<number, Answer>) => {
      if (!s) return -1;
      const after = s.questions.findIndex((_, i) => i > index && !done[i]);
      if (after !== -1) return after;
      return s.questions.findIndex((_, i) => !done[i]);
    },
    [s, index],
  );

  const submit = (choice: boolean) => {
    if (!s || !current) return;
    const correct = choice === current.correctAnswer;
    const done = { ...answers, [index]: { choice, correct } };
    setAnswers(done);
    const at = index;
    const showsOutcome = !isExamMode(s.mode);
    regloApi
      .submitQuizAnswer(s.sessionId, { questionId: current.id, answer: choice })
      .then((r) => {
        const t = r.theoryTopic ?? null;
        if (!t || !showsOutcome) return;
        setTopics((m) => ({ ...m, [at]: t }));
        // Sbagliata: la lezione si scalda subito, così «Ripassa il tema» apre il foglio già pieno.
        if (!correct) prefetchTheory({ kind: 'topic', chapter: t.chapterNumber, slug: t.slug });
      })
      .catch(() => {});
    return done;
  };

  const chooseNow = (choice: boolean) => {
    if (!s || !current || answer || finishing) return;
    if (exam) {
      Haptics.selectionAsync().catch(() => {});
      setPending(choice);
      return;
    }
    const correct = choice === current.correctAnswer;
    Haptics.notificationAsync(correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
    setStreak((n) => (correct ? n + 1 : 0));
    submit(choice);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 220);
  };

  const onNext = () => {
    if (!s) return;
    let done = answers;
    if (exam) {
      if (pending === null) return;
      done = submit(pending) ?? answers;
    }
    setStepped(true);
    if (knockedOut) return finish();
    const i = nextIndex(done);
    if (i === -1) finish();
    else goTo(i);
  };

  const onClose = () => {
    if (!s || answeredCount === 0) {
      if (s) regloApi.abandonQuizSession(s.sessionId).catch(() => {});
      router.back();
      return;
    }
    Alert.alert('Vuoi uscire dalla prova?', s.mode === 'SCHEDA' || s.mode === 'SCHEDA_ESAME' ? 'La scheda resta in corso: la riprendi da dove eri.' : 'Le risposte date finora non contano.', [
      { text: 'Continua', style: 'cancel' },
      {
        text: 'Esci',
        style: 'destructive',
        onPress: () => {
          if (s.mode !== 'SCHEDA' && s.mode !== 'SCHEDA_ESAME') regloApi.abandonQuizSession(s.sessionId).catch(() => {});
          invalidate();
          router.back();
        },
      },
    ]);
  };

  const hintNow = () => {
    if (!current?.hint) return;
    quizHintStore.set({ title: current.hint.title, descriptionHtml: current.hint.descriptionHtml, theoryTopic: topics[index] ?? null });
    router.push('/(tabs)/home/quiz-hint');
  };

  /*
   * Piano 024: callback STABILI per la domanda in memo. Prima cambiavano a ogni disegno, e nella simulazione il
   * tempo che scende (un disegno al secondo) ridisegnava domanda, immagine e tessere ogni secondo.
   */
  const latest = useRef({ chooseNow, hintNow });
  latest.current = { chooseNow, hintNow };
  const onChoose = useCallback((c: boolean) => latest.current.chooseNow(c), []);
  const openHint = useCallback(() => latest.current.hintNow(), []);

  // Testata: a destra il tempo (esame), gli errori (scheda) o le giuste (allenamento).
  const mm = timeLeft != null ? `${Math.floor(timeLeft / 60)}:${String(timeLeft % 60).padStart(2, '0')}` : null;
  const rightLabel = !s ? null : mm ? mm : s.mode === 'SCHEDA' ? (wrong === 1 ? '1 errore' : `${wrong} errori`) : answeredCount ? `${Math.round((right / answeredCount) * 100)}% giuste` : null;
  const lastOne = !!s && nextIndex({ ...answers, [index]: answer ?? { choice: true, correct: true } }) === -1;
  const canNext = exam ? pending !== null : !!answer;
  // Barra: la risposta data alla domanda corrente conta solo dopo «Avanti» (in tutte le modalità; nell'esame la
  // risposta si registra già su «Avanti»). Stesso `withTiming` sul thread UI di prima.
  const passedCount = answeredCount - (answer && !stepped ? 1 : 0);

  const stepLabel = s ? `${Math.min(answeredCount + (answer ? 0 : 1), total)} di ${total}` : null;
  // Prova vuota (es. «Ripassa gli errori» senza errori da ripassare): prima restava sullo skeleton per sempre.
  const empty = !!s && total === 0;
  // Quiz del tema: sopra la domanda «Quiz del tema · Curve pericolose» (piano 025 §2.7), dai parametri.
  const topicLabel = start.kind === 'topic' ? `Quiz del tema · ${start.title}` : null;
  // Schede e tema: sopra la domanda c'è la riga; lo si sa dai parametri, così gli ossi hanno la stessa riga.
  const kicker = start.kind === 'exam' || start.kind === 'scheda' || start.kind === 'topic';

  return (
    // Piano 024: ossi → domanda col sistema unico (`Cascade`), in dissolvenza; prima si scambiavano di botto.
    // Testata, domanda e riga in fondo sfumano insieme.
    <Cascade pending={!s}>
    <View style={st.root} testID="quiz-session">
      <StatusBar style="dark" />
      <View style={[st.bar, { paddingTop: insets.top }]}>
        <CloseX onPress={onClose} label="Esci dalla prova" testID="quiz-close" />
        <View style={st.barMid} pointerEvents="none">
          <CascadeItem index={0} bones={<SkText w={ab(64)} line={ab(20)} h={ab(12)} />}>
            {stepLabel && !empty ? <Text style={st.step}>{stepLabel}</Text> : null}
          </CascadeItem>
        </View>
        <CascadeItem index={0} style={st.barRightBox}>
          <Text style={[st.barRight, timeLeft != null && timeLeft <= 60 && st.late, s?.mode === 'SCHEDA' && wrong >= MAX_ERRORS && st.late]} numberOfLines={1}>
            {rightLabel ?? ''}
          </Text>
        </CascadeItem>
      </View>

      {failed || empty ? (
        <View style={st.failed}>
          {failed ? (
            <EmptyMoment art={QUIZ_ART.study} artW={ab(120)} artH={ab(120)} title="La prova non è partita" line="Controlla la connessione e riprova." action={{ label: 'Riprova', onPress: () => setRound((r) => r + 1) }} />
          ) : (
            <EmptyMoment
              art={QUIZ_ART.review}
              artW={ab(120)}
              artH={ab(120)}
              title={s?.mode === 'REVIEW' ? 'Niente da ripassare' : 'Nessuna domanda'}
              line={s?.mode === 'REVIEW' ? 'Quando sbagli una domanda la ritrovi qui.' : 'Per ora qui non ci sono domande.'}
              action={{ label: 'Torna indietro', onPress: () => router.back() }}
            />
          )}
        </View>
      ) : (
        <ScrollView ref={scrollRef} style={st.scroll} contentContainerStyle={{ paddingBottom: ab(124) }} showsVerticalScrollIndicator={false}>
          <CascadeItem index={1} bones={<QuestionBones kicker={kicker} />}>
            {s && current ? (
              <Animated.View style={pageStyle}>
                <Question
                  q={current}
                  exam={exam}
                  answer={answer}
                  pending={pending}
                  onChoose={onChoose}
                  streak={streak}
                  knockedOut={knockedOut}
                  onHint={openHint}
                  topic={topics[index] ?? null}
                  label={s.mode === 'SCHEDA' || s.mode === 'SCHEDA_ESAME' ? modeLabel(s.mode, s.n) : topicLabel}
                />
              </Animated.View>
            ) : null}
          </CascadeItem>
          {/* L'immagine della domanda dopo, già decodificata alla sua misura (invisibile) nella stessa cache di
              expo-image della domanda: al passaggio è in memoria e compare subito. */}
          {s?.questions[index + 1]?.imageUrl ? (
            <View pointerEvents="none" style={st.preload}>
              <FadeImage source={{ uri: s.questions[index + 1].imageUrl as string }} style={st.image} resizeMode="contain" skeleton={false} />
            </View>
          ) : null}
        </ScrollView>
      )}

      {!failed && !empty ? (
        <View style={[st.footer, { bottom: -reserve, paddingBottom: Math.max(insets.bottom, ab(16)) }]}>
          <Progress value={total ? passedCount / total : 0} />
          <View style={st.footRow}>
            <CascadeItem index={2} style={st.footHintBox}>
              <Text style={st.footHint} numberOfLines={1}>
                {!s ? '' : exam ? (pending === null ? 'Scegli Vero o Falso' : 'Puoi ancora cambiare') : answer ? '' : 'Tocca Vero o Falso'}
              </Text>
            </CascadeItem>
            <Button
              label={knockedOut || lastOne ? 'Vedi com\'è andata' : 'Avanti'}
              size="large"
              disabled={!canNext}
              busy={finishing}
              onPress={onNext}
              style={knockedOut || lastOne ? st.ctaWide : st.cta}
              testID="quiz-next"
            />
          </View>
        </View>
      ) : null}
    </View>
    </Cascade>
  );
};

/** Una domanda: immagine, testo, le due tessere e (in allenamento) l'esito. */
const Question = memo(function Question({
  q,
  exam,
  answer,
  pending,
  onChoose,
  streak,
  knockedOut,
  onHint,
  topic,
  label,
}: {
  q: QuizQuestionWithAnswer;
  exam: boolean;
  answer: Answer | null;
  pending: boolean | null;
  onChoose: (c: boolean) => void;
  streak: number;
  knockedOut: boolean;
  onHint: () => void;
  topic: QuizTheoryTopicRef | null;
  label: string | null;
}) {
  const showResult = !exam && !!answer;
  return (
    <View style={st.page}>
      {label ? (
        <Text style={st.kicker} numberOfLines={1}>
          {label}
        </Text>
      ) : null}
      {q.imageUrl ? (
        <View style={st.imageBox}>
          {/* expo-image (memoria + disco): già precaricata dalla domanda prima, compare subito; se no in dissolvenza. */}
          <FadeImage source={{ uri: q.imageUrl }} style={st.image} resizeMode="contain" skeleton={false} />
        </View>
      ) : null}
      <Text style={st.question} accessibilityRole="header">
        {q.questionText}
      </Text>
      <View style={st.choices}>
        {[true, false].map((v) => (
          <Choice
            key={String(v)}
            value={v}
            state={
              showResult
                ? v === q.correctAnswer
                  ? answer!.choice === v
                    ? 'right'
                    : 'truth'
                  : answer!.choice === v
                    ? 'wrong'
                    : 'muted'
                : exam && (answer ? answer.choice === v : pending === v)
                  ? 'picked'
                  : 'idle'
            }
            locked={!!answer}
            onPress={onChoose}
          />
        ))}
      </View>
      {showResult ? (
        <Outcome correct={answer!.correct} truth={q.correctAnswer} streak={streak} knockedOut={knockedOut} hint={q.hint?.title ?? null} onHint={onHint} topic={topic} />
      ) : null}
    </View>
  );
});

type ChoiceState = 'idle' | 'picked' | 'right' | 'wrong' | 'truth' | 'muted';

/**
 * Tessera Vero/Falso: bordo grigio; scelta = filo nero. Esito come la sala quiz web: la giusta (anche se non scelta)
 * fondo brand chiaro con filo e testo brand scuro; la sbagliata fondo rosa con filo e testo rossi;
 * l'altra resta bianca col testo grigio. Niente spunta né croce: solo il testo al centro (Tiziano 17/12/2026). Strato a parte che entra in dissolvenza (200 ms) col suo testo colorato.
 */
const Choice = memo(function Choice({ value, state, locked, onPress }: { value: boolean; state: ChoiceState; locked: boolean; onPress: (v: boolean) => void }) {
  const on = useSharedValue(state === 'idle' ? 0 : 1);
  const shake = useSharedValue(0);
  useEffect(() => {
    // Tornando «idle» (domanda nuova, pagina ancora invisibile) si spegne subito: niente filo che sfuma dopo.
    on.value = state === 'idle' ? 0 : withTiming(1, { duration: 200 });
    if (state === 'wrong') {
      shake.value = withSequence(withTiming(-5, { duration: 45 }), withTiming(5, { duration: 70 }), withTiming(-3, { duration: 60 }), withTiming(0, { duration: 55 }));
    }
  }, [state, on, shake]);
  const ring = useAnimatedStyle(() => ({ opacity: on.value }));
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const good = state === 'right' || state === 'truth';
  const tone = good
    ? { borderColor: QUIZ_RIGHT, backgroundColor: QUIZ_RIGHT_SOFT }
    : state === 'wrong'
      ? { borderColor: QUIZ_WRONG, backgroundColor: QUIZ_WRONG_SOFT }
      : state === 'muted'
        ? { borderColor: V2.lineStrong, backgroundColor: V2.bg, borderWidth: 1 }
        : { borderColor: V2.ink, backgroundColor: V2.bg };
  const ink = good ? QUIZ_RIGHT : state === 'wrong' ? QUIZ_WRONG : state === 'muted' ? V2.ink3 : V2.ink;
  const label = value ? 'Vero' : 'Falso';
  return (
    <Animated.View style={[st.choiceWrap, move]}>
      <PressableScale onPress={() => onPress(value)} disabled={locked} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: state !== 'idle' }} style={st.choice} testID={`quiz-${value ? 'true' : 'false'}`}>
        <Text style={st.choiceText}>{label}</Text>
        <Animated.View pointerEvents="none" style={[st.choiceRing, tone, ring]}>
          <Text style={[st.choiceText, { color: ink }]}>{label}</Text>
        </Animated.View>
      </PressableScale>
    </Animated.View>
  );
});

/** Esito sotto le tessere (allenamento): entra in dissolvenza, una riga e «Perché?». */
function Outcome({
  correct,
  truth,
  streak,
  knockedOut,
  hint,
  onHint,
  topic,
}: {
  correct: boolean;
  truth: boolean;
  streak: number;
  knockedOut: boolean;
  hint: string | null;
  onHint: () => void;
  topic: QuizTheoryTopicRef | null;
}) {
  const o = useSharedValue(0);
  useEffect(() => {
    o.value = withTiming(1, { duration: 220 });
  }, [o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateY: (1 - o.value) * 6 }] }));
  return (
    <Animated.View style={[st.outcome, style]}>
      <Text style={[st.outTitle, { color: correct ? QUIZ_RIGHT : QUIZ_WRONG }]}>
        {correct ? 'Giusto' : 'Sbagliato'}
        {correct && streak >= 3 ? <Text style={st.outStreak}>{`  ·  ${streak} di fila`}</Text> : null}
      </Text>
      <Text style={st.outLine}>
        {knockedOut ? 'Hai fatto 4 errori: questa scheda finisce qui.' : correct ? 'Continua così.' : `La risposta giusta è ${truth ? 'Vero' : 'Falso'}.`}
      </Text>
      {hint ? (
        <PressableScale onPress={onHint} accessibilityRole="button" accessibilityLabel={`Perché? ${hint}`} style={st.why} testID="quiz-why">
          <View style={st.whyText}>
            <Text style={st.whyTitle}>Perché?</Text>
            <Text style={st.whySub} numberOfLines={1}>
              {hint}
            </Text>
          </View>
          <Svg width={ab(16)} height={ab(16)} viewBox="0 0 24 24">
            <Path d="M9 5l7 7-7 7" stroke={V2.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        </PressableScale>
      ) : topic ? (
        // Senza spiegazione ma col tema: la lezione direttamente, stessa riga del «Perché?».
        <ReviewTopicRow topic={topic} style={st.reviewRow} />
      ) : null}
    </Animated.View>
  );
}

/** Barra sottile dell'avanzamento (Airbnb, sopra la CTA): cresce con una trasformazione, mai col layout. */
function Progress({ value }: { value: number }) {
  const [w, setW] = useState(0);
  const p = useSharedValue(value);
  useEffect(() => {
    p.value = withTiming(value, { duration: 250, easing: Easing.out(Easing.cubic) });
  }, [value, p]);
  const fill = useAnimatedStyle(() => ({ transform: [{ translateX: -w + w * p.value }] }));
  return (
    <View style={st.track} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Animated.View style={[st.fill, fill]} />
    </View>
  );
}

function QuestionBones({ kicker }: { kicker: boolean }) {
  return (
    <View style={st.page}>
      {kicker ? <SkText w={ab(110)} line={ab(18)} h={ab(11)} style={{ marginBottom: ab(12) }} /> : null}
      <Bone w="100%" h={ab(196)} r={ab(12)} />
      <SkText w="92%" line={ab(28)} h={ab(18)} style={{ marginTop: ab(24) }} />
      <SkText w="70%" line={ab(28)} h={ab(18)} />
      <View style={st.choices}>
        <View style={st.choiceWrap}>
          <Bone w="100%" h={ab(64)} r={ab(12)} />
        </View>
        <View style={st.choiceWrap}>
          <Bone w="100%" h={ab(64)} r={ab(12)} />
        </View>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: ab(12), minHeight: ab(52), boxSizing: 'content-box' },
  barMid: { position: 'absolute', left: ab(90), right: ab(90), bottom: 0, height: ab(52), alignItems: 'center', justifyContent: 'center' },
  step: { ...V2_TYPE.subhead },
  barRightBox: { marginLeft: 'auto' },
  barRight: { ...V2_TYPE.meta, paddingRight: ab(12), fontVariant: ['tabular-nums'] },
  late: { color: V2.danger },
  scroll: { flex: 1 },
  page: { paddingHorizontal: V2_GUTTER, paddingTop: ab(12) },
  kicker: { ...V2_TYPE.meta, marginBottom: ab(12) },
  imageBox: { height: ab(196), borderRadius: ab(12), backgroundColor: '#F7F7F7', alignItems: 'center', justifyContent: 'center', padding: ab(16), marginBottom: ab(24) },
  image: { width: '100%', height: '100%' },
  question: { fontFamily: V2_FONT.semibold, fontSize: ab(22), lineHeight: ab(28), letterSpacing: -0.4, color: V2.ink },
  choices: { flexDirection: 'row', gap: ab(12), marginTop: ab(28) },
  choiceWrap: { flex: 1 },
  choice: { height: ab(64), borderRadius: ab(12), borderWidth: 1, borderColor: V2.lineStrong, alignItems: 'center', justifyContent: 'center' },
  choiceRing: { ...StyleSheet.absoluteFillObject, borderRadius: ab(12), borderWidth: 2, margin: -1, alignItems: 'center', justifyContent: 'center' },
  choiceText: { ...V2_TYPE.subhead },
  outcome: { marginTop: ab(24) },
  outTitle: { ...V2_TYPE.headline },
  outStreak: { fontFamily: V2_FONT.regular, color: V2.ink2 },
  outLine: { ...V2_TYPE.callout, marginTop: ab(4) },
  why: { flexDirection: 'row', alignItems: 'center', marginTop: ab(20), paddingVertical: ab(16), borderTopWidth: StyleSheet.hairlineWidth * 2, borderBottomWidth: StyleSheet.hairlineWidth * 2, borderColor: V2.line },
  reviewRow: { marginTop: ab(20) },
  whyText: { flex: 1, minWidth: 0, paddingRight: ab(12) },
  whyTitle: { ...V2_TYPE.body },
  whySub: { ...V2_TYPE.meta, marginTop: ab(2) },
  failed: { flex: 1, justifyContent: 'center' },
  preload: { position: 'absolute', left: V2_GUTTER, right: V2_GUTTER, top: 0, height: ab(164), opacity: 0 },
  footer: { position: 'absolute', left: 0, right: 0, backgroundColor: V2.bg },
  track: { height: 4, backgroundColor: V2.line, overflow: 'hidden' },
  fill: { ...StyleSheet.absoluteFillObject, backgroundColor: V2.ink },
  footRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: V2_GUTTER, paddingTop: ab(16) },
  footHintBox: { flex: 1, minWidth: 0 },
  footHint: { ...V2_TYPE.meta, paddingRight: ab(12) },
  cta: { width: ab(120) },
  ctaWide: { width: ab(190) },
});

export default QuizSessionScreen;
