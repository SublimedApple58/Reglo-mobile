import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';
import { useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bone, Button, CloseX, SkText, SkeletonPulse } from '../../components/v2';
import { Icon3D } from '../../components/clay/Icon3D';
import { TheoryFigure } from '../../components/theory/TheoryFigure';
import { useTabBarCover } from '../../components/sheetPresence';
import { useTabPageReserve } from '../../components/tabBarSpace';
import { useQuizInvalidate } from '../../hooks/queries/useQuiz';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import * as Haptics from '../../utils/haptics';
import { QUIZ_ART, QUIZ_RIGHT, QUIZ_WRONG } from '../quiz/quizUi';
import { QuizChoice, type ChoiceState } from '../quiz/QuizChoice';
import { aulaErrorCopy, cleanAulaCode, type AulaErrorAction, type AulaErrorArt } from '../../aula/aulaCode';
import { useAulaLive } from '../../aula/useAulaLive';
import type { AulaLiveQuestion, AulaLiveSnapshot } from '../../types/regloApi';

/**
 * Quiz in aula dal vivo (piano 025 §2.9, tavole 7–9 approvate). Pagina a tutto schermo spinta sopra le tab, niente
 * gesto indietro (la X chiede «Vuoi uscire dal quiz?»), schermo sempre acceso. UN componente che passa da uno stato
 * all'altro senza cambiare pagina: ogni stato è uno strato che, visto una volta, resta montato; il passaggio è una
 * dissolvenza incrociata di 200 ms sul thread UI (mai rimontaggi).
 *
 * - Attesa (LOBBY): icona dell'aula, «Ci sei, Sofia», la riga, «12 in classe».
 * - Una alla volta (LIVE): «Domanda 3 di 20», testo, figura, le tessere Vero/Falso della domanda del quiz. Toccata:
 *   filo nero e «Risposta inviata. Guarda lo schermo.», le tessere si fermano. Svelata: colori della sala quiz,
 *   «Giusta!» / «Sbagliata» / «Non hai risposto», haptic. Domanda nuova: la pagina scorre come nel quiz.
 * - Tutte insieme (EXAM): l'elenco delle domande con le tessere (si cambiano finché il quiz è aperto), sotto
 *   «12 di 20 risposte».
 * - Fine: trofeo o piantina, «14 di 20», «Guarda la classifica sullo schermo.»; in EXAM la correzione.
 * - Errori (codice scaduto, quiz finito, altra autoscuola, app bloccata, rete…): il momento dell'aula spento col
 *   titolo e la riga di `aulaErrorCopy` e UNA azione (un altro codice, «Riprova», il fascicolo o «Fatto»).
 */

const ACTION_LABEL: Record<AulaErrorAction, string> = {
  code: 'Scrivi un altro codice',
  retry: 'Riprova',
  dossier: 'Apri il fascicolo',
  done: 'Fatto',
};
const DOSSIER_HREF = '/(tabs)/home/fascicolo' as Href;

type Kind = 'bones' | 'lobby' | 'live' | 'exam' | 'end' | 'examEnd' | 'closed' | 'error';
const KINDS: Kind[] = ['bones', 'lobby', 'live', 'exam', 'end', 'examEnd', 'closed', 'error'];

const ENTRA_HREF = '/(tabs)/home/aula-entra' as Href;

function kindOf(phase: string, snap: AulaLiveSnapshot | null): Kind {
  if (phase === 'closed') return 'closed';
  if (phase === 'error') return 'error';
  if (!snap) return 'bones';
  switch (snap.status) {
    case 'LOBBY':
      return 'lobby';
    case 'QUESTION_OPEN':
    case 'QUESTION_REVEALED':
      return 'live';
    case 'IN_PROGRESS':
      return 'exam';
    case 'REVIEWING':
      return 'examEnd';
    default:
      return snap.mode === 'EXAM' ? 'examEnd' : 'end';
  }
}

/** Come «Com'è andata»: trofeo se gli errori stanno nel 10% (la soglia dell'esame), piantina se no. */
const endArt = (score: number, total: number): ImageSourcePropType =>
  total > 0 && total - score <= Math.floor(total * 0.1) ? QUIZ_ART.passed : QUIZ_ART.failed;

const vf = (v: boolean) => (v ? 'Vero' : 'Falso');

export default function AulaLiveScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ code?: string }>();
  const code = useMemo(() => cleanAulaCode(String(params.code ?? '')), []); // eslint-disable-line react-hooks/exhaustive-deps
  useKeepAwake('reglo-aula');
  useTabBarCover(true);
  const reserve = useTabPageReserve(useRoute().name);
  const invalidate = useQuizInvalidate();
  const live = useAulaLive(code);
  const snap = live.snapshot;
  const kind = kindOf(live.phase, snap);

  // A quiz finito lo storico ha la sessione «Quiz in aula»: le statistiche si rileggono.
  const ended = kind === 'end' || kind === 'examEnd';
  useEffect(() => {
    if (ended) invalidate();
  }, [ended, invalidate]);

  const leave = useCallback(() => {
    if (kind === 'lobby' || kind === 'live' || kind === 'exam') {
      Alert.alert('Vuoi uscire dal quiz?', 'Puoi rientrare con lo stesso codice finché il quiz è aperto.', [
        { text: 'Continua', style: 'cancel' },
        { text: 'Esci', style: 'destructive', onPress: () => router.back() },
      ]);
      return;
    }
    router.back();
  }, [kind, router]);

  const failure = useMemo(() => (kind === 'closed' || kind === 'error' ? aulaErrorCopy(live.error) : null), [kind, live.error]);
  // L'ultimo errore resta scritto mentre lo strato esce in dissolvenza (es. «Riprova» → ossi).
  const lastFailure = useRef(failure);
  if (failure) lastFailure.current = failure;
  const shown = failure ?? lastFailure.current;
  const { retry } = live;
  const onFailure = useCallback(() => {
    switch (failure?.action) {
      case 'retry':
        retry();
        return;
      case 'code':
        router.back();
        router.push(ENTRA_HREF);
        return;
      case 'dossier':
        router.back();
        router.push(DOSSIER_HREF);
        return;
      default:
        router.back();
    }
  }, [failure, retry, router]);

  // Gli strati visti restano montati (si accendono e spengono con l'opacità).
  const [seen, setSeen] = useState<Set<Kind>>(() => new Set([kind]));
  useEffect(() => {
    setSeen((prev) => (prev.has(kind) ? prev : new Set(prev).add(kind)));
  }, [kind]);

  const footBottom = { bottom: -reserve, paddingBottom: Math.max(insets.bottom, ab(16)) + ab(8) };
  const top = insets.top;

  return (
    <View style={s.root} testID="aula-live">
      <StatusBar style="dark" />
      {KINDS.map((k) =>
        seen.has(k) || k === kind ? (
          <Layer key={k} on={k === kind}>
            {k === 'bones' ? <LobbyBones top={top} /> : null}
            {k === 'lobby' && snap ? <Lobby top={top} name={live.name} count={snap.participantCount} /> : null}
            {k === 'live' && snap ? <LiveQuestion top={top} snap={snap} answer={live.answer} /> : null}
            {k === 'exam' && snap ? <ExamList top={top} snap={snap} answer={live.answer} footBottom={footBottom} /> : null}
            {k === 'end' && snap ? <LiveEnd top={top} snap={snap} name={live.name} onDone={() => router.back()} footBottom={footBottom} /> : null}
            {k === 'examEnd' && snap ? <ExamEnd top={top} snap={snap} onDone={() => router.back()} footBottom={footBottom} /> : null}
            {(k === 'closed' || k === 'error') && shown ? (
              <Closed
                top={top}
                title={shown.title}
                line={shown.line}
                art={shown.art}
                cta={ACTION_LABEL[shown.action]}
                onPress={onFailure}
                footBottom={footBottom}
              />
            ) : null}
          </Layer>
        ) : null,
      )}
      {/* La X resta ferma sopra gli strati; nella correzione dell'esame c'è solo «Fatto» (tavola 9). */}
      {kind !== 'examEnd' ? (
        <View style={[s.x, { top }]}>
          <CloseX onPress={leave} label="Esci dal quiz" testID="aula-close" />
        </View>
      ) : null}
    </View>
  );
}

/** Uno stato della pagina: entra ed esce in dissolvenza (200 ms), resta montato. */
function Layer({ on, children }: { on: boolean; children: React.ReactNode }) {
  const o = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    o.value = withTiming(on ? 1 : 0, { duration: 200 });
  }, [on, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} pointerEvents={on ? 'auto' : 'none'}>
      {children}
    </Animated.View>
  );
}

/** Testata 52 sotto l'ora: il titolo centrato (la X sta sopra, ferma). */
function Head({ top, title }: { top: number; title?: string }) {
  return (
    <View style={[s.head, { marginTop: top }]}>
      {title ? (
        <Text style={s.headTitle} numberOfLines={1}>
          {title}
        </Text>
      ) : null}
    </View>
  );
}

// ── Attesa ─────────────────────────────────────────────────────────────────────

const Lobby = memo(function Lobby({ top, name, count }: { top: number; name: string | null; count: number }) {
  const first = name?.split(' ')[0] ?? null;
  return (
    <View style={s.fill}>
      <Head top={top} />
      <View style={s.moment}>
        <Icon3D source={QUIZ_ART.aula} size={ab(170)} />
        <Text style={s.momentTitle}>{first ? `Ci sei, ${first}` : 'Ci sei'}</Text>
        <Text style={s.momentLine}>Il quiz parte quando l'istruttore lo avvia. Guarda lo schermo.</Text>
        <Text style={[s.momentLine, s.count]}>{count === 1 ? '1 in classe' : `${count} in classe`}</Text>
      </View>
    </View>
  );
});

function LobbyBones({ top }: { top: number }) {
  return (
    <View style={s.fill}>
      <Head top={top} />
      <SkeletonPulse>
        <View style={s.moment}>
          <Bone w={ab(170)} h={ab(170)} r={ab(24)} />
          <SkText w={ab(170)} line={ab(30)} h={ab(20)} style={{ marginTop: ab(20) }} />
          <SkText w={ab(280)} line={ab(20)} h={ab(12)} style={{ marginTop: ab(8) }} />
          <SkText w={ab(80)} line={ab(20)} h={ab(12)} style={{ marginTop: ab(28) }} />
        </View>
      </SkeletonPulse>
    </View>
  );
}

// ── Una alla volta ─────────────────────────────────────────────────────────────

type LiveView = { q: AulaLiveQuestion; index: number; total: number };
const SLIDE = ab(24);

const LiveQuestion = memo(function LiveQuestion({
  top,
  snap,
  answer,
}: {
  top: number;
  snap: AulaLiveSnapshot;
  answer: (v: boolean, qid?: string) => Promise<void>;
}) {
  const q = snap.question;
  const index = snap.currentIndex ?? 0;
  // La domanda mostrata cambia a pagina invisibile: esce a sinistra, entra da destra (come il quiz, solo transform e
  // opacità). La figura della domanda dopo non si conosce prima: entra in dissolvenza dalla cache su disco.
  const [shown, setShown] = useState<LiveView | null>(q ? { q, index, total: snap.totalQuestions } : null);
  const x = useSharedValue(0);
  const o = useSharedValue(1);
  const swap = useCallback((v: LiveView) => setShown(v), []);
  useEffect(() => {
    if (!q) return;
    if (!shown || shown.q.id === q.id) {
      if (!shown || shown.q !== q) setShown({ q, index, total: snap.totalQuestions });
      return;
    }
    const next = { q, index, total: snap.totalQuestions };
    // Nelle worklet niente funzioni JS (`ab()`): la misura si calcola qui fuori, sennò l'app si chiude.
    const off = SLIDE;
    o.value = withTiming(0, { duration: 140 });
    x.value = withTiming(-off, { duration: 140 }, (done) => {
      if (!done) return;
      runOnJS(swap)(next);
      x.value = off;
      x.value = withTiming(0, { duration: 220 });
      o.value = withTiming(1, { duration: 220 });
    });
  }, [q, index, snap.totalQuestions]); // eslint-disable-line react-hooks/exhaustive-deps
  const page = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateX: x.value }] }));

  const revealed = snap.status === 'QUESTION_REVEALED';
  const you = snap.you && 'answered' in snap.you ? snap.you : null;
  // La scelta toccata vale subito (il filo nero è la risposta al tocco); il server la conferma.
  const [mine, setMine] = useState<{ id: string; value: boolean; sent: boolean; failed: boolean } | null>(null);
  const current = shown?.q.id ?? null;
  const picked = mine && mine.id === current ? mine.value : you?.answered && you.answer != null ? you.answer : null;
  const sent = (mine && mine.id === current && mine.sent) || !!you?.answered;
  const failed = !!mine && mine.id === current && mine.failed;

  const onChoose = useCallback(
    (v: boolean) => {
      if (!current) return;
      void Haptics.selectionAsync();
      setMine({ id: current, value: v, sent: false, failed: false });
      answer(v)
        .then(() => setMine((m) => (m && m.id === current ? { ...m, sent: true } : m)))
        .catch(() => setMine((m) => (m && m.id === current ? { ...m, failed: true } : m)));
    },
    [answer, current],
  );

  // Svelata: l'esito con l'haptic, una volta per domanda.
  const truth = shown?.q.correctAnswer ?? null;
  const outcome: 'right' | 'wrong' | 'none' | null = !revealed || truth == null ? null : picked == null ? 'none' : picked === truth ? 'right' : 'wrong';
  const buzzed = useRef<string | null>(null);
  useEffect(() => {
    if (!outcome || !current || buzzed.current === current) return;
    buzzed.current = current;
    if (outcome === 'right') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (outcome === 'wrong') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  }, [outcome, current]);

  const stateOf = (v: boolean): ChoiceState => {
    if (outcome) {
      if (v === truth) return picked === v ? 'right' : 'truth';
      return picked === v ? 'wrong' : 'muted';
    }
    if (picked == null) return 'idle';
    return picked === v ? 'picked' : 'muted';
  };

  return (
    <View style={s.fill}>
      <Head top={top} title={shown ? `Domanda ${shown.index + 1} di ${shown.total}` : undefined} />
      <ScrollView style={s.fill} contentContainerStyle={s.liveScroll} showsVerticalScrollIndicator={false}>
        {shown ? (
          <Animated.View style={page}>
            <Text style={s.question} accessibilityRole="header">
              {shown.q.text}
            </Text>
            {shown.q.media ? (
              <View style={s.figure}>
                <TheoryFigure media={shown.q.media} size={ab(150)} />
              </View>
            ) : null}
            <View style={s.choices}>
              {[true, false].map((v) => (
                <QuizChoice key={String(v)} value={v} state={stateOf(v)} locked={picked != null || revealed} onPress={onChoose} />
              ))}
            </View>
            {outcome ? (
              <FadeIn key={`o-${current}`}>
                <Text style={[s.outcome, { color: outcome === 'right' ? QUIZ_RIGHT : outcome === 'wrong' ? QUIZ_WRONG : V2.ink2 }]}>
                  {outcome === 'right' ? 'Giusta!' : outcome === 'wrong' ? 'Sbagliata' : 'Non hai risposto'}
                </Text>
              </FadeIn>
            ) : failed ? (
              <Text style={[s.sent, { color: V2.danger }]}>Risposta non inviata. Tocca di nuovo.</Text>
            ) : sent ? (
              <FadeIn key={`s-${current}`}>
                <Text style={s.sent}>Risposta inviata. Guarda lo schermo.</Text>
              </FadeIn>
            ) : null}
          </Animated.View>
        ) : null}
      </ScrollView>
    </View>
  );
});

/** Una riga che entra in dissolvenza (220 ms) quando compare. */
function FadeIn({ children }: { children: React.ReactNode }) {
  const o = useSharedValue(0);
  useEffect(() => {
    o.value = withTiming(1, { duration: 220 });
  }, [o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

// ── Tutte insieme ──────────────────────────────────────────────────────────────

const ExamList = memo(function ExamList({
  top,
  snap,
  answer,
  footBottom,
}: {
  top: number;
  snap: AulaLiveSnapshot;
  answer: (v: boolean, qid?: string) => Promise<void>;
  footBottom: object;
}) {
  const questions = snap.questions ?? [];
  const server = snap.you && 'answers' in snap.you ? snap.you.answers : null;
  // Le scelte toccate valgono subito; quelle del server arrivano col prossimo stato.
  const [mine, setMine] = useState<Record<string, boolean>>({});
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const answers = useMemo(() => ({ ...(server ?? {}), ...mine }), [server, mine]);
  const given = questions.filter((q) => answers[q.id] != null).length;

  const onChoose = useCallback(
    (id: string, v: boolean) => {
      void Haptics.selectionAsync();
      setMine((m) => ({ ...m, [id]: v }));
      setFailed((f) => (f[id] ? { ...f, [id]: false } : f));
      answer(v, id).catch(() => setFailed((f) => ({ ...f, [id]: true })));
    },
    [answer],
  );

  return (
    <View style={s.fill}>
      <Head top={top} title="Quiz in classe" />
      <FlatList
        style={s.fill}
        data={questions}
        keyExtractor={(q) => q.id}
        contentContainerStyle={s.examScroll}
        showsVerticalScrollIndicator={false}
        initialNumToRender={6}
        windowSize={7}
        extraData={answers}
        renderItem={({ item, index }) => (
          <ExamRow q={item} n={index + 1} first={index === 0} value={answers[item.id] ?? null} failed={!!failed[item.id]} onChoose={onChoose} />
        )}
      />
      <View style={[s.foot, footBottom]}>
        <Text style={s.footTitle}>{`${given} di ${questions.length || snap.totalQuestions} risposte`}</Text>
        <Text style={s.footLine}>Puoi cambiarle finché il quiz è aperto</Text>
      </View>
    </View>
  );
});

const ExamRow = memo(function ExamRow({
  q,
  n,
  first,
  value,
  failed,
  onChoose,
}: {
  q: AulaLiveQuestion;
  n: number;
  first: boolean;
  value: boolean | null;
  failed: boolean;
  onChoose: (id: string, v: boolean) => void;
}) {
  const press = useCallback((v: boolean) => onChoose(q.id, v), [onChoose, q.id]);
  return (
    <View style={[s.examRow, !first && s.examRule]}>
      <Text style={s.kicker}>{`Domanda ${n}`}</Text>
      <View style={s.examTop}>
        <Text style={s.examText}>{q.text}</Text>
        {q.media ? (
          <View style={s.thumb}>
            <TheoryFigure media={q.media} size={ab(44)} />
          </View>
        ) : null}
      </View>
      <View style={[s.choices, s.examChoices]}>
        {[true, false].map((v) => (
          <QuizChoice key={String(v)} value={v} state={value == null ? 'idle' : value === v ? 'picked' : 'muted'} locked={false} onPress={press} />
        ))}
      </View>
      {failed ? <Text style={[s.sent, { color: V2.danger }]}>Risposta non inviata. Tocca di nuovo.</Text> : null}
    </View>
  );
});

// ── Fine ───────────────────────────────────────────────────────────────────────

const LiveEnd = memo(function LiveEnd({
  top,
  snap,
  name,
  onDone,
  footBottom,
}: {
  top: number;
  snap: AulaLiveSnapshot;
  name: string | null;
  onDone: () => void;
  footBottom: object;
}) {
  const total = snap.summary?.total ?? snap.totalQuestions;
  const score = snap.summary?.rows.find((r) => r.name === name)?.score ?? 0;
  return (
    <View style={s.fill}>
      <Head top={top} />
      <View style={s.moment}>
        <Icon3D source={endArt(score, total)} size={ab(170)} />
        <Text style={s.momentTitle}>{`${score} di ${total}`}</Text>
        <Text style={s.momentLine}>Guarda la classifica sullo schermo.</Text>
      </View>
      <View style={[s.foot, footBottom]}>
        <Button label="Fatto" onPress={onDone} style={s.wide} testID="aula-done" />
      </View>
    </View>
  );
});

const ExamEnd = memo(function ExamEnd({
  top,
  snap,
  onDone,
  footBottom,
}: {
  top: number;
  snap: AulaLiveSnapshot;
  onDone: () => void;
  footBottom: object;
}) {
  const questions = snap.questions ?? [];
  const you = snap.you && 'answers' in snap.you ? snap.you : null;
  const total = you?.total ?? questions.length;
  const score = you?.score ?? questions.filter((q) => q.correctAnswer != null && you?.answers[q.id] === q.correctAnswer).length;
  // Prima le vuote e le sbagliate, poi le giuste (nell'ordine del quiz).
  const rows = useMemo(() => {
    const all = questions.map((q) => {
      const given = you?.answers[q.id];
      const right = given != null && q.correctAnswer != null && given === q.correctAnswer;
      const sub =
        q.correctAnswer == null
          ? given == null
            ? 'Non hai risposto'
            : `Hai risposto ${vf(given)}`
          : given == null
            ? `Non hai risposto · era ${vf(q.correctAnswer)}`
            : right
              ? `Hai risposto ${vf(given)} · giusta`
              : `Hai risposto ${vf(given)} · era ${vf(q.correctAnswer)}`;
      return { id: q.id, text: q.text, sub, right };
    });
    return [...all.filter((r) => !r.right), ...all.filter((r) => r.right)];
  }, [questions, you]);
  return (
    <View style={s.fill}>
      <ScrollView style={s.fill} contentContainerStyle={[s.examEnd, { paddingTop: top + ab(36) }]} showsVerticalScrollIndicator={false}>
        <View style={s.center}>
          <Icon3D source={endArt(score, total)} size={ab(130)} />
          <Text style={[s.momentTitle, s.examEndTitle]}>{`${score} di ${total}`}</Text>
          <Text style={s.examEndLine}>Le tue risposte giuste. Qui sotto la correzione.</Text>
        </View>
        <Text style={s.section}>Correzione</Text>
        {rows.map((r, i) => (
          <View key={r.id} style={[s.fixRow, i > 0 && s.examRule]}>
            <Text style={s.fixText} numberOfLines={2}>
              {r.text}
            </Text>
            <Text style={s.fixSub}>{r.sub}</Text>
          </View>
        ))}
      </ScrollView>
      <View style={[s.foot, footBottom]}>
        <Button label="Fatto" onPress={onDone} style={s.wide} testID="aula-done" />
      </View>
    </View>
  );
});

// ── Chiuso / errore ────────────────────────────────────────────────────────────

/** Icone già in uso nell'app (design-system §1.6): clessidra = tempo passato, barriera = ingresso chiuso. */
const ERROR_ART: Record<AulaErrorArt, ImageSourcePropType> = {
  time: require('../../../assets/icons3d-ai/clessidra.png'),
  stop: require('../../../assets/icons3d-ai/barriera-grande.png'),
};

function Closed({
  top,
  title,
  line,
  art,
  cta,
  onPress,
  footBottom,
}: {
  top: number;
  title: string;
  line: string;
  art: AulaErrorArt;
  cta: string;
  onPress: () => void;
  footBottom: object;
}) {
  return (
    <View style={s.fill}>
      <Head top={top} />
      <View style={s.moment}>
        <Icon3D source={ERROR_ART[art]} size={ab(170)} />
        <Text style={s.momentTitle}>{title}</Text>
        <Text style={s.momentLine}>{line}</Text>
      </View>
      <View style={[s.foot, footBottom]}>
        <Button label={cta} onPress={onPress} style={s.wide} testID="aula-closed-cta" />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  fill: { flex: 1 },
  x: { position: 'absolute', left: ab(12), height: ab(52), justifyContent: 'center', zIndex: 10 },
  head: { height: ab(52), alignItems: 'center', justifyContent: 'center', paddingHorizontal: ab(64) },
  headTitle: { ...V2_TYPE.subhead },
  // Tavola 7: il momento parte 44 sotto la testata (150 dal bordo del telefono), icona 170, titolo 25/600 a 20.
  moment: { alignItems: 'center', paddingHorizontal: V2_GUTTER, paddingTop: ab(44) },
  momentTitle: { ...V2_TYPE.title, textAlign: 'center', marginTop: ab(20) },
  momentLine: { ...V2_TYPE.meta, lineHeight: ab(20), textAlign: 'center', marginTop: ab(8), maxWidth: ab(300) },
  count: { color: V2.ink, marginTop: ab(28) },
  liveScroll: { paddingHorizontal: V2_GUTTER, paddingTop: ab(12), paddingBottom: ab(48) },
  question: { fontFamily: V2_FONT.semibold, fontSize: ab(22), lineHeight: ab(28), letterSpacing: -0.4, color: V2.ink },
  figure: { marginTop: ab(20), height: ab(180), borderRadius: ab(12), backgroundColor: '#F7F7F7', alignItems: 'center', justifyContent: 'center' },
  choices: { flexDirection: 'row', gap: ab(12), marginTop: ab(20) },
  outcome: { ...V2_TYPE.headline, marginTop: ab(20) },
  sent: { ...V2_TYPE.callout, marginTop: ab(16) },
  examScroll: { paddingHorizontal: V2_GUTTER, paddingBottom: ab(140) },
  examRow: { paddingVertical: ab(24) },
  examRule: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: V2.line },
  kicker: { ...V2_TYPE.meta },
  examTop: { flexDirection: 'row', gap: ab(16), marginTop: ab(6) },
  examText: { flex: 1, fontFamily: V2_FONT.medium, fontSize: ab(17), lineHeight: ab(23), color: V2.ink },
  thumb: { width: ab(64), height: ab(64), borderRadius: ab(12), backgroundColor: '#F7F6F3', alignItems: 'center', justifyContent: 'center' },
  examChoices: { marginTop: ab(14) },
  foot: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: V2.bg,
    borderTopWidth: StyleSheet.hairlineWidth * 2,
    borderTopColor: V2.line,
    paddingHorizontal: V2_GUTTER,
    paddingTop: ab(16),
  },
  footTitle: { ...V2_TYPE.subhead },
  footLine: { ...V2_TYPE.meta, marginTop: ab(2) },
  wide: { alignSelf: 'stretch' },
  examEnd: { paddingHorizontal: V2_GUTTER, paddingBottom: ab(140) },
  center: { alignItems: 'center' },
  examEndTitle: { marginTop: ab(16) },
  examEndLine: { ...V2_TYPE.callout, textAlign: 'center', marginTop: ab(6) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(32), marginBottom: ab(8) },
  fixRow: { paddingVertical: ab(16) },
  fixText: { ...V2_TYPE.body, lineHeight: ab(20) },
  fixSub: { ...V2_TYPE.meta, marginTop: ab(2) },
});
