import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ImageSourcePropType,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ReduceMotion,
  SharedValue,
  interpolateColor,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar, ClayButton, ClayPressable, Icon3D } from "../components/clay";
import {
  FLIGHT,
  NEAR_ME,
  NEAR_MATES,
  PassStage,
  type StageMate,
} from "../components/passaguida/PassStage";
import {
  DayStub,
  TICKET_ROW_H,
  TicketShell,
} from "../components/passaguida/PassTicket";
import { initialsOf } from "../components/studentLesson/GroupDots";
import { firstName } from "../components/studentLesson/LessonSheetParts";
import { useTabBarOverlap } from "../components/tabBarSpace";
import { SkeletonBlock } from "../components/Skeleton";
import { ToastNotice, ToastTone } from "../components/ToastNotice";
import { useSession } from "../context/SessionContext";
import { useAppointments } from "../hooks/queries/useAppointments";
import { useStudentSwaps } from "../hooks/useStudentSwaps";
import { regloApi } from "../services/regloApi";
import { notificationEvents } from "../services/notificationEvents";
import { car34Art } from "../road/markerArt";
import {
  swapDetailStore,
  type SwapTakeResult,
} from "../stores/swapDetailStore";
import { swapNoticeStore } from "../stores/swapNoticeStore";
import { CLAY } from "../theme/clay";
import { lessonCreditsSheetParams } from "../utils/lessonCreditsError";
import {
  isUpcomingLesson,
  swapBlockReason,
  timeRangeWords,
  weekdayWord,
} from "../utils/studentLessons";
import { HOME_MOVE } from "./allievoHome/homeMotion";
import type {
  AutoscuolaAppointmentWithRelations,
  AutoscuolaSwapOfferWithDetails,
} from "../types/regloApi";

const ART = {
  campanella: require("../../assets/web/menu/bell-gold.png"),
  volante: require("../../assets/vita/volante.png"),
  orologio: require("../../assets/vita/orologio.png"),
};
const N = ReduceMotion.Never;
const IN = FadeIn.duration(220).reduceMotion(N);
const OUT = FadeOut.duration(150).reduceMotion(N);
const VIEW_MOVE = { duration: 220, reduceMotion: N };
/** Le liste si scambiano dopo l'arrivo del biglietto. */
const LIST_FADE = { duration: 180, reduceMotion: N };
const TICK = {
  duration: 200,
  easing: Easing.out(Easing.cubic),
  reduceMotion: N,
};
const ART_IN = { duration: 180, reduceMotion: N };

/** Le icone 3D entrano in dissolvenza quando l'immagine è pronta, mai di botto. */
const FadeArt = memo(function FadeArt({
  source,
  size,
  width,
  style,
}: {
  source: ImageSourcePropType;
  size: number;
  width?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const o = useSharedValue(0);
  const st = useAnimatedStyle(() => ({ opacity: o.value }));
  const show = useCallback(() => {
    o.value = withTiming(1, ART_IN);
  }, [o]);
  return (
    <Animated.View style={[style, st]}>
      <Icon3D source={source} size={size} width={width} onLoad={show} />
    </Animated.View>
  );
});

/** Il cerchio della scelta: la spunta nera entra sopra l'incavo (dissolvenza e scala 0,86 → 1, senza rimbalzo). */
const ChoiceMark = memo(function ChoiceMark({ on }: { on: boolean }) {
  const k = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    k.value = withTiming(on ? 1 : 0, TICK);
  }, [on, k]);
  const st = useAnimatedStyle(() => ({
    opacity: k.value,
    transform: [{ scale: 0.86 + 0.14 * k.value }],
  }));
  return (
    <View style={s.ring}>
      <Animated.View style={[s.tick, st]}>
        <Ionicons name="checkmark" size={16} color="#FFFFFF" />
      </Animated.View>
    </View>
  );
});
const PAD_X = 20;
/** Quanto sale la sfumatura bianca sopra la CTA di «Cedi». */
const DOCK_FADE = 64;

type PassView = "prendi" | "cedi";
type MineItem = {
  key: string;
  lesson: AutoscuolaAppointmentWithRelations;
  blocked: string | null;
};

const hm = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const byStart = (a: { startsAt: string }, b: { startsAt: string }) =>
  new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
const byOfferStart = (
  a: AutoscuolaSwapOfferWithDetails,
  b: AutoscuolaSwapOfferWithDetails,
) => byStart(a.appointment, b.appointment);
/** «Guida di gruppo: non si può lasciare» → «Guida di gruppo». */
const shortReason = (reason: string) => reason.split(":")[0];
const dot = (...parts: (string | null | undefined)[]) =>
  parts.filter(Boolean).join(" · ");

// ── I due titoli grandi: sono loro il selettore ────────────────────────────

const ViewTitle = memo(function ViewTitle({
  label,
  count,
  on,
  k,
  onPress,
}: {
  label: string;
  /** Il numero in apice (solo «Prendi»: quante guide ci sono). */
  count?: number;
  on: boolean;
  /** 1 quando questo titolo è quello attivo. */
  k: SharedValue<number>;
  onPress: () => void;
}) {
  const st = useAnimatedStyle(() => ({
    color: interpolateColor(k.value, [0, 1], ["#C4C2BD", "#111111"]),
  }));
  const sup = useAnimatedStyle(() => ({
    color: interpolateColor(k.value, [0, 1], ["#C4C2BD", "#6A6A6A"]),
  }));
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={s.titleHit}
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      accessibilityLabel={count ? `${label}, ${count}` : label}
      testID={`pass-title-${label.toLowerCase()}`}
    >
      <Animated.Text style={[s.titleTx, st]} allowFontScaling={false}>
        {label}
      </Animated.Text>
      {count ? (
        <Animated.Text
          key={count}
          entering={IN}
          exiting={OUT}
          style={[s.titleSup, sup]}
          allowFontScaling={false}
        >
          {count}
        </Animated.Text>
      ) : null}
    </Pressable>
  );
});

// ── Vista «Prendi» ─────────────────────────────────────────────────────────

const FeaturedOffer = memo(function FeaturedOffer({
  offer,
  onOpen,
}: {
  offer: AutoscuolaSwapOfferWithDetails;
  onOpen: (id: string) => void;
}) {
  const a = offer.appointment;
  const open = () => onOpen(offer.id);
  return (
    <ClayPressable
      kind="card"
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={`Guida di un compagno, ${weekdayWord(a.startsAt)} ${new Date(a.startsAt).getDate()}, ${timeRangeWords(a)}`}
    >
      <TicketShell size="big" stub={<DayStub iso={a.startsAt} size="big" />}>
        <View style={s.bigBody}>
          {/* Il server non manda il colore del veicolo delle guide cedute: l'auto è quella rossa dell'anteprima. */}
          <FadeArt
            source={car34Art("rosso")}
            size={50}
            width={62}
            style={s.bigArt}
          />
          <Text style={s.big} numberOfLines={1}>
            {weekdayWord(a.startsAt)}
          </Text>
          <Text style={s.line} numberOfLines={1}>
            {timeRangeWords(a)}
          </Text>
          {a.locationName ? (
            <Text style={[s.line, s.lineSoft]} numberOfLines={1}>
              {a.locationName}
            </Text>
          ) : null}
          {a.instructorName ? (
            <View style={s.who}>
              <Avatar userId={null} name={a.instructorName} size={26} />
              <Text style={s.whoTx} numberOfLines={1}>
                {dot(firstName(a.instructorName), a.vehicleName)}
              </Text>
            </View>
          ) : null}
          <ClayButton
            title="Prendila"
            compact
            onPress={open}
            style={s.bigCta}
            testID="pass-take-featured"
          />
        </View>
      </TicketShell>
    </ClayPressable>
  );
});

const OfferRow = memo(function OfferRow({
  offer,
  onOpen,
}: {
  offer: AutoscuolaSwapOfferWithDetails;
  onOpen: (id: string) => void;
}) {
  const a = offer.appointment;
  return (
    <Animated.View entering={IN} exiting={OUT}>
      <ClayPressable
        kind="card"
        onPress={() => onOpen(offer.id)}
        accessibilityRole="button"
        testID={`pass-take-${offer.id}`}
      >
        <TicketShell
          size="row"
          style={s.rowTicket}
          stub={<DayStub iso={a.startsAt} size="row" />}
        >
          <View style={s.rowBody}>
            <View style={s.rowText}>
              <Text style={s.t1} numberOfLines={1}>
                {weekdayWord(a.startsAt)} · {timeRangeWords(a)}
              </Text>
              <Text style={s.t2} numberOfLines={1}>
                {dot(a.locationName, firstName(a.instructorName)) || "Guida"}
              </Text>
            </View>
            <Text style={s.take}>Prendi</Text>
          </View>
        </TicketShell>
      </ClayPressable>
    </Animated.View>
  );
});

// ── Vista «Cedi» ───────────────────────────────────────────────────────────

const MineRow = memo(function MineRow({
  item,
  selected,
  disabled,
  onSelect,
}: {
  item: MineItem;
  selected: boolean;
  disabled: boolean;
  onSelect: (id: string) => void;
}) {
  const l = item.lesson;
  return (
    <Animated.View entering={IN} exiting={OUT}>
      <ClayPressable
        kind="card"
        onPress={() => onSelect(item.key)}
        disabled={!!item.blocked || disabled}
        accessibilityRole="radio"
        accessibilityState={{ selected, disabled: !!item.blocked }}
        testID={`pass-give-${item.blocked ? "off" : "on"}-${item.key}`}
      >
        <TicketShell
          size="row"
          style={s.rowTicket}
          selected={item.blocked ? undefined : selected}
          dimmed={!!item.blocked}
          stub={<DayStub iso={l.startsAt} size="row" />}
        >
          <View style={s.rowBody}>
            <View style={s.rowText}>
              <Text style={s.t1} numberOfLines={1}>
                {weekdayWord(l.startsAt)} · {timeRangeWords(l)}
              </Text>
              <Text style={s.t2} numberOfLines={1}>
                {item.blocked
                  ? shortReason(item.blocked)
                  : dot(firstName(l.instructor?.name), l.vehicle?.name) ||
                    "Guida"}
              </Text>
            </View>
            {item.blocked ? null : (
              <>
                {l.vehicle ? (
                  <FadeArt
                    source={car34Art(l.vehicle.color)}
                    size={28}
                    width={34}
                  />
                ) : null}
                <ChoiceMark on={selected} />
              </>
            )}
          </View>
        </TicketShell>
      </ClayPressable>
    </Animated.View>
  );
});

/** La guida ceduta: resta in cima, un po' staccata, finché un compagno la prende o la riprendi. */
const PendingTicket = memo(function PendingTicket({
  offer,
  busy,
  onRevoke,
}: {
  offer: AutoscuolaSwapOfferWithDetails;
  busy: boolean;
  onRevoke: (id: string) => void;
}) {
  const a = offer.appointment;
  return (
    <Animated.View
      entering={IN}
      exiting={OUT}
      style={s.pending}
      testID={`pass-pending-${offer.id}`}
    >
      <TicketShell size="big" stub={<DayStub iso={a.startsAt} size="big" />}>
        <View style={s.bigBody}>
          <FadeArt source={ART.orologio} size={66} style={s.pendingArt} />
          <Text style={s.big} numberOfLines={1}>
            {weekdayWord(a.startsAt)} · {hm(a.startsAt)}
          </Text>
          <Text style={s.line} numberOfLines={1}>
            In attesa di un compagno
          </Text>
          <Text style={[s.line, s.lineSoft]} numberOfLines={1}>
            Resta tua fino alle {hm(offer.expiresAt)}
          </Text>
          <ClayButton
            title="Riprendila"
            variant="secondary"
            compact
            loading={busy}
            onPress={() => onRevoke(offer.id)}
            style={s.pendingCta}
            testID="pass-revoke"
          />
        </View>
      </TicketShell>
    </Animated.View>
  );
});

/** Il posto vuoto: la sagoma tratteggiata del biglietto. */
const EmptySlot = memo(function EmptySlot({
  art,
  text,
}: {
  art: number;
  text: string;
}) {
  return (
    <Animated.View entering={IN} exiting={OUT} style={s.slot}>
      <View style={s.slotTear} pointerEvents="none">
        {Array.from({ length: 30 }, (_, i) => (
          <View key={i} style={s.slotDash} />
        ))}
      </View>
      <View style={s.slotBody}>
        <FadeArt source={art} size={64} />
        <Text style={s.slotTx}>{text}</Text>
      </View>
    </Animated.View>
  );
});

const ListSkeleton = () => (
  <Animated.View exiting={OUT} style={s.skeleton}>
    <SkeletonBlock height={178} radius={24} />
    <SkeletonBlock height={TICKET_ROW_H} radius={20} />
    <SkeletonBlock height={TICKET_ROW_H} radius={20} />
  </Animated.View>
);

const Sep = () => <View style={s.sep} />;
const offerKey = (o: AutoscuolaSwapOfferWithDetails) => o.id;
const mineKey = (i: MineItem) => i.key;

/**
 * Tab «Passaguida» dell'allievo (ex «Scambi»). Proposta A, scelta da Tiziano
 * il 30/11/2026 dopo il feedback di Riccardo («dal nome non si capisce»): le
 * anteprime `proposta-A1…A6` sono la fonte di verità, 1:1.
 *
 * Niente righe di spiegazione: la funzione sta nella forma.
 * - In testa `PassStage`: tu, i compagni e un biglietto che passa dagli uni
 *   agli altri.
 * - «Prendi | Cedi»: i due titoli grandi sono il selettore (accanto a «Prendi»
 *   quante guide ci sono).
 * - Prendi: le guide cedute dai compagni, la più vicina in un biglietto grande
 *   («Prendila»), le altre a biglietti piccoli («Prendi»). Il tocco apre il
 *   riepilogo `swap-detail`: è una prenotazione vera.
 * - Cedi: le tue guide in programma, si sceglie toccando (bordo nero e spunta)
 *   e la CTA dice cosa succede («Cedi sabato 5 alle 9:00»). La guida ceduta
 *   resta in cima, staccata, con «Resta tua fino alle …» e «Riprendila».
 *
 * Nessun aggiornamento ottimistico: i bottoni aspettano il server.
 */
export function StudentSwapsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const barOverlap = useTabBarOverlap();
  const { user } = useSession();
  const initials = initialsOf(user?.name) || "·";
  const { studentId, offers, myOffers, loading, refetch } = useStudentSwaps({
    enabled: true,
    poll: true,
  });
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(
    null,
  );
  const [view, setView] = useState<PassView>("prendi");
  const [selected, setSelected] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);

  // Colore dei titoli e dissolvenza delle due liste (montate tutte e due: nessun rimontaggio al cambio).
  const kCedi = useSharedValue(0);
  const kPrendi = useSharedValue(1);
  // Il biglietto della testata: un solo valore (0 = da te, 1 = dai compagni).
  const stageP = useSharedValue(NEAR_ME);
  const stageDir = useSharedValue(-1);
  const kList = useSharedValue(0);
  const target = useRef<PassView>("prendi");
  // Al tocco partono subito, sul thread UI, il titolo e il viaggio del
  // biglietto; la vista (liste, giorno, CTA) cambia solo all'arrivo, così
  // durante il volo non c'è nessun re-render.
  const show = useCallback(
    (next: PassView) => {
      if (target.current === next) return;
      target.current = next;
      const cedi = next === "cedi";
      kCedi.value = withTiming(cedi ? 1 : 0, VIEW_MOVE);
      kPrendi.value = withTiming(cedi ? 0 : 1, VIEW_MOVE);
      stageDir.value = cedi ? 1 : -1;
      stageP.value = withTiming(cedi ? NEAR_MATES : NEAR_ME, FLIGHT, (done) => {
        if (done) runOnJS(setView)(next);
      });
    },
    [kCedi, kPrendi, stageDir, stageP],
  );
  useEffect(() => {
    kList.value = withTiming(view === "cedi" ? 1 : 0, LIST_FADE);
  }, [view, kList]);
  const prendiStyle = useAnimatedStyle(() => ({ opacity: 1 - kList.value }));
  const cediStyle = useAnimatedStyle(() => ({ opacity: kList.value }));

  const params = useMemo(() => {
    if (!studentId) return null;
    const from = new Date();
    from.setHours(0, 0, 0, 0);
    const to = new Date();
    to.setDate(to.getDate() + 120);
    to.setHours(23, 59, 59, 999);
    return {
      studentId,
      from: from.toISOString(),
      to: to.toISOString(),
      limit: 200,
    };
  }, [studentId]);
  const lessonsQuery = useAppointments(params);
  const lessonsLoading =
    !!params && !lessonsQuery.data && !lessonsQuery.isError;

  // ── Dati delle due viste ─────────────────────────────────────────────────
  const sortedOffers = useMemo(() => [...offers].sort(byOfferStart), [offers]);
  const featured = sortedOffers[0] ?? null;
  const others = useMemo(() => sortedOffers.slice(1), [sortedOffers]);
  const pending = useMemo(() => [...myOffers].sort(byOfferStart), [myOffers]);
  const mine = useMemo<MineItem[]>(() => {
    const ceded = new Set(myOffers.map((o) => o.appointmentId));
    return (lessonsQuery.data ?? [])
      .filter((l) => isUpcomingLesson(l) && !ceded.has(l.id))
      .sort(byStart)
      .map((lesson) => ({
        key: lesson.id,
        lesson,
        blocked: swapBlockReason(lesson, false),
      }));
  }, [lessonsQuery.data, myOffers]);
  const chosen = useMemo(() => {
    const it = mine.find((i) => i.key === selected);
    return it && !it.blocked ? it.lesson : null;
  }, [mine, selected]);
  const firstFree = useMemo(
    () => mine.find((i) => !i.blocked)?.lesson ?? null,
    [mine],
  );

  // ── La testata: chi offre guide e se c'è un biglietto da mostrare ────────
  const mates = useMemo<StageMate[]>(() => {
    const seen = new Set<string>();
    const out: StageMate[] = [];
    for (const o of sortedOffers) {
      if (seen.has(o.requestingStudentId)) continue;
      seen.add(o.requestingStudentId);
      out.push({ id: o.requestingStudentId, name: o.requestingStudentName });
      if (out.length === 3) break;
    }
    return out;
  }, [sortedOffers]);
  const me = useMemo(
    () => ({ id: user?.id ?? null, initials }),
    [user?.id, initials],
  );
  const stageIso =
    view === "prendi"
      ? featured?.appointment.startsAt
      : (chosen?.startsAt ??
        pending[0]?.appointment.startsAt ??
        firstFree?.startsAt);
  const stageDay = stageIso ? new Date(stageIso).getDate() : null;

  // ── Azioni ───────────────────────────────────────────────────────────────
  const accept = useCallback(
    async (offerId: string): Promise<SwapTakeResult> => {
      if (!studentId)
        return {
          status: "error",
          message: "Sessione scaduta: riapri l'app e riprova.",
        };
      setToast(null);
      try {
        const res = await regloApi.respondSwapOffer(offerId, {
          studentId,
          response: "accept",
        });
        void refetch();
        if (res.accepted) {
          void queryClient
            .invalidateQueries({ queryKey: ["appointments"] })
            .then(() => notificationEvents.emitDataChanged());
          return { status: "taken" };
        }
        return { status: "error", message: "Qualcuno l'ha presa prima di te." };
      } catch (err) {
        // REG-784: crediti non bastano → il foglio dei crediti.
        const credits = lessonCreditsSheetParams(err);
        if (credits) {
          return {
            status: "leave",
            after: () =>
              router.push({
                pathname: "/(tabs)/swaps/credits-needed",
                params: credits,
              }),
          };
        }
        return {
          status: "error",
          message:
            err instanceof Error && err.message
              ? err.message
              : "Non è andata: riprova.",
        };
      }
    },
    [studentId, queryClient, refetch, router],
  );

  const openOffer = useCallback(
    (offerId: string) => {
      const offer = sortedOffers.find((o) => o.id === offerId);
      if (!offer) return;
      swapDetailStore.set({ offer, onAccept: accept });
      router.push("/(tabs)/swaps/swap-detail");
    },
    [sortedOffers, accept, router],
  );

  // ── Ingressi (piano 008): notifica, casella Notifiche, link vecchi ──────────
  // `view` sceglie la capsula; `offer` apre il foglio «Prendi la guida» di
  // quella guida appena c'è (le offerte si ricaricano prima: la cache può
  // essere vecchia). Se nel frattempo l'ha presa qualcun altro, lo si dice.
  const entry = useLocalSearchParams<{ view?: string; offer?: string; at?: string }>();
  const pendingOffer = useRef<string | null>(null);
  const offersRef = useRef(sortedOffers);
  offersRef.current = sortedOffers;
  useEffect(() => {
    if (!entry.at) return;
    if (entry.view === "prendi" || entry.view === "cedi") show(entry.view);
    const id = entry.offer || null;
    pendingOffer.current = id;
    if (!id) return;
    void refetch().finally(() => {
      if (pendingOffer.current !== id) return;
      if (offersRef.current.some((o) => o.id === id)) return;
      pendingOffer.current = null;
      setToast({ text: "Questa guida l'ha già presa un compagno.", tone: "info" });
    });
  }, [entry.at]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const id = pendingOffer.current;
    if (!id || !sortedOffers.some((o) => o.id === id)) return;
    pendingOffer.current = null;
    openOffer(id);
  }, [sortedOffers, openOffer]);

  const select = useCallback(
    (id: string) => setSelected((cur) => (cur === id ? null : id)),
    [],
  );

  const cede = useCallback(async () => {
    if (!chosen || sending) return;
    setToast(null);
    setSending(true);
    try {
      await regloApi.createSwapOffer(chosen.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["swap-my-offers"] }),
        queryClient.invalidateQueries({ queryKey: ["swap-offers"] }),
      ]);
      notificationEvents.emitDataChanged();
      setSelected(null);
    } catch (err) {
      setToast({
        text:
          err instanceof Error && err.message
            ? err.message
            : "Non è andata: riprova.",
        tone: "danger",
      });
    } finally {
      setSending(false);
    }
  }, [chosen, sending, queryClient]);

  const revoke = useCallback(
    async (offerId: string) => {
      if (!studentId || revoking) return;
      setToast(null);
      setRevoking(offerId);
      try {
        await regloApi.cancelSwapOffer(offerId, studentId);
        notificationEvents.emitDataChanged();
        await refetch();
      } catch (err) {
        setToast({
          text:
            err instanceof Error && err.message
              ? err.message
              : "Non è andata: riprova.",
          tone: "danger",
        });
      } finally {
        setRevoking(null);
      }
    },
    [studentId, revoking, refetch],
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

  // ── Liste ────────────────────────────────────────────────────────────────
  const renderOffer = useCallback(
    ({ item }: { item: AutoscuolaSwapOfferWithDetails }) => (
      <OfferRow offer={item} onOpen={openOffer} />
    ),
    [openOffer],
  );
  const renderMine = useCallback(
    ({ item }: { item: MineItem }) => (
      <MineRow
        item={item}
        selected={selected === item.key}
        disabled={sending}
        onSelect={select}
      />
    ),
    [selected, sending, select],
  );

  const prendiHeader = useMemo(
    () =>
      loading ? (
        <ListSkeleton />
      ) : featured ? (
        <Animated.View
          key={featured.id}
          entering={IN}
          exiting={OUT}
          style={others.length ? s.headGap : undefined}
        >
          <FeaturedOffer offer={featured} onOpen={openOffer} />
        </Animated.View>
      ) : (
        <EmptySlot art={ART.campanella} text="Nessuna, per ora" />
      ),
    [loading, featured, others.length, openOffer],
  );

  const cediHeader = useMemo(
    () =>
      loading || lessonsLoading ? (
        <ListSkeleton />
      ) : pending.length ? (
        <View style={s.pendingWrap}>
          {pending.map((o) => (
            <PendingTicket
              key={o.id}
              offer={o}
              busy={revoking === o.id}
              onRevoke={revoke}
            />
          ))}
        </View>
      ) : mine.length ? null : (
        <EmptySlot art={ART.volante} text="Nessuna in programma" />
      ),
    [loading, lessonsLoading, pending, mine.length, revoking, revoke],
  );

  const dock = barOverlap + 18;
  const listPad = useMemo(
    () => ({
      paddingHorizontal: PAD_X,
      paddingTop: 2,
      paddingBottom: dock + (chosen ? 86 : 10),
    }),
    [dock, chosen],
  );

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <ToastNotice
        message={toast?.text ?? null}
        tone={toast?.tone}
        onHide={() => setToast(null)}
      />

      {/* Testata e titoli stanno fuori dallo scroll: sotto la barra nativa iOS dà agli scroll un margine suo. */}
      <View style={[s.top, { paddingTop: insets.top + 2 }]}>
        <PassStage
          p={stageP}
          dir={stageDir}
          day={stageDay}
          me={me}
          mates={mates}
        />
        <View style={s.titles} accessibilityRole="tablist">
          <ViewTitle
            label="Prendi"
            count={sortedOffers.length || undefined}
            on={view === "prendi"}
            k={kPrendi}
            onPress={() => show("prendi")}
          />
          <ViewTitle
            label="Cedi"
            on={view === "cedi"}
            k={kCedi}
            onPress={() => show("cedi")}
          />
        </View>
      </View>

      <View style={s.lists}>
        <Animated.View
          style={[StyleSheet.absoluteFill, prendiStyle]}
          pointerEvents={view === "prendi" ? "auto" : "none"}
        >
          <Animated.FlatList
            data={loading ? [] : others}
            renderItem={renderOffer}
            keyExtractor={offerKey}
            ListHeaderComponent={prendiHeader}
            ItemSeparatorComponent={Sep}
            itemLayoutAnimation={HOME_MOVE}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={listPad}
            testID="pass-list-prendi"
          />
        </Animated.View>
        <Animated.View
          style={[StyleSheet.absoluteFill, cediStyle]}
          pointerEvents={view === "cedi" ? "auto" : "none"}
        >
          <Animated.FlatList
            data={loading || lessonsLoading ? [] : mine}
            renderItem={renderMine}
            keyExtractor={mineKey}
            extraData={selected}
            ListHeaderComponent={cediHeader}
            ItemSeparatorComponent={Sep}
            itemLayoutAnimation={HOME_MOVE}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={listPad}
            testID="pass-list-cedi"
          />
        </Animated.View>
      </View>

      {/* La CTA compare solo con una guida scelta, sopra la tab bar. */}
      {view === "cedi" && chosen ? (
        <Animated.View
          entering={IN}
          exiting={OUT}
          style={[s.dock, { height: dock + 54 + DOCK_FADE }]}
          pointerEvents="box-none"
        >
          {/* Le righe sfumano nel bianco prima di arrivare alla CTA. */}
          <LinearGradient
            colors={["rgba(255,255,255,0)", "#FFFFFF"]}
            locations={[0, (DOCK_FADE - 8) / (dock + 54 + DOCK_FADE)]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <ClayButton
            title={`Cedi ${weekdayWord(chosen.startsAt).toLowerCase()} ${new Date(chosen.startsAt).getDate()} alle ${hm(chosen.startsAt)}`}
            loading={sending}
            onPress={cede}
            style={[s.dockCta, { bottom: dock }]}
            testID="pass-give-confirm"
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: CLAY.bg },
  top: { paddingHorizontal: PAD_X },
  titles: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 18,
    marginTop: 6,
    marginBottom: 16,
  },
  titleHit: { flexDirection: "row", alignItems: "baseline" },
  titleTx: {
    fontSize: 34,
    lineHeight: 41,
    fontWeight: "600",
    letterSpacing: -1.1,
  },
  titleSup: {
    fontSize: 15,
    fontWeight: "600",
    marginLeft: 6,
    marginRight: -6,
    top: -15,
  },
  lists: { flex: 1 },
  sep: { height: 12 },
  headGap: { marginBottom: 16 },
  skeleton: { gap: 12 },

  // Biglietto grande
  bigBody: {
    flex: 1,
    minWidth: 0,
    paddingTop: 18,
    paddingBottom: 18,
    paddingLeft: 20,
    paddingRight: 18,
  },
  bigArt: { position: "absolute", right: 14, top: 14 },
  big: {
    fontSize: 23,
    lineHeight: 28,
    fontWeight: "600",
    color: CLAY.ink,
    letterSpacing: -0.7,
  },
  line: { fontSize: 15.5, lineHeight: 21, color: CLAY.ink2, marginTop: 2 },
  lineSoft: { color: CLAY.ink3 },
  who: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 },
  whoTx: { flex: 1, fontSize: 15, color: CLAY.ink2 },
  bigCta: { marginTop: 16 },

  // Biglietti piccoli
  rowTicket: { minHeight: TICKET_ROW_H },
  rowBody: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingLeft: 16,
    paddingRight: 14,
  },
  rowText: { flex: 1, minWidth: 0 },
  t1: {
    fontSize: 15.5,
    lineHeight: 19,
    fontWeight: "600",
    color: CLAY.ink,
    letterSpacing: -0.3,
  },
  t2: { fontSize: 14, lineHeight: 17, color: CLAY.ink3, marginTop: 2 },
  take: { fontSize: 15.5, fontWeight: "600", color: CLAY.ink },
  ring: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: CLAY.surface,
    boxShadow: [
      {
        offsetX: 0,
        offsetY: 0,
        blurRadius: 0,
        spreadDistance: 1,
        color: "rgba(17,17,17,0.06)",
        inset: true,
      },
      {
        offsetX: 0,
        offsetY: 2,
        blurRadius: 5,
        spreadDistance: 0,
        color: "rgba(17,17,17,0.1)",
        inset: true,
      },
    ],
  },
  tick: {
    position: "absolute",
    left: 0,
    top: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: CLAY.ink,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: [
      {
        offsetX: 0,
        offsetY: 1.5,
        blurRadius: 1,
        spreadDistance: 0,
        color: "rgba(255,255,255,0.22)",
        inset: true,
      },
      {
        offsetX: 0,
        offsetY: -3,
        blurRadius: 5,
        spreadDistance: 0,
        color: "rgba(0,0,0,0.55)",
        inset: true,
      },
      {
        offsetX: 0,
        offsetY: 10,
        blurRadius: 18,
        spreadDistance: -8,
        color: "rgba(17,17,17,0.45)",
      },
    ],
  },

  // Guida ceduta, in attesa
  pendingWrap: { gap: 14, marginBottom: 18 },
  pending: { transform: [{ rotate: "-1.6deg" }, { translateX: 6 }] },
  pendingArt: { position: "absolute", right: 10, top: 8 },
  pendingCta: { marginTop: 16, width: 150, alignSelf: "flex-start" },

  // Vuoto
  slot: {
    height: 178,
    borderRadius: 24,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "rgba(17,17,17,0.16)",
    flexDirection: "row",
  },
  slotTear: {
    position: "absolute",
    left: 84,
    top: 14,
    bottom: 14,
    width: 2,
    gap: 5,
    overflow: "hidden",
  },
  slotDash: { width: 2, height: 6, backgroundColor: "rgba(17,17,17,0.12)" },
  slotBody: {
    flex: 1,
    marginLeft: 84,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  slotTx: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: "500",
    color: CLAY.ink3,
    textAlign: "center",
  },

  // CTA sopra la tab bar
  dock: { position: "absolute", left: 0, right: 0, bottom: 0 },
  dockCta: { position: "absolute", left: PAD_X, right: PAD_X },
});
