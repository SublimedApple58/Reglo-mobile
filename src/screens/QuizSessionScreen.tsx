import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Image, InteractionManager, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bone, Button, CloseX, EmptyMoment, PressableScale, SkText } from '../components/v2';
import { useTabBarCover } from '../components/sheetPresence';
import { useTabPageReserve } from '../components/tabBarSpace';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../theme/v2';
import { V2_FONT } from '../theme/fonts';
import * as Haptics from '../utils/haptics';
import { regloApi } from '../services/regloApi';
import { quizHintStore } from '../stores/quizHintStore';
import { useQuizInvalidate } from '../hooks/queries/useQuiz';
import type { QuizQuestionWithAnswer, QuizSessionMode } from '../types/regloApi';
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

  const [s, setS] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, Answer>>({});
  const [pending, setPending] = useState<boolean | null>(null); // esame: scelta non ancora confermata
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

  // Prossima immagine già in memoria prima di arrivarci.
  useEffect(() => {
    const next = s?.questions[index + 1]?.imageUrl;
    if (next) Image.prefetch(next).catch(() => {});
  }, [s, index]);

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
    invalidate();
    router.replace(quizResultHref(s.sessionId));
  }, [s, finishing, knockedOut, invalidate, router]);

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
    regloApi.submitQuizAnswer(s.sessionId, { questionId: current.id, answer: choice }).catch(() => {});
    return done;
  };

  const onChoose = (choice: boolean) => {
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

  const openHint = () => {
    if (!current?.hint) return;
    quizHintStore.set({ title: current.hint.title, descriptionHtml: current.hint.descriptionHtml });
    router.push('/(tabs)/home/quiz-hint');
  };

  // Testata: a destra il tempo (esame), gli errori (scheda) o le giuste (allenamento).
  const mm = timeLeft != null ? `${Math.floor(timeLeft / 60)}:${String(timeLeft % 60).padStart(2, '0')}` : null;
  const rightLabel = !s ? null : mm ? mm : s.mode === 'SCHEDA' ? (wrong === 1 ? '1 errore' : `${wrong} errori`) : answeredCount ? `${Math.round((right / answeredCount) * 100)}% giuste` : null;
  const lastOne = !!s && nextIndex({ ...answers, [index]: answer ?? { choice: true, correct: true } }) === -1;
  const canNext = exam ? pending !== null : !!answer;

  const stepLabel = s ? `${Math.min(answeredCount + (answer ? 0 : 1), total)} di ${total}` : null;

  return (
    <View style={st.root} testID="quiz-session">
      <StatusBar style="dark" />
      <View style={[st.bar, { paddingTop: insets.top }]}>
        <CloseX onPress={onClose} label="Esci dalla prova" testID="quiz-close" />
        <View style={st.barMid} pointerEvents="none">
          {stepLabel ? <Text style={st.step}>{stepLabel}</Text> : <SkText w={ab(64)} line={ab(20)} h={ab(12)} />}
        </View>
        <Text style={[st.barRight, timeLeft != null && timeLeft <= 60 && st.late, s?.mode === 'SCHEDA' && wrong >= MAX_ERRORS && st.late]} numberOfLines={1}>
          {rightLabel ?? ''}
        </Text>
      </View>

      {failed ? (
        <View style={st.failed}>
          <EmptyMoment art={QUIZ_ART.study} artW={ab(120)} artH={ab(120)} title="La prova non è partita" line="Controlla la connessione e riprova." action={{ label: 'Riprova', onPress: () => setRound((r) => r + 1) }} />
        </View>
      ) : (
        <ScrollView ref={scrollRef} style={st.scroll} contentContainerStyle={{ paddingBottom: ab(124) }} showsVerticalScrollIndicator={false}>
          {!s || !current ? (
            <QuestionBones />
          ) : (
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
                label={s.mode === 'SCHEDA' || s.mode === 'SCHEDA_ESAME' ? modeLabel(s.mode, s.n) : null}
              />
            </Animated.View>
          )}
          {/* L'immagine della domanda dopo, già decodificata alla sua misura (invisibile): al passaggio non si
              aspetta niente. */}
          {s?.questions[index + 1]?.imageUrl ? (
            <View pointerEvents="none" style={st.preload}>
              <Image source={{ uri: s.questions[index + 1].imageUrl as string }} style={st.image} resizeMode="contain" />
            </View>
          ) : null}
        </ScrollView>
      )}

      {!failed ? (
        <View style={[st.footer, { bottom: -reserve, paddingBottom: Math.max(insets.bottom, ab(16)) }]}>
          <Progress value={total ? answeredCount / total : 0} />
          <View style={st.footRow}>
            <Text style={st.footHint} numberOfLines={1}>
              {!s ? '' : exam ? (pending === null ? 'Scegli Vero o Falso' : 'Puoi ancora cambiare') : answer ? '' : 'Tocca Vero o Falso'}
            </Text>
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
  label: string | null;
}) {
  const showResult = !exam && !!answer;
  return (
    <View style={st.page}>
      {label ? <Text style={st.kicker}>{label}</Text> : null}
      {q.imageUrl ? (
        <View style={st.imageBox}>
          <Image source={{ uri: q.imageUrl }} style={st.image} resizeMode="contain" accessibilityIgnoresInvertColors />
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
                    : 'idle'
                : exam && (answer ? answer.choice === v : pending === v)
                  ? 'picked'
                  : 'idle'
            }
            locked={!!answer}
            onPress={onChoose}
          />
        ))}
      </View>
      {showResult ? <Outcome correct={answer!.correct} truth={q.correctAnswer} streak={streak} knockedOut={knockedOut} hint={q.hint?.title ?? null} onHint={onHint} /> : null}
    </View>
  );
});

type ChoiceState = 'idle' | 'picked' | 'right' | 'wrong' | 'truth';

/** Tessera Vero/Falso: bordo grigio; scelta = filo nero; esito = verde o rosso pieni (strato a parte, 200 ms). */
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
  const tone = state === 'right' || state === 'truth' ? { borderColor: QUIZ_RIGHT, backgroundColor: state === 'right' ? QUIZ_RIGHT_SOFT : V2.bg } : state === 'wrong' ? { borderColor: QUIZ_WRONG, backgroundColor: QUIZ_WRONG_SOFT } : { borderColor: V2.ink, backgroundColor: V2.bg };
  const label = value ? 'Vero' : 'Falso';
  return (
    <Animated.View style={[st.choiceWrap, move]}>
      <PressableScale onPress={() => onPress(value)} disabled={locked} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: state !== 'idle' }} style={st.choice} testID={`quiz-${value ? 'true' : 'false'}`}>
        <Animated.View pointerEvents="none" style={[st.choiceRing, tone, ring]} />
        <Text style={st.choiceText}>{label}</Text>
        {state === 'right' || state === 'truth' ? (
          <Animated.View style={[st.mark, ring]}>
            <Glyph kind="check" color={QUIZ_RIGHT} />
          </Animated.View>
        ) : state === 'wrong' ? (
          <Animated.View style={[st.mark, ring]}>
            <Glyph kind="cross" color={QUIZ_WRONG} />
          </Animated.View>
        ) : null}
      </PressableScale>
    </Animated.View>
  );
});

function Glyph({ kind, color }: { kind: 'check' | 'cross'; color: string }) {
  return (
    <Svg width={ab(18)} height={ab(18)} viewBox="0 0 24 24">
      <Path d={kind === 'check' ? 'M5 12.5l4.5 4.5L19 7.5' : 'M6.5 6.5l11 11M17.5 6.5l-11 11'} stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** Esito sotto le tessere (allenamento): entra in dissolvenza, una riga e «Perché?». */
function Outcome({ correct, truth, streak, knockedOut, hint, onHint }: { correct: boolean; truth: boolean; streak: number; knockedOut: boolean; hint: string | null; onHint: () => void }) {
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

function QuestionBones() {
  return (
    <View style={st.page}>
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
  barRight: { ...V2_TYPE.meta, marginLeft: 'auto', paddingRight: ab(12), fontVariant: ['tabular-nums'] },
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
  choiceRing: { ...StyleSheet.absoluteFillObject, borderRadius: ab(12), borderWidth: 2, margin: -1 },
  choiceText: { ...V2_TYPE.subhead },
  mark: { position: 'absolute', right: ab(14) },
  outcome: { marginTop: ab(24) },
  outTitle: { ...V2_TYPE.headline },
  outStreak: { fontFamily: V2_FONT.regular, color: V2.ink2 },
  outLine: { ...V2_TYPE.callout, marginTop: ab(4) },
  why: { flexDirection: 'row', alignItems: 'center', marginTop: ab(20), paddingVertical: ab(16), borderTopWidth: StyleSheet.hairlineWidth * 2, borderBottomWidth: StyleSheet.hairlineWidth * 2, borderColor: V2.line },
  whyText: { flex: 1, minWidth: 0, paddingRight: ab(12) },
  whyTitle: { ...V2_TYPE.body },
  whySub: { ...V2_TYPE.meta, marginTop: ab(2) },
  failed: { flex: 1, justifyContent: 'center' },
  preload: { position: 'absolute', left: V2_GUTTER, right: V2_GUTTER, top: 0, height: ab(164), opacity: 0 },
  footer: { position: 'absolute', left: 0, right: 0, backgroundColor: V2.bg },
  track: { height: 4, backgroundColor: V2.line, overflow: 'hidden' },
  fill: { ...StyleSheet.absoluteFillObject, backgroundColor: V2.ink },
  footRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: V2_GUTTER, paddingTop: ab(16) },
  footHint: { ...V2_TYPE.meta, flex: 1, paddingRight: ab(12) },
  cta: { width: ab(120) },
  ctaWide: { width: ab(190) },
});

export default QuizSessionScreen;
