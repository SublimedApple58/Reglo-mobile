import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { ClayPressable, Icon3D } from '../components/clay';
import { initialsOf } from '../components/studentLesson/GroupDots';
import { firstName } from '../components/studentLesson/LessonSheetParts';
import { useTabBarOverlap } from '../components/tabBarSpace';
import { SkeletonBlock } from '../components/Skeleton';
import { ToastNotice, ToastTone } from '../components/ToastNotice';
import { useSession } from '../context/SessionContext';
import { useAppointments } from '../hooks/queries/useAppointments';
import { useStudentSwaps } from '../hooks/useStudentSwaps';
import { regloApi } from '../services/regloApi';
import { notificationEvents } from '../services/notificationEvents';
import { swapDetailStore, type SwapTakeResult } from '../stores/swapDetailStore';
import { swapNoticeStore } from '../stores/swapNoticeStore';
import { CLAY } from '../theme/clay';
import { lessonCreditsSheetParams } from '../utils/lessonCreditsError';
import { isUpcomingLesson, monthShort, swapBlockReason, timeRangeWords, weekdayWord } from '../utils/studentLessons';
import { HOME_MOVE, HOME_MOVE_MS } from './allievoHome/homeMotion';
import type { AutoscuolaAppointmentWithRelations, AutoscuolaSwapOfferWithDetails } from '../types/regloApi';

const ART = {
  campanella: require('../../assets/web/menu/bell-gold.png'),
  volante: require('../../assets/vita/volante.png'),
};
const N = ReduceMotion.Never;
const IN = FadeIn.duration(220).reduceMotion(N);
const OUT = FadeOut.duration(150).reduceMotion(N);
const FLY = { duration: HOME_MOVE_MS, easing: Easing.out(Easing.cubic), reduceMotion: N };

/** Il biglietto: misure fisse, così le mensole scorrono senza misurare niente. */
const TICKET_W = 148;
const TICKET_H = 188;
const GAP = 12;
const CUT = 74;
const PAD_X = 20;
const PAD_TOP = 6;
const PAD_BOTTOM = 22;
const DASHES = Array.from({ length: 20 }, (_, i) => i);

const hm = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};
/** «Tua fino alle 8:00»: sta in una riga del biglietto (con due cifre il testo si stringe). */
const keptUntil = (iso: string) => `Tua fino alle ${hm(iso)}`;
const byStart = (a: { startsAt: string }, b: { startsAt: string }) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();

type TicketKind = 'take' | 'give' | 'ceded' | 'off';
type TicketData = { startsAt: string; endsAt?: string | null; last: string | null };
type Rect = { x: number; y: number };

/** Il segno in basso a destra dice cosa fa il biglietto: giù lo prendi, su lo cedi, le tue iniziali se l'hai ceduto. */
const TicketMark = memo(function TicketMark({ kind, busy, initials }: { kind: TicketKind; busy?: boolean; initials: string }) {
  if (kind === 'off') return null;
  if (kind === 'ceded') {
    return (
      <View style={[s.mark, s.markMe]}>
        <Text style={s.markTx} allowFontScaling={false}>
          {initials}
        </Text>
      </View>
    );
  }
  const take = kind === 'take';
  return (
    <View style={[s.mark, s.markBtn, take ? s.markInk : s.markWhite]}>
      {busy ? (
        <ActivityIndicator size="small" color={take ? '#FFFFFF' : CLAY.ink} />
      ) : (
        <Ionicons name={take ? 'arrow-down' : 'arrow-up'} size={20} color={take ? '#FFFFFF' : CLAY.ink} />
      )}
    </View>
  );
});

/** Il disegno del biglietto (anche quello che vola da una mensola all'altra). */
const TicketFace = memo(function TicketFace({
  data,
  kind,
  busy,
  initials,
}: {
  data: TicketData;
  kind: TicketKind;
  busy?: boolean;
  initials: string;
}) {
  return (
    <View style={[s.ticket, kind === 'ceded' && s.ticketCeded]}>
      <View style={kind === 'off' ? s.off : s.fill}>
        <View style={s.stub}>
          <Text style={s.day} allowFontScaling={false}>
            {new Date(data.startsAt).getDate()}
          </Text>
          <Text style={s.month} allowFontScaling={false}>
            {monthShort(data.startsAt)}
          </Text>
        </View>
        <View style={s.body}>
          <Text style={s.t1} numberOfLines={1} maxFontSizeMultiplier={1.15}>
            {weekdayWord(data.startsAt)}
          </Text>
          <Text style={s.t2} numberOfLines={1} maxFontSizeMultiplier={1.15}>
            {timeRangeWords(data)}
          </Text>
          {data.last ? (
            <Text style={s.t2} numberOfLines={1} maxFontSizeMultiplier={1.15} adjustsFontSizeToFit minimumFontScale={0.8}>
              {data.last}
            </Text>
          ) : null}
        </View>
      </View>
      {/* La linea di strappo e le due tacche ai lati. */}
      <View style={s.tear} pointerEvents="none">
        {DASHES.map((i) => (
          <View key={i} style={s.dash} />
        ))}
      </View>
      <View style={[s.notchClip, s.notchLeft]} pointerEvents="none">
        <View style={[s.notch, s.notchInLeft, kind === 'ceded' && s.notchCeded]} />
      </View>
      <View style={[s.notchClip, s.notchRight]} pointerEvents="none">
        <View style={[s.notch, s.notchInRight, kind === 'ceded' && s.notchCeded]} />
      </View>
      <TicketMark kind={kind} busy={busy} initials={initials} />
    </View>
  );
});

const Ticket = memo(function Ticket({
  id,
  data,
  kind,
  busy,
  hidden,
  disabled,
  initials,
  label,
  onPress,
  register,
}: {
  id: string;
  data: TicketData;
  kind: TicketKind;
  busy?: boolean;
  /** Il posto c'è ma il biglietto sta ancora volando. */
  hidden?: boolean;
  disabled?: boolean;
  initials: string;
  label: string;
  onPress?: (id: string) => void;
  register?: (id: string, node: View | null) => void;
}) {
  return (
    <View ref={register ? (n) => register(id, n) : undefined} collapsable={false} style={[s.cell, hidden && s.hidden]}>
      <ClayPressable
        kind="card"
        onPress={onPress ? () => onPress(id) : undefined}
        disabled={disabled || kind === 'off' || !onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: kind === 'off', busy: !!busy }}
        testID={`swap-ticket-${kind}-${id}`}
      >
        <TicketFace data={data} kind={kind} busy={busy} initials={initials} />
      </ClayPressable>
    </View>
  );
});

/** Il posto vuoto della mensola: la sagoma del biglietto, tratteggiata. */
const EmptySlot = memo(function EmptySlot({ art, text }: { art: number; text: string }) {
  return (
    <Animated.View entering={IN} style={s.slot}>
      <View style={[s.tear, s.slotTear]} pointerEvents="none">
        {DASHES.map((i) => (
          <View key={i} style={s.dash} />
        ))}
      </View>
      <Icon3D source={art} size={60} />
      <Text style={s.slotTx} numberOfLines={2} maxFontSizeMultiplier={1.15}>
        {text}
      </Text>
    </Animated.View>
  );
});

const ShelfSkeleton = () => (
  <Animated.View exiting={OUT} style={s.skeleton}>
    <SkeletonBlock width={TICKET_W} height={TICKET_H} radius={22} />
    <SkeletonBlock width={TICKET_W} height={TICKET_H} radius={22} />
    <SkeletonBlock width={TICKET_W} height={TICKET_H} radius={22} />
  </Animated.View>
);

type MateItem = { key: string; offer: AutoscuolaSwapOfferWithDetails; mine: boolean };
type MineItem = { key: string; lesson: AutoscuolaAppointmentWithRelations; blocked: string | null };

const layoutOf = (_: unknown, index: number) => ({ length: TICKET_W + GAP, offset: (TICKET_W + GAP) * index, index });
const mateKey = (i: MateItem) => i.key;
const mineKey = (i: MineItem) => i.key;
const Sep = () => <View style={s.sep} />;

/** «Guida di gruppo: non si può lasciare» → «Guida di gruppo». */
const shortReason = (reason: string) => reason.split(':')[0];

const windowRect = (node: View | null) =>
  new Promise<Rect | null>((resolve) => {
    if (!node) return resolve(null);
    node.measureInWindow((x, y, w) => resolve(w ? { x, y } : null));
  });

/**
 * Tab «Passaguida» dell'allievo (ex «Scambi»; proposta B «due mensole», scelta
 * da Tiziano il 30/11/2026 dopo il feedback di Riccardo: «dal nome non si
 * capisce»). Niente righe di spiegazione: la funzione sta nella forma.
 *
 * - Sopra la mensola dei compagni (cerchi grigi): le guide che hanno ceduto,
 *   la più vicina per prima. Freccia giù = la prendi (riepilogo `swap-detail`,
 *   è una prenotazione vera).
 * - Sotto la tua (cerchio nero con le iniziali): le tue guide in programma.
 *   Freccia su = la cedi (`createSwapOffer`, si riprende quando si vuole).
 * - La guida ceduta SALE sulla mensola dei compagni, al primo posto, col bordo
 *   nero, le tue iniziali e «Tua fino alle …»; toccarla apre il riepilogo con
 *   «Ritira la richiesta».
 *
 * Nessun aggiornamento ottimistico: la freccia gira finché il server risponde,
 * poi il biglietto vola (solo transform, 300 ms, senza rimbalzo).
 */
export function StudentSwapsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const barOverlap = useTabBarOverlap();
  const { user } = useSession();
  const initials = initialsOf(user?.name) || '·';
  const insets = useSafeAreaInsets();
  const { studentId, offers, myOffers, loading, refetch } = useStudentSwaps({ enabled: true, poll: true });
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const params = useMemo(() => {
    if (!studentId) return null;
    const from = new Date();
    from.setHours(0, 0, 0, 0);
    const to = new Date();
    to.setDate(to.getDate() + 120);
    to.setHours(23, 59, 59, 999);
    return { studentId, from: from.toISOString(), to: to.toISOString(), limit: 200 };
  }, [studentId]);
  const lessonsQuery = useAppointments(params);
  const lessonsLoading = !!params && !lessonsQuery.data && !lessonsQuery.isError;

  // ── Il volo del biglietto ceduto ─────────────────────────────────────────
  const rootRef = useRef<View>(null);
  const matesRef = useRef<View>(null);
  const matesList = useRef<FlatList<MateItem>>(null);
  const nodes = useRef(new Map<string, View>()).current;
  const register = useCallback(
    (id: string, node: View | null) => {
      if (node) nodes.set(id, node);
      else nodes.delete(id);
    },
    [nodes],
  );
  const [fly, setFly] = useState<{ id: string; data: TicketData; from: Rect; to: Rect } | null>(null);
  const flying = useRef(false);
  const progress = useSharedValue(0);
  const endFly = useCallback(() => {
    flying.current = false;
    setFly(null);
  }, []);
  const flyStyle = useAnimatedStyle(() => {
    if (!fly) return { opacity: 0 };
    return {
      opacity: 1,
      transform: [
        { translateX: fly.from.x + (fly.to.x - fly.from.x) * progress.value },
        { translateY: fly.from.y + (fly.to.y - fly.from.y) * progress.value },
      ],
    };
  }, [fly]);

  const accept = useCallback(
    async (offerId: string): Promise<SwapTakeResult> => {
      if (!studentId) return { status: 'error', message: "Sessione scaduta: riapri l'app e riprova." };
      setToast(null);
      try {
        const res = await regloApi.respondSwapOffer(offerId, { studentId, response: 'accept' });
        void refetch();
        if (res.accepted) {
          void queryClient.invalidateQueries({ queryKey: ['appointments'] }).then(() => notificationEvents.emitDataChanged());
          return { status: 'taken' };
        }
        return { status: 'error', message: "Qualcuno l'ha presa prima di te." };
      } catch (err) {
        // REG-784: crediti non bastano → il foglio dei crediti.
        const credits = lessonCreditsSheetParams(err);
        if (credits) {
          return { status: 'leave', after: () => router.push({ pathname: '/(tabs)/swaps/credits-needed', params: credits }) };
        }
        return { status: 'error', message: err instanceof Error && err.message ? err.message : 'Non è andata: riprova.' };
      }
    },
    [studentId, queryClient, refetch, router],
  );

  const revoke = useCallback(
    async (offerId: string) => {
      if (!studentId) return;
      try {
        await regloApi.cancelSwapOffer(offerId, studentId);
        notificationEvents.emitDataChanged();
        await refetch();
      } catch (err) {
        setToast({ text: err instanceof Error ? err.message : 'Non è andata: riprova.', tone: 'danger' });
      }
    },
    [studentId, refetch],
  );

  // L'avviso di un foglio (riepilogo, crediti) compare qui, a foglio chiuso.
  useEffect(
    () =>
      swapNoticeStore.subscribe(() => {
        const n = swapNoticeStore.take();
        if (n) setToast(n);
      }),
    [],
  );

  // ── Le due mensole ───────────────────────────────────────────────────────
  const mates = useMemo<MateItem[]>(() => {
    const start = (o: AutoscuolaSwapOfferWithDetails) => ({ startsAt: o.appointment.startsAt });
    return [
      ...[...myOffers].sort((a, b) => byStart(start(a), start(b))).map((offer) => ({ key: offer.id, offer, mine: true })),
      ...[...offers].sort((a, b) => byStart(start(a), start(b))).map((offer) => ({ key: offer.id, offer, mine: false })),
    ];
  }, [offers, myOffers]);

  const mine = useMemo<MineItem[]>(() => {
    const ceded = new Set(myOffers.map((o) => o.appointmentId));
    return (lessonsQuery.data ?? [])
      .filter((l) => isUpcomingLesson(l) && !ceded.has(l.id))
      .sort(byStart)
      .map((lesson) => ({ key: lesson.id, lesson, blocked: swapBlockReason(lesson, false) }));
  }, [lessonsQuery.data, myOffers]);

  // Parte quando il server ha messo la guida fra le cedute: il posto in alto c'è già, vuoto.
  const flyOffer = fly ? myOffers.find((o) => o.appointmentId === fly.id) : undefined;
  const flyLanded = !!flyOffer;
  const flyData = useMemo(
    () => (fly ? { ...fly.data, last: flyOffer ? keptUntil(flyOffer.expiresAt) : null } : null),
    [fly, flyOffer],
  );
  useEffect(() => {
    if (!fly || !flyLanded || flying.current) return;
    flying.current = true;
    matesList.current?.scrollToOffset({ offset: 0, animated: true });
    progress.value = withTiming(1, FLY, (done) => {
      if (done) runOnJS(endFly)();
    });
  }, [fly, flyLanded, progress, endFly]);

  const cede = useCallback(
    async (lessonId: string) => {
      const item = mine.find((i) => i.key === lessonId);
      if (!item || item.blocked || busyId || fly) return;
      setToast(null);
      setBusyId(lessonId);
      try {
        await regloApi.createSwapOffer(lessonId);
      } catch (err) {
        setBusyId(null);
        setToast({ text: err instanceof Error && err.message ? err.message : 'Non è andata: riprova.', tone: 'danger' });
        return;
      }
      const [root, from, shelf] = await Promise.all([windowRect(rootRef.current), windowRect(nodes.get(lessonId) ?? null), windowRect(matesRef.current)]);
      if (root && from && shelf) {
        progress.value = 0;
        setFly({
          id: lessonId,
          data: { startsAt: item.lesson.startsAt, endsAt: item.lesson.endsAt, last: null },
          from: { x: from.x - root.x, y: from.y - root.y },
          to: { x: shelf.x - root.x + PAD_X, y: shelf.y - root.y + PAD_TOP },
        });
      }
      try {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['swap-my-offers'] }),
          queryClient.invalidateQueries({ queryKey: ['swap-offers'] }),
        ]);
        notificationEvents.emitDataChanged();
      } finally {
        setBusyId(null);
        // Se la lista non è arrivata il biglietto non resta appeso a mezz'aria.
        setTimeout(() => {
          if (!flying.current) endFly();
        }, 600);
      }
    },
    [mine, busyId, fly, nodes, progress, queryClient, endFly],
  );

  const openMate = useCallback(
    (offerId: string) => {
      const it = mates.find((m) => m.key === offerId);
      if (!it) return;
      swapDetailStore.set(it.mine ? { offer: it.offer, mine: true, onRevoke: revoke } : { offer: it.offer, onAccept: accept });
      router.push('/(tabs)/swaps/swap-detail');
    },
    [mates, accept, revoke, router],
  );

  const renderMate = useCallback(
    ({ item }: { item: MateItem }) => {
      const a = item.offer.appointment;
      const when = `${weekdayWord(a.startsAt)} ${new Date(a.startsAt).getDate()}, ${timeRangeWords(a)}`;
      return (
        <Ticket
          id={item.key}
          kind={item.mine ? 'ceded' : 'take'}
          data={{ startsAt: a.startsAt, endsAt: a.endsAt, last: item.mine ? keptUntil(item.offer.expiresAt) : firstName(a.instructorName) }}
          hidden={item.mine && fly?.id === item.offer.appointmentId}
          initials={initials}
          label={item.mine ? `La tua guida ceduta, ${when}` : `Prendi la guida di un compagno, ${when}`}
          onPress={openMate}
        />
      );
    },
    [fly, initials, openMate],
  );

  const renderMine = useCallback(
    ({ item }: { item: MineItem }) => {
      const l = item.lesson;
      const when = `${weekdayWord(l.startsAt)} ${new Date(l.startsAt).getDate()}, ${timeRangeWords(l)}`;
      return (
        <Ticket
          id={item.key}
          kind={item.blocked ? 'off' : 'give'}
          data={{ startsAt: l.startsAt, endsAt: l.endsAt, last: item.blocked ? shortReason(item.blocked) : firstName(l.instructor?.name) }}
          busy={busyId === item.key}
          disabled={!!busyId || !!fly}
          initials={initials}
          label={item.blocked ? `${when}. ${item.blocked}` : `Cedi la tua guida, ${when}`}
          onPress={cede}
          register={register}
        />
      );
    },
    [busyId, fly, initials, cede, register],
  );

  return (
    <View ref={rootRef} collapsable={false} style={s.root}>
      <StatusBar style="dark" />
      <ToastNotice message={toast?.text ?? null} tone={toast?.tone} onHide={() => setToast(null)} />
      {/* Il titolo sta fuori dallo scroll, subito sotto la barra di stato: così il margine
          automatico che iOS dà agli scroll sotto la barra nativa non si somma. */}
      <Text style={[s.title, { marginTop: insets.top + 10 }]} accessibilityRole="header">
        Passaguida
      </Text>
      <Animated.ScrollView
        style={s.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: barOverlap + 24 }}
        testID="swaps-screen"
      >
        {/* I compagni: cerchi grigi senza nome, come nelle guide di gruppo. */}
        <View style={[s.head, s.headMates]} accessibilityLabel="Guide cedute dai compagni">
          <View style={[s.dot, s.mateB]} />
          <View style={[s.dot, s.mateC]} />
          <View style={[s.dot, s.mateA]} />
        </View>
        <View ref={matesRef} collapsable={false} style={s.shelf}>
          {loading ? (
            <ShelfSkeleton />
          ) : (
            <Animated.FlatList
              ref={matesList as never}
              entering={IN}
              horizontal
              data={mates}
              renderItem={renderMate}
              keyExtractor={mateKey}
              getItemLayout={layoutOf}
              ItemSeparatorComponent={Sep}
              itemLayoutAnimation={HOME_MOVE}
              ListEmptyComponent={<EmptySlot art={ART.campanella} text="Nessuna, per ora" />}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.rowPad}
              style={s.list}
              testID="swaps-mates"
            />
          )}
        </View>

        {/* Tu: il cerchio nero con le iniziali. */}
        <View style={[s.head, s.headMe]} accessibilityLabel="Le tue guide">
          <View style={[s.dot, s.me]}>
            <Text style={s.meTx} allowFontScaling={false}>
              {initials}
            </Text>
          </View>
        </View>
        <View style={s.shelf}>
          {lessonsLoading ? (
            <ShelfSkeleton />
          ) : (
            <Animated.FlatList
              entering={IN}
              horizontal
              data={mine}
              renderItem={renderMine}
              keyExtractor={mineKey}
              getItemLayout={layoutOf}
              ItemSeparatorComponent={Sep}
              itemLayoutAnimation={HOME_MOVE}
              ListEmptyComponent={<EmptySlot art={ART.volante} text="Nessuna in programma" />}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.rowPad}
              style={s.list}
              testID="swaps-mine"
            />
          )}
        </View>
      </Animated.ScrollView>

      {/* Il biglietto ceduto, in volo dalla tua mensola a quella dei compagni. */}
      {flyData ? (
        <Animated.View style={[s.fly, flyStyle]} pointerEvents="none">
          <TicketFace data={flyData} kind="ceded" initials={initials} />
        </Animated.View>
      ) : null}
    </View>
  );
}

const RING = { offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: 2.5, color: '#FFFFFF' } as const;
/** Il volume dei cerchi (tu e i compagni): anello bianco, ombra corta, luce in alto. */
const DOT_SHADOW = [
  RING,
  { offsetX: 0, offsetY: 8, blurRadius: 14, spreadDistance: -8, color: 'rgba(17,17,17,0.4)' },
  { offsetX: 0, offsetY: -3, blurRadius: 5, spreadDistance: 0, color: 'rgba(0,0,0,0.18)', inset: true },
  { offsetX: 0, offsetY: 2, blurRadius: 2, spreadDistance: 0, color: 'rgba(255,255,255,0.35)', inset: true },
];

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: CLAY.bg },
  scroll: { flex: 1 },
  title: { fontSize: 34, lineHeight: 41, fontWeight: '600', color: CLAY.ink, letterSpacing: -1.1, paddingHorizontal: PAD_X },
  head: { height: 56, marginHorizontal: PAD_X },
  headMates: { marginTop: 14 },
  headMe: { marginTop: 6 },
  dot: { position: 'absolute', borderRadius: 999, alignItems: 'center', justifyContent: 'center', boxShadow: DOT_SHADOW },
  mateB: { left: 24, top: 4, width: 34, height: 34, backgroundColor: '#D2D1CD' },
  mateC: { left: 0, top: 12, width: 40, height: 40, backgroundColor: '#ECEBE8' },
  mateA: { left: 34, top: 20, width: 34, height: 34, backgroundColor: '#E4E3E0' },
  me: { left: 0, top: 4, width: 48, height: 48, backgroundColor: CLAY.ink },
  meTx: { fontSize: 16, fontWeight: '600', color: '#FFFFFF', letterSpacing: -0.3 },
  shelf: { height: TICKET_H + PAD_TOP + PAD_BOTTOM },
  list: { flexGrow: 0, overflow: 'visible' },
  rowPad: { paddingHorizontal: PAD_X, paddingTop: PAD_TOP, paddingBottom: PAD_BOTTOM },
  sep: { width: GAP },
  skeleton: { flexDirection: 'row', gap: GAP, paddingHorizontal: PAD_X, paddingTop: PAD_TOP },
  cell: { width: TICKET_W, height: TICKET_H },
  hidden: { opacity: 0 },
  fly: { position: 'absolute', left: 0, top: 0, width: TICKET_W, height: TICKET_H, zIndex: 20 },

  ticket: {
    width: TICKET_W,
    height: TICKET_H,
    borderRadius: 22,
    backgroundColor: CLAY.surface,
    boxShadow: [
      { offsetX: 0, offsetY: 0, blurRadius: 1, spreadDistance: 0.5, color: 'rgba(17,17,17,0.2)' },
      { offsetX: 0, offsetY: 12, blurRadius: 14, spreadDistance: 0, color: 'rgba(17,17,17,0.13)' },
    ],
  },
  ticketCeded: {
    boxShadow: [
      { offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: 1.2, color: CLAY.ink },
      { offsetX: 0, offsetY: 14, blurRadius: 14, spreadDistance: 0, color: 'rgba(17,17,17,0.2)' },
    ],
  },
  fill: { flex: 1 },
  off: { flex: 1, opacity: 0.42 },
  stub: { height: CUT, flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingHorizontal: 16, paddingTop: 22 },
  day: { fontSize: 30, lineHeight: 36, fontWeight: '600', color: CLAY.ink, letterSpacing: -1.2 },
  month: { fontSize: 13.5, color: CLAY.ink3 },
  body: { paddingHorizontal: 16, paddingTop: 12 },
  t1: { fontSize: 15.5, lineHeight: 18.5, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.3 },
  t2: { fontSize: 14, lineHeight: 17, color: CLAY.ink3, marginTop: 2 },
  tear: { position: 'absolute', left: 14, right: 14, top: CUT, height: 1.5, flexDirection: 'row', gap: 3, overflow: 'hidden' },
  dash: { width: 3, height: 1.5, backgroundColor: 'rgba(17,17,17,0.16)' },
  // Le tacche: incavi pieni, grigio chiaro, mezzi dentro il biglietto.
  notchClip: { position: 'absolute', top: CUT - 8, width: 8, height: 16, overflow: 'hidden' },
  notchLeft: { left: 0 },
  notchRight: { right: 0 },
  notch: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#E7E7E7', borderWidth: 0.75, borderColor: 'rgba(17,17,17,0.14)' },
  // Sul biglietto ceduto il bordo nero segue anche le tacche.
  notchCeded: { borderWidth: 1.2, borderColor: CLAY.ink },
  notchInLeft: { marginLeft: -8 },
  notchInRight: { marginLeft: 0 },
  mark: { position: 'absolute', right: 12, bottom: 12, alignItems: 'center', justifyContent: 'center' },
  markBtn: { width: 40, height: 40, borderRadius: 20 },
  markInk: {
    backgroundColor: CLAY.ink,
    boxShadow: [
      { offsetX: 0, offsetY: 1.5, blurRadius: 1, spreadDistance: 0, color: 'rgba(255,255,255,0.22)', inset: true },
      { offsetX: 0, offsetY: -3, blurRadius: 5, spreadDistance: 0, color: 'rgba(0,0,0,0.55)', inset: true },
      { offsetX: 0, offsetY: 10, blurRadius: 18, spreadDistance: -8, color: 'rgba(17,17,17,0.45)' },
    ],
  },
  markWhite: {
    backgroundColor: CLAY.surface,
    boxShadow: [
      { offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: 1, color: 'rgba(17,17,17,0.05)' },
      { offsetX: 0, offsetY: 6, blurRadius: 14, spreadDistance: -6, color: 'rgba(17,17,17,0.18)' },
      { offsetX: 0, offsetY: -2, blurRadius: 3, spreadDistance: 0, color: 'rgba(17,17,17,0.04)', inset: true },
    ],
  },
  markMe: { width: 34, height: 34, borderRadius: 17, backgroundColor: CLAY.ink, boxShadow: DOT_SHADOW },
  markTx: { fontSize: 12, fontWeight: '600', color: '#FFFFFF', letterSpacing: -0.2 },

  slot: {
    width: TICKET_W,
    height: TICKET_H,
    borderRadius: 22,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(17,17,17,0.16)',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    paddingHorizontal: 8,
    paddingBottom: 16,
  },
  slotTear: { left: 12, right: 12, top: CUT - 2 },
  slotTx: { fontSize: 14.5, lineHeight: 18, fontWeight: '500', color: CLAY.ink3, textAlign: 'center' },
});
