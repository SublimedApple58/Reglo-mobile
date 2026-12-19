import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  interpolateColor,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';
import { useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bone, Button, CloseX, ConfettiBurst, SkText, SkeletonPulse } from '../../components/v2';
import { FaceInitial } from '../../components/v2/Face';
import { Icon3D } from '../../components/clay/Icon3D';
import { TheoryFigure } from '../../components/theory/TheoryFigure';
import { useTabBarCover } from '../../components/sheetPresence';
import { useTabPageReserve } from '../../components/tabBarSpace';
import { useQuizInvalidate } from '../../hooks/queries/useQuiz';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import * as Haptics from '../../utils/haptics';
import { QUIZ_ART, QUIZ_COVER_BG } from '../quiz/quizUi';
import { QuizChoice } from '../quiz/QuizChoice';
import { aulaErrorCopy, cleanAulaCode, type AulaErrorAction, type AulaErrorArt } from '../../aula/aulaCode';
import { useAulaLive } from '../../aula/useAulaLive';
import type { AulaLiveQuestion, AulaLiveSnapshot } from '../../types/regloApi';

/**
 * Quiz in aula dal vivo. Pagina a tutto schermo spinta sopra le tab, niente gesto indietro (la X chiede «Vuoi uscire
 * dal quiz?»), schermo sempre acceso. UN componente che passa da uno stato all'altro senza cambiare pagina: ogni
 * stato è uno strato che, visto una volta, resta montato; il passaggio è una dissolvenza incrociata di 200 ms sul
 * thread UI (mai rimontaggi).
 *
 * Una alla volta = il «Telecomando» (piano 026, tavola A approvata da Tiziano il 19/12/2026): il telefono è il
 * pulsante. In alto la barra delle domande; la domanda arriva dal basso con una molla smorzata (0,95 → 1) e un haptic
 * leggero; due tasti grandi nel pollice; sopra, i volti della classe e quanti hanno già risposto. Al tocco (haptic
 * deciso) il tasto scelto si allarga a tutto il pannello nero, l'altro sfuma, e la barra della classe (lime) si
 * riempie a ogni risposta. Alla svelata il pannello diventa verde tenue o rosa con «Giusta!» / «Sbagliata» e quante
 * giuste in classe. Tutto con transform/opacità/colori sul thread UI: un nuovo conteggio cambia solo testi e la barra.
 *
 * - Attesa (LOBBY): icona dell'aula, «Ci sei, Sofia», la riga, «12 in classe».
 * - Tutte insieme (EXAM): l'elenco delle domande con le tessere, sotto «12 di 20 risposte».
 * - Fine: la posizione è il protagonista (trofeo, «3°», «su 18 in classe»), giuste/sbagliate/senza risposta, i primi
 *   tre con te evidenziato; coriandoli se sei sul podio. In EXAM sotto c'è la correzione.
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

/** Molla smorzata (rapporto 1): arriva senza rimbalzo visibile. Si usa solo dal thread JS. */
const SETTLE = { duration: 420, dampingRatio: 1 };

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

/** Come «Com'è andata»: trofeo se gli errori stanno nel 10% (la soglia dell'esame) o sei sul podio, piantina se no. */
const endArt = (score: number, total: number, place: number | null): ImageSourcePropType =>
  (place != null && place <= 3) || (total > 0 && total - score <= Math.floor(total * 0.1)) ? QUIZ_ART.passed : QUIZ_ART.failed;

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
  // Tavola A: il telecomando finisce 8 sopra la barra di casa (42 dal bordo su un iPhone con la barra).
  const bottom = Math.max(insets.bottom, ab(16)) + ab(8) - reserve;
  const done = useCallback(() => router.back(), [router]);

  return (
    <View style={s.root} testID="aula-live">
      <StatusBar style="dark" />
      {KINDS.map((k) =>
        seen.has(k) || k === kind ? (
          <Layer key={k} on={k === kind}>
            {k === 'bones' ? <LobbyBones top={top} /> : null}
            {k === 'lobby' && snap ? <Lobby top={top} name={live.name} count={snap.participantCount} /> : null}
            {k === 'live' && snap ? <LiveQuestion top={top} bottom={bottom} snap={snap} name={live.name} answer={live.answer} /> : null}
            {k === 'exam' && snap ? <ExamList top={top} snap={snap} answer={live.answer} footBottom={footBottom} /> : null}
            {k === 'end' && snap ? <LiveEnd top={top} snap={snap} name={live.name} onDone={done} footBottom={footBottom} /> : null}
            {k === 'examEnd' && snap ? <ExamEnd top={top} snap={snap} name={live.name} onDone={done} footBottom={footBottom} /> : null}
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

/** Testata 48 sotto l'ora (la X sta sopra, ferma). */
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

/** Volto della classe col bordo bianco (tavola A: 30 col filo bianco di 2, sovrapposti di 8). */
const Ring = memo(function Ring({ name, size = ab(30), style }: { name: string; size?: number; style?: object }) {
  const edge = ab(2);
  return (
    <View style={[s.ring, { width: size, height: size, borderRadius: size / 2, padding: edge }, style]}>
      <FaceInitial seed={name} name={name} size={size - edge * 2} />
    </View>
  );
});

/** Barra piena per `f` (0…1) con le sole trasformazioni: il riempimento scorre dentro il binario. */
function FillBar({ f, width, height, color, instantKey }: { f: number; width: number; height: number; color: string; instantKey?: string | null }) {
  const v = useSharedValue(f);
  const lastKey = useRef(instantKey);
  useEffect(() => {
    if (lastKey.current !== instantKey) {
      lastKey.current = instantKey;
      v.value = f;
      return;
    }
    v.value = withTiming(f, { duration: 400 });
  }, [f, instantKey, v]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: -(1 - v.value) * width }] }));
  const r = height / 2;
  return (
    <View style={{ width, height, borderRadius: r, backgroundColor: V2.line, overflow: 'hidden' }}>
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: r, backgroundColor: color }, style]} />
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

// ── Una alla volta: il telecomando ─────────────────────────────────────────────

type LiveView = { q: AulaLiveQuestion; index: number; total: number };
type Panel = 'pending' | 'right' | 'wrong' | 'none';
/** Il pannello: nero in attesa, poi verde tenue / rosa / grigio alla svelata (il lime non tocca mai il nero). */
const PANEL: Record<Panel, { bg: string; ink: string; sub: string }> = {
  pending: { bg: V2.ink, ink: '#FFFFFF', sub: '#E6E6E6' },
  right: { bg: V2.brandSoft, ink: V2.onBrand, sub: V2.onBrand },
  wrong: { bg: V2.dangerSoft, ink: V2.danger, sub: V2.danger },
  none: { bg: '#F2F2F2', ink: V2.ink, sub: V2.ink2 },
};
const PAD_H = ab(228);
const PAD_GAP = ab(12);
const KEY_EDGE = '#DDDDDD';
const TITLE = ab(34);
const TITLE_SMALL = ab(28) / TITLE;
const TITLE_LIFT = -ab(15);
const SUB_DROP = ab(25);

const LiveQuestion = memo(function LiveQuestion({
  top,
  bottom,
  snap,
  name,
  answer,
}: {
  top: number;
  bottom: number;
  snap: AulaLiveSnapshot;
  name: string | null;
  answer: (v: boolean, qid?: string) => Promise<void>;
}) {
  const { width: winW } = useWindowDimensions();
  const padW = winW - V2_GUTTER * 2;
  const q = snap.question;
  const index = snap.currentIndex ?? 0;

  // La domanda mostrata cambia a pagina invisibile: la vecchia sfuma (140 ms), la nuova arriva dal basso con la molla.
  const [shown, setShown] = useState<LiveView | null>(q ? { q, index, total: snap.totalQuestions } : null);
  const o = useSharedValue(0);
  const y = useSharedValue(0);
  const k = useSharedValue(1);
  const swap = useCallback((v: LiveView) => setShown(v), []);
  useEffect(() => {
    if (!q) return;
    if (!shown || shown.q.id === q.id) {
      if (!shown || shown.q !== q || shown.index !== index || shown.total !== snap.totalQuestions) {
        setShown({ q, index, total: snap.totalQuestions });
      }
      return;
    }
    const next = { q, index, total: snap.totalQuestions };
    o.value = withTiming(0, { duration: 140 }, (done) => {
      if (done) runOnJS(swap)(next);
    });
  }, [q, index, snap.totalQuestions]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = shown?.q.id ?? null;
  const arrived = useRef<string | null>(null);
  const rise = ab(24);
  useEffect(() => {
    if (!current || arrived.current === current) return;
    const first = arrived.current == null;
    arrived.current = current;
    o.value = 0;
    y.value = rise;
    k.value = 0.95;
    o.value = withTiming(1, { duration: 200 });
    y.value = withSpring(0, SETTLE);
    k.value = withSpring(1, SETTLE);
    if (!first) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [current, o, y, k, rise]);
  const page = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateY: y.value }, { scale: k.value }] }));

  const revealed = snap.status === 'QUESTION_REVEALED';
  const you = snap.you && 'answered' in snap.you ? snap.you : null;
  // Il tocco anima subito il tasto; «Risposta registrata» compare solo quando il server l'ha presa.
  const [mine, setMine] = useState<{ id: string; value: boolean; sent: boolean } | null>(null);
  const [failedId, setFailedId] = useState<string | null>(null);
  const serverPick = you?.answered && you.answer != null ? you.answer : null;
  const picked = mine && mine.id === current ? mine.value : serverPick;
  const sent = (!!mine && mine.id === current && mine.sent) || serverPick != null;

  const onChoose = useCallback(
    (v: boolean) => {
      if (!current) return;
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setFailedId(null);
      setMine({ id: current, value: v, sent: false });
      answer(v)
        .then(() => setMine((m) => (m && m.id === current ? { ...m, sent: true } : m)))
        .catch(() => {
          // Non presa: il pannello torna ai due tasti e la riga sopra lo dice.
          setMine((m) => (m && m.id === current ? null : m));
          setFailedId(current);
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        });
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

  // Il tasto che diventa pannello: quello scelto; senza risposta, alla svelata, quello giusto.
  const open: boolean | null = picked ?? (outcome === 'none' ? truth : null);
  const panel: Panel = outcome ?? 'pending';
  const counts = snap.reveal?.counts ?? null;
  const classTotal = counts ? counts.correct + counts.wrong + counts.noAnswer : snap.participantCount;
  const rightLine = counts ? `${counts.correct} ${counts.correct === 1 ? 'giusta' : 'giuste'} su ${classTotal}` : '';
  const outcomeTitle = outcome === 'right' ? 'Giusta!' : outcome === 'wrong' ? 'Sbagliata' : outcome === 'none' ? 'Non hai risposto' : '';
  const outcomeSub =
    outcome === 'right' ? rightLine : outcome && truth != null ? [`Era ${vf(truth)}`, rightLine].filter(Boolean).join(' · ') : '';

  // Chi ha risposto: alla svelata i nomi veri (`reveal.results`); prima `answeredNames` se il server li manda,
  // altrimenti il numero giusto di volti (tu per primo, poi la classe in ordine).
  const inClass = Math.max(snap.participantCount, snap.answeredCount ?? 0, snap.names.length);
  const answeredNames = useMemo(() => {
    if (snap.reveal) {
      const done = snap.reveal.results.filter((r) => r.answered).map((r) => r.name);
      return name && done.includes(name) ? [name, ...done.filter((x) => x !== name)] : done;
    }
    // Prima della tua risposta la fila non si vede: resta vuota, così quando compare tu sei il primo.
    if (picked == null) return [];
    if (snap.answeredNames) return name ? [name, ...snap.answeredNames.filter((x) => x !== name)] : snap.answeredNames;
    const n = Math.max(1, snap.answeredCount ?? 0);
    return [...(name ? [name] : []), ...snap.names.filter((x) => x !== name)].slice(0, n);
  }, [snap.reveal, snap.answeredNames, snap.answeredCount, snap.names, name, picked]);

  // Domanda in secondo piano mentre si aspetta; torna piena alla svelata (si rilegge con la risposta).
  const dim = useSharedValue(1);
  const dimKey = useRef(current);
  const dimTo = open != null && !outcome ? 0.35 : 1;
  useEffect(() => {
    if (dimKey.current !== current) {
      dimKey.current = current;
      dim.value = dimTo;
      return;
    }
    dim.value = withTiming(dimTo, { duration: 200 });
  }, [dimTo, current, dim]);
  const dimStyle = useAnimatedStyle(() => ({ opacity: dim.value }));

  return (
    <View style={s.fill}>
      <LiveHead top={top} index={shown?.index ?? index} total={shown?.total ?? snap.totalQuestions} />
      {shown ? (
        <Animated.View style={[s.fill, page]}>
          <Animated.View style={[s.fill, dimStyle]}>
            <ScrollView style={s.fill} contentContainerStyle={s.liveScroll} showsVerticalScrollIndicator={false}>
              <Text style={s.question} accessibilityRole="header">
                {shown.q.text}
              </Text>
              {shown.q.media ? (
                <View style={s.figure}>
                  <TheoryFigure media={shown.q.media} size={ab(112)} />
                </View>
              ) : null}
            </ScrollView>
          </Animated.View>
          <LiveZone qid={current} waiting={open != null} names={answeredNames} total={inClass} failed={failedId === current} width={padW} />
          <View style={[s.pad, { height: PAD_H, marginBottom: bottom }]}>
            {[true, false].map((v) => (
              <Key
                key={String(v)}
                value={v}
                qid={current}
                state={open == null ? 'idle' : open === v ? 'open' : 'gone'}
                panel={panel}
                title={open === v ? outcomeTitle : ''}
                sub={open === v ? outcomeSub : ''}
                sent={open === v && sent && !outcome}
                locked={picked != null || revealed}
                keyW={(padW - PAD_GAP) / 2}
                padW={padW}
                onChoose={onChoose}
              />
            ))}
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
});

/** Testata della domanda: la X (sopra, ferma), la barra delle domande e «3/20» (tavola A). */
const LiveHead = memo(function LiveHead({ top, index, total }: { top: number; index: number; total: number }) {
  const [w, setW] = useState(0);
  const onLayout = useCallback((e: LayoutChangeEvent) => setW(Math.round(e.nativeEvent.layout.width)), []);
  const f = total > 0 ? Math.min(1, (index + 1) / total) : 0;
  return (
    <View style={[s.liveHead, { marginTop: top }]}>
      <View style={s.fill} onLayout={onLayout}>
        {w > 0 ? <FillBar f={f} width={w} height={ab(4)} color={V2.ink} /> : null}
      </View>
      <Text style={s.liveNum}>{total > 0 ? `${index + 1}/${total}` : ''}</Text>
    </View>
  );
});

const FACE = ab(30);
const FACE_STEP = ab(22);
const COUNT_W = ab(48);

/**
 * Sopra il telecomando (Tiziano 19/12/2026). Prima di rispondere: niente (non si vede chi ha già risposto); solo
 * l'errore se la risposta non è passata. Dopo la risposta e alla svelata: la fila dei volti di chi ha risposto, che
 * si riempie dal vivo; accanto, piccolo, «14/18». La fila ha un posto fisso per ogni compagno (`Seat`, mai
 * rimontato): un volto nuovo entra nel suo posto in dissolvenza con la scala 0,9 → 1 sul thread UI.
 */
const LiveZone = memo(function LiveZone({
  qid,
  waiting,
  names,
  total,
  failed,
  width,
}: {
  qid: string | null;
  waiting: boolean;
  names: string[];
  total: number;
  failed: boolean;
  width: number;
}) {
  const sw = useSharedValue(waiting ? 1 : 0);
  const lastQ = useRef(qid);
  useEffect(() => {
    if (lastQ.current !== qid) {
      lastQ.current = qid;
      sw.value = waiting ? 1 : 0;
      return;
    }
    sw.value = withTiming(waiting ? 1 : 0, { duration: 200 });
  }, [waiting, qid, sw]);
  const rowStyle = useAnimatedStyle(() => ({ opacity: sw.value }));

  // L'ordine della fila resta quello d'arrivo: un nome già seduto non cambia posto; domanda nuova = fila vuota.
  const order = useRef<{ qid: string | null; list: string[] }>({ qid, list: [] });
  if (order.current.qid !== qid) order.current = { qid, list: [] };
  const seated = order.current.list;
  const still = new Set(names);
  const kept = seated.filter((n) => still.has(n));
  const fresh = names.filter((n) => !kept.includes(n));
  if (kept.length !== seated.length || fresh.length > 0) order.current.list = [...kept, ...fresh];
  const list = order.current.list;

  // Posti al passo della tavola (22): quanti ce ne stanno; chi resta fuori lo dice il numero accanto.
  const step = FACE_STEP;
  const shown = Math.max(1, Math.min(Math.max(1, total), Math.floor((width - COUNT_W - FACE) / step) + 1));
  const filled = Math.min(list.length, shown);
  // Il numero segue l'ultimo volto: scorre con un transform (niente layout), subito a domanda nuova.
  const countX = useSharedValue(filled > 0 ? FACE + step * (filled - 1) : 0);
  const countTo = filled > 0 ? FACE + step * (filled - 1) : 0;
  const countQ = useRef(qid);
  useEffect(() => {
    const same = countQ.current === qid;
    countQ.current = qid;
    // Mentre la fila è nascosta il numero si mette a posto senza corsa.
    countX.value = same && sw.value > 0 ? withTiming(countTo, { duration: 220 }) : countTo;
  }, [countTo, qid, countX, sw]);
  const countStyle = useAnimatedStyle(() => ({ transform: [{ translateX: countX.value }] }));
  return (
    <View style={s.zone}>
      {failed ? (
        <View style={s.facesRow} pointerEvents="none">
          <Text style={[s.zoneLine, { color: V2.danger }]} numberOfLines={1}>
            Risposta non inviata. Tocca di nuovo.
          </Text>
        </View>
      ) : null}
      <Animated.View style={[s.facesRow, rowStyle]} pointerEvents="none" accessible accessibilityLabel={`${list.length} di ${total} hanno risposto`}>
        {Array.from({ length: shown }, (_, i) => (
          <Seat key={i} left={i * step} name={list[i] ?? null} qid={qid} />
        ))}
        <Animated.Text style={[s.faceCount, countStyle]}>{`${list.length}/${total}`}</Animated.Text>
      </Animated.View>
    </View>
  );
});

/** Un posto della fila: vuoto finché nessuno ci siede; il volto nuovo entra (opacità 0 → 1, scala 0,9 → 1). */
const Seat = memo(function Seat({ left, name, qid }: { left: number; name: string | null; qid: string | null }) {
  const on = useSharedValue(name ? 1 : 0);
  const [who, setWho] = useState(name);
  if (name && name !== who) setWho(name);
  const lastQ = useRef(qid);
  useEffect(() => {
    if (lastQ.current !== qid) {
      // Domanda nuova (pagina invisibile): il posto si svuota senza corsa.
      lastQ.current = qid;
      on.value = name ? 1 : 0;
      return;
    }
    on.value = withTiming(name ? 1 : 0, { duration: 220 });
  }, [name, qid, on]);
  const style = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ scale: 0.9 + 0.1 * on.value }] }));
  return (
    <Animated.View style={[s.seat, { left }, style]}>
      {who ? <Ring name={who} /> : null}
    </Animated.View>
  );
});

/**
 * Un tasto del telecomando. Fermo: bianco col filo, «Vero» 28/600. Scelto: si allarga a tutto il pannello (molla
 * smorzata sul thread UI), diventa nero e la parola cresce a 34; sotto «Risposta registrata». Svelata: il colore
 * passa al verde tenue / rosa / grigio, la parola lascia il posto a «Giusta!» e alla riga della classe. Il testo è
 * disegnato a 34 e rimpicciolito da fermo, così resta nitido.
 */
const Key = memo(function Key({
  value,
  qid,
  state,
  panel,
  title,
  sub,
  sent,
  locked,
  keyW,
  padW,
  onChoose,
}: {
  value: boolean;
  qid: string | null;
  state: 'idle' | 'open' | 'gone';
  panel: Panel;
  title: string;
  sub: string;
  sent: boolean;
  locked: boolean;
  keyW: number;
  padW: number;
  onChoose: (v: boolean) => void;
}) {
  const g = useSharedValue(state === 'open' ? 1 : 0);
  const gone = useSharedValue(state === 'gone' ? 1 : 0);
  const rev = useSharedValue(title ? 1 : 0);
  const subO = useSharedValue(sent ? 1 : 0);
  const bg = useSharedValue(PANEL[panel].bg);
  const ink = useSharedValue(PANEL[panel].ink);
  const subC = useSharedValue(PANEL[panel].sub);
  const press = useSharedValue(1);
  // Le parole della svelata restano scritte mentre sfumano.
  const [words, setWords] = useState({ title, sub });
  if (title && (title !== words.title || sub !== words.sub)) setWords({ title, sub });

  const lastQ = useRef(qid);
  useEffect(() => {
    const c = PANEL[panel];
    if (lastQ.current !== qid) {
      // Domanda nuova (la pagina è invisibile): tutto torna fermo senza corsa.
      lastQ.current = qid;
      g.value = state === 'open' ? 1 : 0;
      gone.value = state === 'gone' ? 1 : 0;
      rev.value = title ? 1 : 0;
      subO.value = sent ? 1 : 0;
      bg.value = c.bg;
      ink.value = c.ink;
      subC.value = c.sub;
      press.value = 1;
      return;
    }
    g.value = withSpring(state === 'open' ? 1 : 0, SETTLE);
    gone.value = withTiming(state === 'gone' ? 1 : 0, { duration: 160 });
    rev.value = withTiming(title ? 1 : 0, { duration: 240 });
    subO.value = withTiming(sent ? 1 : 0, { duration: 180 });
    bg.value = withTiming(c.bg, { duration: 240 });
    ink.value = withTiming(c.ink, { duration: 240 });
    subC.value = withTiming(c.sub, { duration: 240 });
  }, [qid, state, panel, title, sent]); // eslint-disable-line react-hooks/exhaustive-deps

  const rest = value ? 0 : keyW + PAD_GAP;
  const grow = padW - keyW;
  const box = useAnimatedStyle(() => ({
    left: rest * (1 - g.value),
    width: keyW + grow * g.value,
    opacity: 1 - gone.value,
    backgroundColor: interpolateColor(g.value, [0, 1], ['#FFFFFF', bg.value]),
    borderColor: interpolateColor(g.value, [0, 1], [KEY_EDGE, bg.value]),
    transform: [{ scale: press.value }],
  }));
  const small = TITLE_SMALL;
  const lift = TITLE_LIFT;
  const label = useAnimatedStyle(() => ({
    transform: [{ translateY: lift * g.value }, { scale: small + (1 - small) * g.value }],
  }));
  const wordA = useAnimatedStyle(() => ({
    opacity: 1 - rev.value,
    color: interpolateColor(g.value, [0, 1], [V2.ink, ink.value]),
  }));
  const wordB = useAnimatedStyle(() => ({ opacity: rev.value, color: ink.value }));
  const subA = useAnimatedStyle(() => ({ opacity: subO.value * (1 - rev.value) * g.value, color: subC.value }));
  const subB = useAnimatedStyle(() => ({ opacity: rev.value * g.value, color: subC.value }));

  const onPressIn = useCallback(() => {
    if (!locked) press.value = withTiming(0.97, { duration: 90 });
  }, [locked, press]);
  const onPressOut = useCallback(() => {
    press.value = withSpring(1, SETTLE);
  }, [press]);
  const onPress = useCallback(() => {
    if (!locked) onChoose(value);
  }, [locked, onChoose, value]);

  const word = vf(value);
  return (
    <Animated.View style={[s.key, { zIndex: state === 'open' ? 2 : 1 }, box]}>
      <Pressable
        style={s.keyHit}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        onPress={onPress}
        disabled={locked}
        accessibilityRole="button"
        accessibilityLabel={state === 'open' && title ? `${title}. ${sub}` : word}
        accessibilityState={{ disabled: locked, selected: state === 'open' }}
        testID={`aula-key-${value ? 'true' : 'false'}`}
      >
        {/* Le parole stanno su un piano largo quanto il pannello, centrato: allargandosi il tasto non le rimpagina. */}
        <View style={[s.keyPlane, { width: padW, marginLeft: -padW / 2 }]} pointerEvents="none">
          <Animated.View style={[s.keyCenter, label]}>
            <Animated.Text style={[s.keyWord, wordA]} numberOfLines={1}>
              {word}
            </Animated.Text>
            <Animated.Text style={[s.keyWord, s.keyOver, wordB]} numberOfLines={1}>
              {words.title}
            </Animated.Text>
          </Animated.View>
          <View style={[s.keyCenter, { transform: [{ translateY: SUB_DROP }] }]}>
            <Animated.Text style={[s.keySub, subA]} numberOfLines={1}>
              Risposta registrata
            </Animated.Text>
            <Animated.Text style={[s.keySub, s.keyOver, subB]} numberOfLines={1}>
              {words.sub}
            </Animated.Text>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
});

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

type ClassRow = { name: string; score: number; answered: number };
type Standing = {
  /** Posizione a pari merito (1 + chi ha fatto di più); null se non sei in classifica. */
  place: number | null;
  size: number;
  right: number;
  wrong: number;
  none: number;
  total: number;
  /** I primi tre, più te se sei più giù. */
  top: { place: number; name: string; score: number; me: boolean }[];
};

function standingOf(rows: ClassRow[], name: string | null, total: number, participants: number, mine?: { score: number; answered: number }): Standing {
  const placeOf = (score: number) => 1 + rows.filter((r) => r.score > score).length;
  const meIdx = name ? rows.findIndex((r) => r.name === name) : -1;
  const me = meIdx >= 0 ? rows[meIdx] : null;
  const score = mine?.score ?? me?.score ?? 0;
  const answered = Math.min(total, mine?.answered ?? me?.answered ?? 0);
  const ordered = [...rows].sort((a, b) => b.score - a.score);
  const pick = ordered.slice(0, 3);
  if (me && !pick.includes(me)) pick.push(me);
  return {
    place: me ? placeOf(me.score) : null,
    size: Math.max(rows.length, participants),
    right: score,
    wrong: Math.max(0, answered - score),
    none: Math.max(0, total - answered),
    total,
    top: me ? pick.map((r) => ({ place: placeOf(r.score), name: r.name, score: r.score, me: r === me })) : [],
  };
}

/** Il momento della fine (tavola A): trofeo e posizione entrano con la molla, poi i numeri e i primi tre. */
const StandingHero = memo(function StandingHero({ st }: { st: Standing }) {
  const a = useSharedValue(0);
  const b = useSharedValue(0);
  useEffect(() => {
    a.value = withSpring(1, SETTLE);
    b.value = withDelay(90, withSpring(1, SETTLE));
  }, [a, b]);
  const artStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, a.value * 1.5), transform: [{ scale: 0.8 + 0.2 * a.value }] }));
  const numStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, b.value * 1.5), transform: [{ scale: 0.8 + 0.2 * b.value }] }));
  const ranked = st.place != null;
  return (
    <View style={s.center}>
      <Animated.View style={artStyle}>
        <Icon3D source={endArt(st.right, st.total, st.place)} size={ab(150)} />
      </Animated.View>
      <Animated.View style={[s.center, numStyle]}>
        <Text style={s.rank} accessibilityRole="header">
          {ranked ? `${st.place}°` : String(st.right)}
        </Text>
        <Text style={s.rankSub}>{ranked ? `su ${st.size} in classe` : `giuste su ${st.total}`}</Text>
      </Animated.View>
      <View style={s.stat}>
        <Stat n={st.right} label={st.right === 1 ? 'giusta' : 'giuste'} />
        <View style={s.statRule} />
        <Stat n={st.wrong} label={st.wrong === 1 ? 'sbagliata' : 'sbagliate'} />
        <View style={s.statRule} />
        <Stat n={st.none} label="senza risposta" />
      </View>
      {st.top.length > 0 ? (
        <View style={s.list}>
          {st.top.map((r) => (
            <View key={r.name} style={[s.li, r.me && s.liMe]}>
              <Text style={s.liN}>{r.place}</Text>
              <Ring name={r.name} />
              <Text style={s.liName} numberOfLines={1}>
                {r.me ? 'Tu' : r.name}
              </Text>
              <Text style={s.liScore}>{r.score}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
});

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={s.statCell}>
      <Text style={s.statN}>{n}</Text>
      <Text style={s.statL}>{label}</Text>
    </View>
  );
}

/** Sul podio: coriandoli e haptic di festa, una volta. */
function Podium({ place }: { place: number | null }) {
  const on = place != null && place <= 3;
  useEffect(() => {
    if (on) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [on]);
  return on ? <ConfettiBurst /> : null;
}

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
  const st = useMemo(
    () => standingOf(snap.summary?.rows ?? [], name, total, snap.participantCount),
    [snap.summary, name, total, snap.participantCount],
  );
  return (
    <View style={s.fill}>
      <ScrollView style={s.fill} contentContainerStyle={[s.endScroll, { paddingTop: top + ab(42) }]} showsVerticalScrollIndicator={false}>
        <StandingHero st={st} />
      </ScrollView>
      <View style={[s.foot, footBottom]}>
        <Button label="Fatto" onPress={onDone} style={s.wide} testID="aula-done" />
      </View>
      <Podium place={st.place} />
    </View>
  );
});

const ExamEnd = memo(function ExamEnd({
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
  const questions = snap.questions ?? [];
  const you = snap.you && 'answers' in snap.you ? snap.you : null;
  const total = you?.total ?? questions.length;
  const score = you?.score ?? questions.filter((q) => q.correctAnswer != null && you?.answers[q.id] === q.correctAnswer).length;
  const answered = questions.filter((q) => you?.answers[q.id] != null).length;
  const st = useMemo(
    () => standingOf(snap.examResults?.rows ?? [], name, total, snap.participantCount, { score, answered }),
    [snap.examResults, name, total, snap.participantCount, score, answered],
  );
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
      <ScrollView style={s.fill} contentContainerStyle={[s.endScroll, { paddingTop: top + ab(42) }]} showsVerticalScrollIndicator={false}>
        <StandingHero st={st} />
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
      <Podium place={st.place} />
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
  x: { position: 'absolute', left: ab(12), height: ab(48), justifyContent: 'center', zIndex: 10 },
  head: { height: ab(48), alignItems: 'center', justifyContent: 'center', paddingHorizontal: ab(64) },
  headTitle: { ...V2_TYPE.subhead },
  // Tavola 7: il momento parte 48 sotto la testata (150 dal bordo del telefono), icona 170, titolo 25/600 a 20.
  moment: { alignItems: 'center', paddingHorizontal: V2_GUTTER, paddingTop: ab(48) },
  momentTitle: { ...V2_TYPE.title, textAlign: 'center', marginTop: ab(20) },
  momentLine: { ...V2_TYPE.meta, lineHeight: ab(20), textAlign: 'center', marginTop: ab(8), maxWidth: ab(300) },
  count: { color: V2.ink, marginTop: ab(28) },
  ring: { backgroundColor: '#FFFFFF' },
  // Tavola A — testata: barra da 68 a 68 dai bordi, 4 alta, «3/20» 14 grigio a destra.
  liveHead: { height: ab(48), flexDirection: 'row', alignItems: 'center', paddingLeft: ab(68), paddingRight: V2_GUTTER },
  liveNum: { ...V2_TYPE.meta, lineHeight: ab(24), marginLeft: ab(14), fontVariant: ['tabular-nums'] },
  liveScroll: { paddingHorizontal: V2_GUTTER, paddingTop: ab(22), paddingBottom: ab(16) },
  question: { fontFamily: V2_FONT.semibold, fontSize: ab(22), lineHeight: ab(28), letterSpacing: -0.4, color: V2.ink },
  figure: { marginTop: ab(20), height: ab(150), borderRadius: ab(16), backgroundColor: QUIZ_COVER_BG, alignItems: 'center', justifyContent: 'center' },
  // Zona dal vivo: la fila dei volti 24 sopra il telecomando (tavola A), accanto il numero piccolo.
  zone: { height: ab(50), marginHorizontal: V2_GUTTER, marginBottom: ab(24) },
  facesRow: { position: 'absolute', left: 0, right: 0, bottom: 0, height: ab(30), flexDirection: 'row', alignItems: 'center', gap: ab(10) },
  seat: { position: 'absolute', top: 0 },
  zoneLine: { ...V2_TYPE.meta },
  faceCount: { ...V2_TYPE.footnote, position: 'absolute', left: ab(10), fontVariant: ['tabular-nums'] },
  // Il telecomando: 228 alto, due tasti a raggio 20 col filo #DDD, 12 fra loro.
  pad: { marginHorizontal: V2_GUTTER },
  key: { position: 'absolute', top: 0, bottom: 0, borderRadius: ab(20), borderWidth: 1, overflow: 'hidden' },
  keyHit: { flex: 1 },
  keyPlane: { position: 'absolute', top: 0, bottom: 0, left: '50%', justifyContent: 'center' },
  keyCenter: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  keyWord: { fontFamily: V2_FONT.semibold, fontSize: TITLE, lineHeight: ab(40), letterSpacing: -0.6, textAlign: 'center' },
  keyOver: { position: 'absolute' },
  keySub: { fontFamily: V2_FONT.regular, fontSize: ab(15), lineHeight: ab(20), textAlign: 'center' },
  choices: { flexDirection: 'row', gap: ab(12), marginTop: ab(20) },
  sent: { ...V2_TYPE.callout, marginTop: ab(16) },
  examScroll: { paddingHorizontal: V2_GUTTER, paddingBottom: ab(140) },
  examRow: { paddingVertical: ab(24) },
  examRule: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: V2.line },
  kicker: { ...V2_TYPE.meta },
  examTop: { flexDirection: 'row', gap: ab(16), marginTop: ab(6) },
  examText: { flex: 1, fontFamily: V2_FONT.medium, fontSize: ab(17), lineHeight: ab(23), color: V2.ink },
  thumb: { width: ab(64), height: ab(64), borderRadius: ab(12), backgroundColor: QUIZ_COVER_BG, alignItems: 'center', justifyContent: 'center' },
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
  // Fine (tavola A): trofeo 150, «3°» 72/600, «su 18 in classe» 16 grigio, riquadro dei numeri, i primi tre.
  endScroll: { paddingHorizontal: V2_GUTTER, paddingBottom: ab(140) },
  center: { alignItems: 'center', alignSelf: 'stretch' },
  rank: { fontFamily: V2_FONT.semibold, fontSize: ab(72), lineHeight: ab(76), letterSpacing: -2, color: V2.ink, marginTop: ab(6) },
  rankSub: { fontFamily: V2_FONT.regular, fontSize: ab(16), lineHeight: ab(22), color: V2.ink2, marginTop: ab(2) },
  stat: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    backgroundColor: '#F7F7F7',
    borderRadius: ab(18),
    paddingVertical: ab(18),
    paddingHorizontal: ab(8),
    marginTop: ab(24),
  },
  statCell: { flex: 1, alignItems: 'center' },
  statRule: { width: 1, backgroundColor: KEY_EDGE },
  statN: { fontFamily: V2_FONT.semibold, fontSize: ab(20), lineHeight: ab(24), color: V2.ink },
  statL: { fontFamily: V2_FONT.regular, fontSize: ab(13), lineHeight: ab(18), color: V2.ink2 },
  list: { alignSelf: 'stretch', marginTop: ab(22) },
  li: { flexDirection: 'row', alignItems: 'center', gap: ab(12), height: ab(52), paddingHorizontal: ab(12), borderRadius: ab(12) },
  liMe: { backgroundColor: '#F7F7F7' },
  liN: { width: ab(18), fontFamily: V2_FONT.regular, fontSize: ab(15), color: V2.ink2 },
  liName: { flex: 1, fontFamily: V2_FONT.regular, fontSize: ab(16), color: V2.ink },
  liScore: { fontFamily: V2_FONT.regular, fontSize: ab(15), color: V2.ink2, fontVariant: ['tabular-nums'] },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(32), marginBottom: ab(8) },
  fixRow: { paddingVertical: ab(16) },
  fixText: { ...V2_TYPE.body, lineHeight: ab(20) },
  fixSub: { ...V2_TYPE.meta, marginTop: ab(2) },
});
