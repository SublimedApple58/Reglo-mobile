import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  interpolate,
  ReduceMotion,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bone,
  Button,
  Capsules,
  Card,
  Cascade,
  CascadeItem,
  Checkbox,
  EmptyState,
  Face,
  HeaderFade,
  RowCard,
  SkeletonPulse,
} from '../components/v2';
import { DateTile } from '../components/studentLesson/DateTile';
import { firstName } from '../components/studentLesson/LessonSheetParts';
import { useTabBarOverlap } from '../components/tabBarSpace';
import { showNotice } from '../feedback/notice';
import { useAppointments } from '../hooks/queries/useAppointments';
import { useStudentSwaps } from '../hooks/useStudentSwaps';
import { regloApi } from '../services/regloApi';
import { notificationEvents } from '../services/notificationEvents';
import { swapDetailStore, type SwapTakeResult } from '../stores/swapDetailStore';
import { swapNoticeStore } from '../stores/swapNoticeStore';
import { V2, V2_GUTTER, V2_RADIUS, V2_RADIUS_SMALL, V2_THUMB, V2_TYPE, ab } from '../theme/v2';
import { lessonCreditsSheetParams } from '../utils/lessonCreditsError';
import { isUpcomingLesson, longDay, swapBlockReason, timeRangeWords, weekdayWord } from '../utils/studentLessons';
import { HOME_MOVE, rowExit } from './allievoHome/homeMotion';
import type { AutoscuolaAppointmentWithRelations, AutoscuolaSwapOfferWithDetails } from '../types/regloApi';

const ART = {
  biglietto: require('../../assets/icons3d-ai/biglietto.png'),
  clessidra: require('../../assets/icons3d-ai/clessidra.png'),
};
const N = ReduceMotion.Never;
const IN = FadeIn.duration(200).reduceMotion(N);
const OUT = FadeOut.duration(150).reduceMotion(N);
const CONTENT_OUT = { duration: 70, easing: Easing.out(Easing.cubic), reduceMotion: N } as const;
const CONTENT_IN = { duration: 130, easing: Easing.out(Easing.cubic), reduceMotion: N } as const;
const THUMB = V2_THUMB.row;

type PassView = 'prendi' | 'cedi';
type MineItem = { lesson: AutoscuolaAppointmentWithRelations; blocked: string | null };

const hm = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const byStart = (a: { startsAt: string }, b: { startsAt: string }) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
const byOfferStart = (a: AutoscuolaSwapOfferWithDetails, b: AutoscuolaSwapOfferWithDetails) => byStart(a.appointment, b.appointment);
const withWho = (when: string, name: string | null | undefined) => {
  const who = firstName(name);
  return who ? `${when} · con ${who}` : when;
};

/** La data nella miniatura della riga-card (64, raggio 12), come la tab Guide «In programma». */
const Tile = memo(function Tile({ iso, next = false }: { iso: string; next?: boolean }) {
  return (
    <View style={s.tile}>
      <DateTile iso={iso} next={next} />
    </View>
  );
});

// ── Prendi (tavola 1) ────────────────────────────────────────────────────────

/** La guida lasciata più vicina: l'unica protagonista, con la CTA nera. */
const FeaturedOffer = memo(function FeaturedOffer({ offer, onOpen }: { offer: AutoscuolaSwapOfferWithDetails; onOpen: (id: string) => void }) {
  const a = offer.appointment;
  const open = () => onOpen(offer.id);
  const place = [a.vehicleName, a.locationName].filter(Boolean).join(' · ');
  return (
    <Card onPress={open} style={s.hero} accessibilityLabel={`${longDay(a.startsAt)}, ${timeRangeWords(a)}, lasciata da ${firstName(offer.requestingStudentName)}`} testID="pass-featured">
      <View style={s.heroTop}>
        <Tile iso={a.startsAt} />
        <View style={s.heroText}>
          <Text style={s.heroTitle} numberOfLines={1}>
            {longDay(a.startsAt)}
          </Text>
          <Text style={s.when} numberOfLines={1}>
            {withWho(timeRangeWords(a), a.instructorName)}
          </Text>
          {place ? (
            <Text style={s.when} numberOfLines={1}>
              {place}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={s.who}>
        <Face userId={offer.requestingStudentId} name={offer.requestingStudentName} size={28} />
        <Text style={s.whoTx} numberOfLines={1}>
          Lasciata da {firstName(offer.requestingStudentName) || 'un compagno'}
        </Text>
      </View>
      <Button label="Prendila" onPress={open} style={s.heroCta} testID="pass-take-featured" />
    </Card>
  );
});

const OfferRow = memo(function OfferRow({ offer, onOpen }: { offer: AutoscuolaSwapOfferWithDetails; onOpen: (id: string) => void }) {
  const a = offer.appointment;
  return (
    <RowCard
      thumb={<Tile iso={a.startsAt} />}
      title={longDay(a.startsAt)}
      subtitle={withWho(timeRangeWords(a), a.instructorName)}
      onPress={() => onOpen(offer.id)}
      style={s.rowCard}
      testID={`pass-take-${offer.id}`}
    />
  );
});

// ── Cedi (tavole 3 e 4) ──────────────────────────────────────────────────────

const MineRow = memo(function MineRow({
  item,
  next,
  selected,
  onSelect,
}: {
  item: MineItem;
  /** La tua prossima guida: il giorno nel tondo lime, una volta sola (come la tab Guide). */
  next: boolean;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const l = item.lesson;
  return (
    <RowCard
      thumb={<Tile iso={l.startsAt} next={next} />}
      title={longDay(l.startsAt)}
      subtitle={item.blocked ?? withWho(timeRangeWords(l), l.instructor?.name)}
      onPress={() => onSelect(l.id)}
      off={!!item.blocked}
      selected={item.blocked ? undefined : selected}
      trailing={item.blocked ? undefined : <Checkbox on={selected} round />}
      accessibilityRole="radio"
      style={s.rowCard}
      testID={`pass-give-${item.blocked ? 'off' : 'on'}-${l.id}`}
    />
  );
});

/** La guida lasciata: protagonista finché un compagno la prende o la riprendi. */
const PendingCard = memo(function PendingCard({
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
    <Card style={s.hero} testID={`pass-pending-${offer.id}`}>
      <View style={s.heroTop}>
        <View style={s.heroText}>
          <Text style={s.heroTitle}>In attesa di un compagno</Text>
          <Text style={s.when}>
            {longDay(a.startsAt)}, {timeRangeWords(a)}
          </Text>
          <Text style={[s.when, s.until]}>Resta tua se nessuno la prende entro le {hm(offer.expiresAt)}.</Text>
        </View>
        <Image source={ART.clessidra} style={s.pendingArt} resizeMode="contain" accessibilityIgnoresInvertColors />
      </View>
      <Button label="Riprendila" variant="secondary" size="medium" busy={busy} onPress={() => onRevoke(offer.id)} style={s.pendingCta} testID="pass-revoke" />
    </Card>
  );
});

// ── Caricamento: la stessa forma ─────────────────────────────────────────────

const Rows = ({ n }: { n: number }) => (
  <>
    {Array.from({ length: n }, (_, k) => (
      <View key={k} style={s.skRow}>
        <Bone w={THUMB} h={THUMB} r={V2_RADIUS_SMALL} />
        <View style={s.skText}>
          <Bone w="55%" h={15} />
          <Bone w="70%" h={13} />
        </View>
      </View>
    ))}
  </>
);
const PrendiSkeleton = () => (
  <SkeletonPulse style={s.top}>
    <Bone w="100%" h={ab(190)} r={24} />
    <Bone w="46%" h={18} style={s.skSection} />
    <Rows n={2} />
  </SkeletonPulse>
);
const CediSkeleton = () => (
  <SkeletonPulse style={s.recapTop}>
    <Bone w="78%" h={14} />
    <View style={s.recapGap} />
    <Rows n={3} />
  </SkeletonPulse>
);

/**
 * Tab «Passaguida» dell'allievo, design system v2 (piano 008, tavole 1–4
 * approvate da Tiziano il 15/12/2026: fonte 1:1).
 *
 * - Titolo grande «Passaguida» e sotto le capsule «Prendi · Cedi» (`Capsules`,
 *   trascinabili, senza puntino lime): scorrono col titolo e poi restano ferme
 *   in cima, come la tab Guide. Cambio capsula = dissolvenza del contenuto.
 * - Prendi: la guida lasciata più vicina è la protagonista (card con «Prendila»
 *   nera e chi la lascia), le altre a righe-card con la data sotto «Altre guide
 *   lasciate». Il tocco apre il foglio `swap-detail` (azione rapida: foglio,
 *   non zoom, la sorgente è una card con ombra). Nessuna: stato vuoto col
 *   biglietto 3D.
 * - Cedi: le tue guide in programma a righe-card con la casella tonda; la
 *   scelta mette il filo nero e fa comparire la CTA nera sopra la tab bar
 *   («Cedi mercoledì 16 alle 10:00»). Le guide che non si possono cedere restano
 *   spente col motivo. Una guida già lasciata diventa la protagonista (clessidra
 *   3D, «Riprendila» grigio) e le altre scendono sotto «Altre guide da cedere».
 * - Ingressi (fase 3): `?view` sceglie la capsula, `?offer` apre il foglio di
 *   quella guida appena c'è, `?at` fa ripartire l'ingresso.
 *
 * Nessun aggiornamento ottimistico: i bottoni aspettano il server.
 */
export function StudentSwapsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const barOverlap = useTabBarOverlap();
  const { studentId, offers, myOffers, loading, refetch } = useStudentSwaps({ enabled: true, poll: true });

  /** La capsula scelta. */
  const [tab, setTab] = useState<PassView>('prendi');
  /** Il contenuto che si vede: segue `tab` a metà dissolvenza, così il cambio avviene a contenuto invisibile. */
  const [shown, setShown] = useState<PassView>('prendi');
  const contentFade = useSharedValue(1);
  const showView = useCallback(
    (v: PassView) => {
      setShown(v);
      requestAnimationFrame(() => {
        contentFade.value = withTiming(1, CONTENT_IN);
      });
    },
    [contentFade],
  );
  const selectTab = useCallback(
    (v: PassView) => {
      if (v === tab) return;
      setTab(v);
      contentFade.value = withTiming(0, CONTENT_OUT, (finished) => {
        if (finished) runOnJS(showView)(v);
      });
    },
    [contentFade, showView, tab],
  );
  const contentStyle = useAnimatedStyle(() => ({ opacity: contentFade.value }));

  const [selected, setSelected] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);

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

  // ── Dati ─────────────────────────────────────────────────────────────────
  const sortedOffers = useMemo(() => [...offers].sort(byOfferStart), [offers]);
  const featured = sortedOffers[0] ?? null;
  const others = useMemo(() => sortedOffers.slice(1), [sortedOffers]);
  const pending = useMemo(() => [...myOffers].sort(byOfferStart), [myOffers]);
  const upcoming = useMemo(() => (lessonsQuery.data ?? []).filter((l) => isUpcomingLesson(l)).sort(byStart), [lessonsQuery.data]);
  const mine = useMemo<MineItem[]>(() => {
    const ceded = new Set(myOffers.map((o) => o.appointmentId));
    return upcoming.filter((l) => !ceded.has(l.id)).map((lesson) => ({ lesson, blocked: swapBlockReason(lesson, false) }));
  }, [upcoming, myOffers]);
  /** La tua prossima guida (lime): se è quella già lasciata, nessuna riga sotto la porta. */
  const nextId = upcoming[0]?.id ?? null;
  const chosen = useMemo(() => {
    const it = mine.find((i) => i.lesson.id === selected);
    return it && !it.blocked ? it.lesson : null;
  }, [mine, selected]);

  // ── Azioni ───────────────────────────────────────────────────────────────
  const accept = useCallback(
    async (offerId: string): Promise<SwapTakeResult> => {
      if (!studentId) return { status: 'error', message: "Sessione scaduta: riapri l'app e riprova." };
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

  const openOffer = useCallback(
    (offerId: string) => {
      const offer = sortedOffers.find((o) => o.id === offerId);
      if (!offer) return;
      swapDetailStore.set({ offer, onAccept: accept });
      router.push('/(tabs)/swaps/swap-detail');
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
    // Arrivando da fuori la capsula è già quella giusta: niente dissolvenza.
    if (entry.view === 'prendi' || entry.view === 'cedi') {
      setTab(entry.view);
      setShown(entry.view);
      contentFade.value = 1;
    }
    const id = entry.offer || null;
    pendingOffer.current = id;
    if (!id) return;
    void refetch().finally(() => {
      if (pendingOffer.current !== id) return;
      if (offersRef.current.some((o) => o.id === id)) return;
      pendingOffer.current = null;
      // Non vuol dire per forza che l'ha presa un altro: il server la nasconde anche se l'auto non serve la tua
      // patente, se sei in un altro gruppo o se a quell'ora hai già una guida (prova della fase 6, 15/12/2026).
      showNotice('Questa guida non è più disponibile.', 'info');
    });
  }, [entry.at]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const id = pendingOffer.current;
    if (!id || !sortedOffers.some((o) => o.id === id)) return;
    pendingOffer.current = null;
    openOffer(id);
  }, [sortedOffers, openOffer]);

  const select = useCallback((id: string) => setSelected((cur) => (cur === id ? null : id)), []);

  const cede = useCallback(async () => {
    if (!chosen || sending) return;
    setSending(true);
    try {
      await regloApi.createSwapOffer(chosen.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['swap-my-offers'] }),
        queryClient.invalidateQueries({ queryKey: ['swap-offers'] }),
      ]);
      notificationEvents.emitDataChanged();
      setSelected(null);
    } catch (err) {
      showNotice(err instanceof Error && err.message ? err.message : 'Non è andata: riprova.', 'danger');
    } finally {
      setSending(false);
    }
  }, [chosen, sending, queryClient]);

  const revoke = useCallback(
    async (offerId: string) => {
      if (!studentId || revoking) return;
      setRevoking(offerId);
      try {
        await regloApi.cancelSwapOffer(offerId, studentId);
        notificationEvents.emitDataChanged();
        await refetch();
      } catch (err) {
        showNotice(err instanceof Error && err.message ? err.message : 'Non è andata: riprova.', 'danger');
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
        if (n) showNotice(n.text, n.tone);
      }),
    [],
  );

  // ── Capsule che scorrono col titolo e poi si fermano (come la tab Guide) ──
  const listTop = insets.top + ab(8);
  const capsRowH = ab(8) + 40 + ab(8);
  const capsRest = useSharedValue(ab(10) + 36 + ab(6));
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  const capsStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: Math.max(0, listTop - insets.top + capsRest.value - scrollY.value) }],
  }));
  const capsFade = useAnimatedStyle(() => {
    const stick = listTop - insets.top + capsRest.value;
    return { opacity: interpolate(scrollY.value, [stick - 8, stick], [0, 1], 'clamp') };
  });

  const prendiReady = !loading;
  const cediReady = !loading && !lessonsLoading;
  const showCedi = shown === 'cedi';
  const ctaOn = tab === 'cedi' && showCedi && !!chosen;
  const ctaLabel = chosen ? `Cedi ${weekdayWord(chosen.startsAt).toLowerCase()} ${new Date(chosen.startsAt).getDate()} alle ${hm(chosen.startsAt)}` : '';

  const prendi = !prendiReady ? (
    <Animated.View exiting={OUT}>
      <PrendiSkeleton />
    </Animated.View>
  ) : featured ? (
    <Cascade>
      <CascadeItem index={0} style={s.top}>
        <Animated.View key={featured.id} entering={IN}>
          <FeaturedOffer offer={featured} onOpen={openOffer} />
        </Animated.View>
      </CascadeItem>
      {others.length ? (
        <CascadeItem index={1}>
          <Text style={s.section} accessibilityRole="header">
            Altre guide lasciate
          </Text>
          {others.map((o) => (
            <Animated.View key={o.id} entering={IN} exiting={rowExit} layout={HOME_MOVE}>
              <OfferRow offer={o} onOpen={openOffer} />
            </Animated.View>
          ))}
        </CascadeItem>
      ) : null}
    </Cascade>
  ) : (
    <Animated.View entering={IN}>
      <EmptyState
        icon={ART.biglietto}
        iconSize={120}
        title="Nessuna guida da prendere"
        text="Quando un compagno ne lascia una, ti avvisiamo."
        style={s.empty}
        testID="pass-empty-prendi"
      />
    </Animated.View>
  );

  const cedi = !cediReady ? (
    <Animated.View exiting={OUT}>
      <CediSkeleton />
    </Animated.View>
  ) : pending.length || mine.length ? (
    <Cascade>
      {pending.length ? (
        <CascadeItem index={0} style={s.top}>
          {pending.map((o) => (
            <Animated.View key={o.id} entering={IN} exiting={rowExit} layout={HOME_MOVE} style={s.pendingGap}>
              <PendingCard offer={o} busy={revoking === o.id} onRevoke={revoke} />
            </Animated.View>
          ))}
          {mine.length ? (
            <Text style={[s.section, s.sectionAfterPending]} accessibilityRole="header">
              Altre guide da cedere
            </Text>
          ) : null}
        </CascadeItem>
      ) : (
        <CascadeItem index={0} style={s.recapTop}>
          <Text style={s.recap}>Se nessuno la prende entro un&apos;ora dall&apos;inizio, resta tua.</Text>
          <View style={s.recapGap} />
        </CascadeItem>
      )}
      <CascadeItem index={1}>
        {mine.map((it) => (
          <Animated.View key={it.lesson.id} entering={IN} exiting={rowExit} layout={HOME_MOVE}>
            <MineRow item={it} next={it.lesson.id === nextId} selected={selected === it.lesson.id} onSelect={select} />
          </Animated.View>
        ))}
      </CascadeItem>
    </Cascade>
  ) : (
    <Animated.View entering={IN}>
      <EmptyState
        icon={ART.biglietto}
        iconSize={120}
        title="Nessuna guida da cedere"
        text="Quando prenoti una guida, la trovi qui."
        style={s.empty}
        testID="pass-empty-cedi"
      />
    </Animated.View>
  );

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <Animated.ScrollView
        style={StyleSheet.absoluteFill}
        contentContainerStyle={{ paddingTop: listTop, paddingBottom: barOverlap + ab(32) + (ctaOn ? 48 + 24 : 0) }}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        testID="pass-screen"
      >
        <View style={s.head}>
          <Text style={s.title} accessibilityRole="header">
            Passaguida
          </Text>
          {/* Il posto delle capsule (che stanno sopra, nella fascia che scorre e poi si ferma). */}
          <View
            style={{ height: capsRowH }}
            onLayout={(e) => {
              capsRest.value = e.nativeEvent.layout.y;
            }}
          />
          <Animated.View style={contentStyle}>
            {/* I due contenuti restano montati: cambia solo quale si vede. */}
            <View style={showCedi ? s.hidden : null} testID="pass-list-prendi">
              {prendi}
            </View>
            <View style={showCedi ? null : s.hidden} testID="pass-list-cedi">
              {cedi}
            </View>
          </Animated.View>
        </View>
      </Animated.ScrollView>

      {/* Barra di stato bianca ferma; sotto, le capsule che scorrono col titolo e poi si fermano in cima. */}
      <View pointerEvents="none" style={[s.band, { height: insets.top }]} />
      <HeaderFade top={insets.top} />
      <Animated.View style={[s.caps, { top: insets.top, height: capsRowH }, capsStyle]}>
        <Animated.View pointerEvents="none" style={[s.capsFade, capsFade]}>
          <HeaderFade top={0} />
        </Animated.View>
        <Capsules<PassView>
          options={[
            // Niente puntino lime sulla capsula scelta (Tiziano 15/12/2026: il lime non tocca il nero).
            { value: 'prendi', label: 'Prendi' },
            { value: 'cedi', label: 'Cedi' },
          ]}
          value={tab}
          onChange={selectTab}
          testID="pass-view"
          align="left"
        />
      </Animated.View>

      {/* La CTA compare solo con una guida scelta, sopra la tab bar; le righe sfumano nel bianco prima. */}
      {ctaOn && chosen ? (
        <Animated.View entering={IN} exiting={OUT} style={[s.dock, { bottom: barOverlap }]} pointerEvents="box-none">
          <LinearGradient colors={['rgba(255,255,255,0)', V2.bg]} locations={[0, 0.22]} style={StyleSheet.absoluteFill} pointerEvents="none" />
          <Button label={ctaLabel} busy={sending} onPress={cede} testID="pass-give-confirm" />
        </Animated.View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  band: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: V2.bg },
  caps: { position: 'absolute', left: 0, right: 0, paddingTop: ab(8), backgroundColor: V2.bg },
  capsFade: { position: 'absolute', left: 0, right: 0, top: '100%', height: 20 },
  head: { paddingHorizontal: V2_GUTTER, paddingTop: ab(10) },
  title: { ...V2_TYPE.largeTitle },
  hidden: { display: 'none' },

  // Tavola 1: la protagonista 22 sotto le capsule, raggio 24, padding 20.
  top: { marginTop: ab(14) },
  hero: { padding: ab(20), borderRadius: 24 },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', gap: ab(14) },
  heroText: { flex: 1, minWidth: 0 },
  heroTitle: { ...V2_TYPE.headline, letterSpacing: -0.3 },
  when: { ...V2_TYPE.meta, lineHeight: 20, marginTop: 2 },
  until: { marginTop: 6 },
  who: { flexDirection: 'row', alignItems: 'center', gap: ab(10), marginTop: ab(16) },
  whoTx: { ...V2_TYPE.meta, lineHeight: 20, flex: 1 },
  heroCta: { marginTop: ab(18) },
  tile: { width: THUMB, height: THUMB, borderRadius: V2_RADIUS_SMALL, overflow: 'hidden' },

  section: { ...V2_TYPE.sectionTitle, letterSpacing: -0.3, marginTop: ab(32), marginBottom: ab(12) },
  sectionAfterPending: { marginTop: ab(20) },
  rowCard: { marginBottom: ab(12), borderRadius: V2_RADIUS },

  // Tavola 3: la riga che spiega, 18 sotto le capsule, poi 14 e le righe.
  recapTop: { marginTop: ab(10) },
  recap: { ...V2_TYPE.meta, lineHeight: 20 },
  recapGap: { height: ab(14) },

  // Tavola 4: clessidra 64 a destra, «Riprendila» grigio alto 40.
  pendingArt: { width: 64, height: 64 },
  pendingCta: { marginTop: ab(16) },
  pendingGap: { marginBottom: ab(12) },

  empty: { marginTop: ab(50) },

  dock: { position: 'absolute', left: 0, right: 0, paddingHorizontal: V2_GUTTER, paddingTop: ab(20), paddingBottom: ab(12) },

  skSection: { marginTop: ab(34), marginBottom: ab(14) },
  skRow: { flexDirection: 'row', alignItems: 'center', gap: ab(14), minHeight: THUMB + ab(16), marginBottom: ab(12), paddingHorizontal: ab(8) },
  skText: { flex: 1, gap: 8 },
});
