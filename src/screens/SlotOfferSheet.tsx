/**
 * «Si è liberato un posto» — offerta di uno slot liberato da un annullamento
 * (prenotazione «solo eccezioni», eccezione `slotFill`; vale anche in modalità
 * aperta). Rotta `/(tabs)/home/slot-offer?offerId=…` (FORM_SHEET), aperta da
 * `NotificationOverlay` (push `slot_fill_offer` a caldo e a freddo, posta,
 * apertura automatica).
 *
 * v2 (tavola 64, approvata da Tiziano il 13/12/2026): l'offerta è un momento
 * col BIGLIETTO 3D grande in alto, nel form sheet ad altezza adattiva (come
 * «Novità in Viaggi» di Airbnb). Chiudere il foglio (trascinarlo giù, toccare
 * fuori, la X) mentre l'offerta è aperta vale «No, grazie».
 * Stati, in dissolvenza (`contentKey`):
 *   loading  → ossa della stessa forma, CTA spenta
 *   offer    → biglietto, «Si è liberato un posto», quando/con chi/dove,
 *              «Scade tra…» con la barra che si svuota, CTA lime + «No, grazie»
 *   overlap  → hai già una guida in quella fascia: «Chiudi»
 *   taken    → momento con la BARRIERA 3D (tavola 65): «Posto già preso»,
 *              una riga, CTA «Vedi i posti liberi» (un solo posto: lo apre;
 *              più posti: `alternatives`, le righe nel foglio); nessun posto:
 *              «Chiudi»
 *   alternatives → «Posti liberi»: gli altri posti come righe
 *   expired  → momento con la CLESSIDRA 3D (tavola 65): «Tempo scaduto»,
 *              una riga, «Chiudi»
 *   success  → solo riaprendo un'offerta già presa: riepilogo della guida.
 *              Appena presa, invece, il foglio si chiude e resta il quadratino
 *              «È tua!» (`closeAndCelebrate`), come «Prenotata».
 *
 * Niente optimistic update: lo stato cambia solo sulla risposta del server.
 * Il server nasconde dall'elenco le offerte scadute, prese o sovrapposte a una
 * guida: per dire PERCHÉ un'offerta non c'è più si usano i suggerimenti della
 * notifica (`startsAt`, `endsAt`, `expiresAt`) e le guide dell'allievo.
 */
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Bone, Button, FormSheet, InfoPair, ListRow, ListSection, SkeletonPulse } from '../components/v2';
import type { LineIconName } from '../components/v2';
import { closeAndCelebrate } from '../components/BookingSuccessOverlay';
import { useSession } from '../context/SessionContext';
import { useBookingOptions } from '../hooks/queries/useBookingOptions';
import { regloApi } from '../services/regloApi';
import { notificationEvents } from '../services/notificationEvents';
import { V2, V2_TYPE, ab } from '../theme/v2';
import type {
  AutoscuolaAppointmentWithRelations,
  AutoscuolaStudent,
  AutoscuolaWaitlistOfferWithSlot,
  StudentBookingPolicy,
} from '../types/regloApi';
import { resolveStudentBookingPolicy } from '../utils/studentBookingPolicy';
import {
  dayWithNumber,
  dayWord,
  findLinkedStudent,
  firstNameOf,
  hm,
  localDateKey,
  longDate,
  markOfferAccepted,
  readAcceptedOfferIds,
  useInvalidateAfterBooking,
  type SuccessInfo,
} from './bookingExceptionParts';
import { lessonCreditsSheetParams } from '../utils/lessonCreditsError';
import { showProblem } from '../feedback/notice';
import { replaceWithNews } from '../feedback/news';
import { problemCode } from '../feedback/problem';
import { fullWeekNews } from '../utils/weeklyLimit';

type Hint = { startsAt?: string; endsAt?: string; expiresAt?: string };
type Alternative = { key: string; title: string; subtitle: string; icon: LineIconName; open: () => void };
type Slot = { startsAt: string; endsAt: string | null };
type Lesson = { startsAt: string; endsAt: string | null };

type State =
  | { kind: 'loading' }
  | { kind: 'offer'; offer: AutoscuolaWaitlistOfferWithSlot }
  | { kind: 'overlap'; slot: { startsAt: string; endsAt: string | null; sentAt?: string; expiresAt?: string }; lesson: Lesson | null }
  | { kind: 'taken'; race: boolean; alternatives: Alternative[] | null }
  | { kind: 'alternatives'; alternatives: Alternative[] }
  | { kind: 'expired'; slot: Slot | null }
  | { kind: 'success'; info: SuccessInfo }
  | { kind: 'error'; message: string };

const N = ReduceMotion.Never;
/** Il biglietto 3D vero (assets/icons3d-ai, stile §1.6), scelto da Tiziano per la tavola 64. */
const TICKET_ART = require('../../assets/icons3d-ai/biglietto.png');
/** Tavola 65 (scelta da Tiziano il 13/12/2026): barriera per «Posto già preso», clessidra per «Tempo scaduto». */
const BARRIER_ART = require('../../assets/icons3d-ai/barriera-grande.png');
const HOURGLASS_ART = require('../../assets/icons3d-ai/clessidra.png');
const POSTI = ['', 'un posto libero', 'due posti liberi', 'tre posti liberi'];
const WEEK_SHORT = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const MONTH_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const shortDay = (iso: string) => {
  const d = new Date(iso);
  return `${WEEK_SHORT[d.getDay()]} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
};
/** Sottotitolo della testata, come la tavola 64: «gio 18 dic · 15:00–16:00». */
const sheetWhen = (startsAt: string, endsAt: string | null | undefined) =>
  `${shortDay(startsAt)} · ${hm(startsAt)}${endsAt ? `–${hm(endsAt)}` : ''}`;
const hintSlot = (h: Hint): Slot | null => (h.startsAt ? { startsAt: h.startsAt, endsAt: h.endsAt ?? null } : null);
const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
const overlaps = (a: Lesson, startsAt: string, endsAt: string | null) => {
  const aStart = new Date(a.startsAt).getTime();
  const aEnd = a.endsAt ? new Date(a.endsAt).getTime() : aStart + 30 * 60_000;
  const bStart = new Date(startsAt).getTime();
  const bEnd = endsAt ? new Date(endsAt).getTime() : bStart + 30 * 60_000;
  return bStart < aEnd && bEnd > aStart;
};

export default function SlotOfferSheet() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    offerId?: string;
    studentId?: string;
    startsAt?: string;
    endsAt?: string;
    expiresAt?: string;
    accepted?: string;
  }>();
  const { user } = useSession();

  const [offerId, setOfferId] = useState(() => str(params.offerId) ?? '');
  const [hint, setHint] = useState<Hint>(() => ({
    startsAt: str(params.startsAt),
    endsAt: str(params.endsAt),
    expiresAt: str(params.expiresAt),
  }));
  const [student, setStudent] = useState<AutoscuolaStudent | null>(null);
  const [studentId, setStudentId] = useState<string | null>(() => str(params.studentId) ?? null);
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [accepting, setAccepting] = useState(false);
  const [declining, setDeclining] = useState(false);
  /** Guida presa: il foglio si sta chiudendo da codice (niente «No, grazie»). */
  const [closing, setClosing] = useState(false);
  const offersRef = useRef<AutoscuolaWaitlistOfferWithSlot[]>([]);

  const optionsQuery = useBookingOptions(studentId);
  const policy = useMemo(() => resolveStudentBookingPolicy(optionsQuery.data), [optionsQuery.data]);
  const invalidateAfterBooking = useInvalidateAfterBooking();

  // Allievo collegato: dall'overlay arriva già l'id; il profilo (nome, patente)
  // serve per il successo e si carica in parallelo.
  useEffect(() => {
    let alive = true;
    regloApi
      .getStudents()
      .then((list) => {
        if (!alive) return;
        const linked = findLinkedStudent(list, user);
        setStudent(linked);
        setStudentId((prev) => prev ?? linked?.id ?? null);
        if (!linked && !str(params.studentId)) setState({ kind: 'error', message: 'Profilo allievo non trovato.' });
      })
      .catch(() => {
        if (alive && !str(params.studentId)) setState({ kind: 'error', message: 'Controlla la connessione e riprova.' });
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const studentLessonsAround = useCallback(
    async (sid: string, startsAt: string) => {
      const day = new Date(startsAt);
      const from = new Date(day.getFullYear(), day.getMonth(), day.getDate());
      const to = new Date(from.getTime() + 86_400_000);
      const list = await regloApi.getAppointments({
        studentId: sid,
        from: from.toISOString(),
        to: to.toISOString(),
        limit: 50,
      });
      return list.filter((a) => a.status !== 'cancelled' && a.type !== 'exam');
    },
    [],
  );

  const successFrom = useCallback(
    (appt: Pick<AutoscuolaAppointmentWithRelations, 'startsAt' | 'endsAt'> & Partial<AutoscuolaAppointmentWithRelations>, locationName?: string | null): SuccessInfo => ({
      firstName: student?.firstName ?? firstNameOf(user?.name),
      startsAt: appt.startsAt,
      endsAt: appt.endsAt ?? null,
      instructorName: appt.instructor?.name ?? null,
      vehicleName: appt.vehicle?.name ?? null,
      vehicleColor: appt.vehicle?.color ?? null,
      locationName: appt.location?.name ?? locationName ?? null,
      licenseCategory: appt.vehicle?.licenseCategory ?? student?.licenseCategory ?? null,
    }),
    [student, user?.name],
  );

  // ── Altri posti liberi («Per un soffio!») ──
  const loadAlternatives = useCallback(
    async (sid: string, exclude: string, pol: StudentBookingPolicy | null) => {
      const out: Alternative[] = [];
      const freshOffers = await regloApi.getWaitlistOffers(sid, 10).catch(() => offersRef.current);
      offersRef.current = freshOffers;
      for (const o of freshOffers) {
        if (o.id === exclude) continue;
        out.push({
          key: `offer-${o.id}`,
          title: `${dayWithNumber(o.slot.startsAt)} · ${hm(o.slot.startsAt)}`,
          subtitle: 'Si è liberato un posto',
          icon: 'calendar',
          open: () => {
            setOfferId(o.id);
            setHint({ startsAt: o.slot.startsAt, endsAt: o.slot.endsAt, expiresAt: o.expiresAt });
            setState({ kind: 'offer', offer: o });
          },
        });
      }
      const groupsOn = !pol || (!pol.hold && (pol.mode === 'open' || (pol.mode === 'exceptions' && pol.exceptions.groupSeats)));
      if (groupsOn) {
        const invites = await regloApi.getGroupLessonInvites(sid, 5).catch(() => []);
        for (const g of invites) {
          if (g.bookable === false || g.openSeats <= 0) continue;
          out.push({
            key: `group-${g.inviteId ?? g.groupLessonId}`,
            title: `${dayWithNumber(g.startsAt)} · ${hm(g.startsAt)}`,
            subtitle: g.kind === 'moto' ? 'Guida di gruppo moto' : 'Guida di gruppo',
            icon: 'people',
            open: () => {
              router.back();
              setTimeout(() => router.push('/(tabs)/home/group-lesson-invites'), 350);
            },
          });
        }
      }
      const lastMinuteOn = !!pol && !pol.hold && pol.mode === 'exceptions' && pol.exceptions.lastMinute;
      if (lastMinuteOn) {
        const durations = optionsQuery.data?.bookingSlotDurations ?? [60];
        const slots = await regloApi
          .getAvailableSlots({ studentId: sid, date: localDateKey(new Date()), durationMinutes: durations[0] ?? 60 })
          .catch(() => []);
        const first = slots.find((sl) => new Date(sl.startsAt).getTime() > Date.now());
        if (first) {
          out.push({
            key: `lm-${first.startsAt}`,
            title: `Oggi · ${hm(first.startsAt)}`,
            subtitle: first.locationName ? `Ultimo minuto · ${first.locationName}` : 'Ultimo minuto',
            icon: 'clock',
            open: () => router.replace('/(tabs)/home/last-minute'),
          });
        }
      }
      return out.slice(0, 3);
    },
    [optionsQuery.data?.bookingSlotDurations, router],
  );

  const showTaken = useCallback(
    (sid: string, race: boolean) => {
      setState({ kind: 'taken', race, alternatives: null });
      loadAlternatives(sid, offerId, policy)
        .then((alternatives) =>
          setState((prev) => (prev.kind === 'taken' ? { ...prev, alternatives } : prev)),
        )
        .catch(() => setState((prev) => (prev.kind === 'taken' ? { ...prev, alternatives: [] } : prev)));
    },
    [loadAlternatives, offerId, policy],
  );

  // ── Caricamento dell'offerta ──
  const load = useCallback(async () => {
    if (!studentId || !offerId) return;
    try {
      const [offers, accepted] = await Promise.all([
        regloApi.getWaitlistOffers(studentId, 20),
        readAcceptedOfferIds(),
      ]);
      offersRef.current = offers;
      const offer = offers.find((o) => o.id === offerId);
      if (offer) {
        if (new Date(offer.expiresAt).getTime() <= Date.now()) setState({ kind: 'expired', slot: offer.slot });
        else setState({ kind: 'offer', offer });
        return;
      }
      // Non è più nell'elenco: scaduta, presa, sovrapposta o già accettata da te.
      if ((accepted.has(offerId) || params.accepted === '1') && hint.startsAt) {
        const lessons = await studentLessonsAround(studentId, hint.startsAt);
        const mine = lessons.find((l) => l.startsAt === hint.startsAt) ?? lessons.find((l) => overlaps(l, hint.startsAt!, hint.endsAt ?? null));
        if (mine) {
          setState({ kind: 'success', info: successFrom(mine) });
          return;
        }
      }
      if (hint.expiresAt && new Date(hint.expiresAt).getTime() <= Date.now()) {
        setState({ kind: 'expired', slot: hintSlot(hint) });
        return;
      }
      if (hint.startsAt) {
        const lessons = await studentLessonsAround(studentId, hint.startsAt).catch(() => []);
        const clash = lessons.find((l) => overlaps(l, hint.startsAt!, hint.endsAt ?? null));
        if (clash) {
          setState({
            kind: 'overlap',
            slot: { startsAt: hint.startsAt, endsAt: hint.endsAt ?? null, expiresAt: hint.expiresAt },
            lesson: { startsAt: clash.startsAt, endsAt: clash.endsAt },
          });
          return;
        }
      }
      showTaken(studentId, false);
    } catch (err) {
      setState({ kind: 'error', message: err instanceof Error && err.message !== 'Request failed' ? err.message : 'Controlla la connessione e riprova.' });
    }
  }, [studentId, offerId, hint, params.accepted, studentLessonsAround, successFrom, showTaken]);

  const loadedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!studentId || !offerId) return;
    const key = `${studentId}|${offerId}`;
    if (loadedFor.current === key) return;
    loadedFor.current = key;
    void load();
  }, [studentId, offerId, load]);

  // ── Prendi questa guida ──
  const accept = useCallback(async () => {
    if (state.kind !== 'offer' || !studentId || accepting || declining) return;
    const offer = state.offer;
    setAccepting(true);
    try {
      const res = await regloApi.respondWaitlistOffer(offer.id, { studentId, response: 'accept' });
      if (!res.accepted) {
        showTaken(studentId, true);
        return;
      }
      await markOfferAccepted(offer.id);
      await invalidateAfterBooking();
      // Tavola 64: il foglio si chiude e al centro resta il quadratino «È tua!»
      // (come «Prenotata»). La chiusura passa dopo il render che spegne la
      // guardia del gesto (`closing`), altrimenti varrebbe «No, grazie».
      setClosing(true);
      void closeAndCelebrate(() => requestAnimationFrame(() => router.back()), 'È tua!');
    } catch (err) {
      // REG-784: crediti non bastano → il foglio dei crediti al posto di questo.
      const credits = lessonCreditsSheetParams(err);
      if (credits) {
        router.replace({ pathname: '/(tabs)/home/credits-needed', params: credits });
        return;
      }
      // Limite settimanale: riprovare non serve → Foglio di notizia al posto di questo.
      if (problemCode(err) === 'WEEKLY_LIMIT_REACHED') {
        replaceWithNews(router, fullWeekNews(null, new Date(offer.slot.startsAt)), '/(tabs)/home/news');
        return;
      }
      const msg = err instanceof Error ? err.message : '';
      if (/già una guida/i.test(msg)) {
        const lessons = await studentLessonsAround(studentId, offer.slot.startsAt).catch(() => []);
        const clash = lessons.find((l) => overlaps(l, offer.slot.startsAt, offer.slot.endsAt));
        setState({
          kind: 'overlap',
          slot: { startsAt: offer.slot.startsAt, endsAt: offer.slot.endsAt, sentAt: offer.sentAt, expiresAt: offer.expiresAt },
          lesson: clash ? { startsAt: clash.startsAt, endsAt: clash.endsAt } : null,
        });
      } else if (/non più valida|non trovata/i.test(msg)) {
        if (new Date(offer.expiresAt).getTime() <= Date.now() + 5_000) setState({ kind: 'expired', slot: offer.slot });
        else showTaken(studentId, true);
      } else if (/slot non disponibile/i.test(msg)) {
        showTaken(studentId, true);
      } else {
        // Si può riprovare: Avviso sopra il foglio, che resta aperto.
        showProblem(err);
      }
    } finally {
      setAccepting(false);
    }
  }, [state, studentId, accepting, declining, showTaken, studentLessonsAround, invalidateAfterBooking, router]);

  // ── No, grazie ──
  const decline = useCallback(async () => {
    if (state.kind !== 'offer' || !studentId || accepting || declining) return;
    setDeclining(true);
    try {
      await regloApi.respondWaitlistOffer(state.offer.id, { studentId, response: 'decline' });
      notificationEvents.requestRefresh();
      router.back();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/non più valida|non trovata|già risposto/i.test(msg)) {
        router.back();
        return;
      }
      showProblem(err);
    } finally {
      setDeclining(false);
    }
  }, [state, studentId, accepting, declining, router]);

  const onExpire = useCallback(() => {
    setState((prev) => (prev.kind === 'offer' && !accepting ? { kind: 'expired', slot: prev.offer.slot } : prev));
  }, [accepting]);


  // ── Con chi e dove: solo quello che il server sa prima dell'assegnazione ──
  const opts = optionsQuery.data;
  const lockedName = opts?.isLockedToInstructor ? opts.assignedInstructorName ?? null : null;

  const busy = accepting || declining;
  const offerOpen = state.kind === 'offer' && !closing;

  // ── Testata, centro, CTA per stato ──
  let title: string | undefined;
  let subtitle: string | undefined;
  let body: React.ReactNode;
  let cta: React.ReactNode;

  switch (state.kind) {
    case 'loading':
      body = (
        <SkeletonPulse style={s.moment}>
          <View testID="slot-offer-skeleton" style={s.momentInner}>
            <Bone w={ab(132)} h={ab(132)} r={ab(28)} />
            <Bone w={ab(220)} h={ab(22)} style={{ marginTop: ab(18) }} />
            <Bone w={ab(250)} h={ab(16)} style={{ marginTop: ab(12) }} />
            <Bone w={ab(200)} h={ab(16)} style={{ marginTop: ab(8) }} />
            <Bone w={ab(140)} h={ab(16)} style={{ marginTop: ab(22) }} />
            <Bone w={ab(200)} h={4} r={2} style={{ marginTop: ab(12) }} />
          </View>
        </SkeletonPulse>
      );
      cta = (
        <View>
          <Button label="Prendi questa guida" variant="brand" disabled onPress={() => undefined} />
          <Button label="No, grazie" variant="plain" disabled onPress={() => undefined} style={s.no} />
        </View>
      );
      break;
    case 'offer': {
      const { slot } = state.offer;
      const when = `${longDate(slot.startsAt)}, ${hm(slot.startsAt)}${slot.endsAt ? ` – ${hm(slot.endsAt)}` : ''}`;
      // Tavola 64: «con Marco, alla Sede principale».
      const who = [lockedName ? `con ${firstNameOf(lockedName)}` : null, state.offer.locationName ? `alla ${state.offer.locationName}` : null]
        .filter(Boolean)
        .join(', ');
      body = (
        <View style={s.moment} testID="slot-offer">
          <Image source={TICKET_ART} style={s.art} contentFit="contain" accessibilityIgnoresInvertColors />
          <Text style={s.momentTitle} accessibilityRole="header">
            Si è liberato un posto
          </Text>
          <Text style={s.momentLine}>
            {when}
            {who ? `\n${who}` : ''}
          </Text>
          {state.offer.expiresAt ? (
            <Countdown sentAt={state.offer.sentAt} expiresAt={state.offer.expiresAt} onExpire={onExpire} />
          ) : null}
        </View>
      );
      cta = (
        <View>
          {/* Lime: la CTA della barra fissa in fondo che compie l'azione chiave (§1.1.1). */}
          <Button
            label="Prendi questa guida"
            variant="brand"
            onPress={accept}
            busy={accepting}
            disabled={declining}
            testID="slot-offer-accept"
          />
          <Button
            label="No, grazie"
            variant="plain"
            onPress={decline}
            busy={declining}
            disabled={accepting}
            style={s.no}
            testID="slot-offer-decline"
          />
        </View>
      );
      break;
    }
    case 'overlap': {
      title = 'Si è liberato un posto';
      subtitle = sheetWhen(state.slot.startsAt, state.slot.endsAt);
      const l = state.lesson;
      const text = l
        ? `${dayWord(l.startsAt)} sei già in guida dalle ${hm(l.startsAt)}${l.endsAt ? ` alle ${hm(l.endsAt)}` : ''}, quindi questo posto non puoi prenderlo.`
        : 'A quell’ora sei già in guida, quindi questo posto non puoi prenderlo.';
      body = (
        <Text style={s.text} testID="slot-offer-overlap">
          {text}
        </Text>
      );
      cta = <Button label="Chiudi" variant="secondary" onPress={() => router.back()} />;
      break;
    }
    case 'taken': {
      // Tavola 65: barriera 3D, titolo, una riga, CTA.
      const alts = state.alternatives;
      const count = alts?.length ?? 0;
      const lead = state.race ? "Un altro allievo l'ha preso qualche secondo\nprima di te." : "Un altro allievo l'ha preso prima di te.";
      const more =
        alts === null
          ? ''
          : count === 0
            ? ' Al prossimo ti avvisiamo subito.'
            : count === 1
              ? " C'è ancora un posto libero."
              : ` Ci sono ancora ${POSTI[Math.min(count, 3)]}.`;
      body = (
        <View style={s.moment} testID="slot-offer-taken">
          <Image source={BARRIER_ART} style={s.art} contentFit="contain" accessibilityIgnoresInvertColors />
          <Text style={s.momentTitle} accessibilityRole="header">
            Posto già preso
          </Text>
          <Text style={s.momentLine}>{`${lead}${more}`}</Text>
        </View>
      );
      cta =
        alts !== null && count === 0 ? (
          <Button label="Chiudi" onPress={() => router.back()} />
        ) : (
          <Button
            label="Vedi i posti liberi"
            disabled={alts === null}
            onPress={() => {
              if (!alts?.length) return;
              if (alts.length === 1) alts[0].open();
              else setState({ kind: 'alternatives', alternatives: alts });
            }}
            testID="slot-offer-alternatives"
          />
        );
      break;
    }
    case 'alternatives':
      title = 'Posti liberi';
      body = (
        <ListSection detail flush style={s.altRows}>
          {state.alternatives.map((a) => (
            <ListRow key={a.key} icon={a.icon} label={a.title} subtitle={a.subtitle} onPress={a.open} chevron />
          ))}
        </ListSection>
      );
      cta = <Button label="Chiudi" variant="secondary" onPress={() => router.back()} />;
      break;
    case 'expired':
      // Tavola 65: clessidra 3D, titolo, una riga, «Chiudi».
      body = (
        <View style={s.moment} testID="slot-offer-expired">
          <Image source={HOURGLASS_ART} style={s.art} contentFit="contain" accessibilityIgnoresInvertColors />
          <Text style={s.momentTitle} accessibilityRole="header">
            Tempo scaduto
          </Text>
          <Text style={s.momentLine}>{'Il posto restava aperto 15 minuti.\nAl prossimo ti avvisiamo subito.'}</Text>
        </View>
      );
      cta = <Button label="Chiudi" onPress={() => router.back()} />;
      break;
    case 'success': {
      // Solo riaprendo un'offerta già presa: il riepilogo della guida.
      const i = state.info;
      title = 'La guida è tua';
      subtitle = sheetWhen(i.startsAt, i.endsAt);
      body = (
        <View testID="slot-offer-success">
          <InfoPair
            // Il giorno è già nel sottotitolo del foglio: qui solo l'ora.
            left={{ title: 'Inizio', value: hm(i.startsAt) }}
            right={{ title: 'Fine', value: i.endsAt ? hm(i.endsAt) : '—' }}
          />
          <ListSection detail flush style={s.rows}>
            {i.instructorName ? <ListRow icon="person" label="Istruttore" subtitle={i.instructorName} /> : null}
            {i.vehicleName ? <ListRow icon="car" label="Veicolo" subtitle={i.vehicleName} /> : null}
            {i.locationName ? <ListRow icon="pin" label="Punto di ritrovo" subtitle={i.locationName} /> : null}
          </ListSection>
        </View>
      );
      cta = <Button label="Chiudi" variant="secondary" onPress={() => router.back()} testID="slot-offer-done" />;
      break;
    }
    case 'error':
      title = 'Offerta non caricata';
      body = (
        <Text style={s.grey} testID="slot-offer-error">
          {state.message}
        </Text>
      );
      cta = (
        <Button
          label="Riprova"
          variant="secondary"
          onPress={() => {
            setState({ kind: 'loading' });
            loadedFor.current = null;
            void load();
          }}
        />
      );
      break;
  }

  return (
    <FormSheet
      title={title}
      subtitle={subtitle}
      contentKey={state.kind}
      cta={cta}
      busy={busy}
      // Offerta aperta: chiudere (gesto, tocco fuori, X) vale «No, grazie».
      closeOnGesture={offerOpen}
      onClose={offerOpen ? decline : undefined}
      // I momenti col 3D (offerta e sue ossa, posto già preso, tempo scaduto): niente filo sopra la CTA.
      footLine={!(state.kind === 'offer' || state.kind === 'loading' || state.kind === 'taken' || state.kind === 'expired')}
      testID="slot-offer-sheet"
    >
      {body}
    </FormSheet>
  );
}

/**
 * «Scade tra 9 minuti» e la barra che si svuota. Solo questa parte si
 * ridisegna col tempo (una volta al secondo per il testo); la barra scende da
 * sola sul thread UI, lineare fino alla scadenza.
 */
const Countdown = memo(function Countdown({ sentAt, expiresAt, onExpire }: { sentAt?: string; expiresAt: string; onExpire?: () => void }) {
  const end = new Date(expiresAt).getTime();
  const start = sentAt ? new Date(sentAt).getTime() : end - 15 * 60_000;
  const total = Math.max(1, end - start);
  const [now, setNow] = useState(() => Date.now());
  const left = Math.max(0, end - now);
  const progress = useSharedValue(Math.min(1, left / total));

  useEffect(() => {
    const remaining = Math.max(0, end - Date.now());
    progress.value = Math.min(1, remaining / total);
    progress.value = withTiming(0, { duration: remaining, easing: Easing.linear, reduceMotion: N });
  }, [end, total, progress]);

  const firedRef = useRef(false);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (left > 0 || firedRef.current) return;
    firedRef.current = true;
    onExpire?.();
  }, [left, onExpire]);

  const bar = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.value }] }));
  const minutes = Math.ceil(left / 60_000);
  const label = left < 60_000 ? 'meno di un minuto' : minutes === 1 ? '1 minuto' : `${minutes} minuti`;

  return (
    <>
      <Text style={s.left}>Scade tra {label}</Text>
      <View style={s.track}>
        <Animated.View style={[s.fill, bar]} />
      </View>
    </>
  );
});

const s = StyleSheet.create({
  // Tavola 64: biglietto 132, titolo 22/600 a 18, riga 16 grigia a 6, «Scade tra» 16 a 20, barra 200 × 4 a 10.
  moment: { alignItems: 'center', paddingHorizontal: ab(8) },
  momentInner: { alignItems: 'center' },
  art: { width: ab(132), height: ab(132), marginTop: ab(4) },
  momentTitle: { ...V2_TYPE.title, fontSize: 22, lineHeight: 28, letterSpacing: -0.3, textAlign: 'center', marginTop: ab(18) },
  momentLine: { ...V2_TYPE.callout, textAlign: 'center', marginTop: ab(6) },
  left: { ...V2_TYPE.body, textAlign: 'center', marginTop: ab(20) },
  track: { width: ab(200), height: 4, borderRadius: 2, backgroundColor: '#EBEBEB', overflow: 'hidden', marginTop: ab(10) },
  fill: { flex: 1, backgroundColor: V2.ink, borderRadius: 2, transformOrigin: 'left' },
  no: { marginTop: ab(6) },
  // Tavola 64: 20 fra la testata e il testo (14 + i 6 del centro del foglio).
  text: { ...V2_TYPE.body, marginTop: ab(14) },
  grey: { ...V2_TYPE.callout, marginTop: ab(4) },
  rows: { marginTop: ab(16) },
  // «Posti liberi»: righe di dettaglio, poi subito il footer.
  altRows: { marginTop: 0, marginBottom: -ab(16) },
});
