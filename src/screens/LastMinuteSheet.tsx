/**
 * «Posti liberi a breve» — posti che l'allievo prenota da solo (anteprima
 * approvata mob-7). Rotta `/(tabs)/home/last-minute` (FORM_SHEET).
 *
 * Due modi, stesso foglio:
 * - finestra «ultimo minuto» (default): da oggi fino a
 *   `bookingPolicy.lastMinuteUntil` (il server filtra già la finestra sugli
 *   slot); aperto dalla push `available_slots` con `lastMinute: true` e dalla
 *   home;
 * - un giorno (`?date=YYYY-MM-DD`): push `available_slots` della prenotazione
 *   aperta («si sono liberati posti per giovedì»). Prende il posto del vecchio
 *   foglio a mano «Scegli un orario» dell'overlay.
 *
 * v2 (piano 004 fase 5, 14/12/2026): form sheet v2, durate col `Segmented`
 * v2, righe di scelta col cerchio (`PickRow`), stato vuoto `EmptyState`.
 *
 * Elenco a spunta (una scelta), segmentato delle durate se più di una,
 * scheletro all'apertura, stato vuoto. Prenota con `createBookingRequest`
 * (`selectedStartsAt` + `locationId`, come la home); riuscita = «È tua, Luca!»
 * nel foglio stesso (niente BookingCelebration). Niente optimistic update.
 */
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { InteractionManager, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Cascade, CascadeItem, EmptyState, FormSheet, PickRow, Segmented, SkPickDay } from '../components/v2';
import { useSession } from '../context/SessionContext';
import { useBookingOptions } from '../hooks/queries/useBookingOptions';
import { regloApi } from '../services/regloApi';
import { V2_TYPE, ab } from '../theme/v2';
import { MORALE_ART } from '../theme/moraleArt';
import type { AutoscuolaStudent, AvailableSlot } from '../types/regloApi';
import { resolveStudentBookingPolicy } from '../utils/studentBookingPolicy';
import { slotKey, slotLocationMode, slotLocationParam } from '../utils/slotLocation';
import { SOFT_SWAP_IN } from '../utils/motion';
import {
  SuccessBody,
  SuccessCover,
  dayWithNumber,
  findLinkedStudent,
  firstNameOf,
  hm,
  localDateKey,
  longDate,
  useInvalidateAfterBooking,
  type SuccessInfo,
} from './bookingExceptionParts';
import { lessonCreditsSheetParams } from '../utils/lessonCreditsError';
import { showNotice, showProblem } from '../feedback/notice';
import { replaceWithNews } from '../feedback/news';
import { problemCode } from '../feedback/problem';
import { fullWeekNews } from '../utils/weeklyLimit';

type Day = { key: string; label: string; slots: AvailableSlot[] };
type Phase = 'loading' | 'list' | 'empty' | 'error' | 'success';

const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

/** Giorni da chiedere: da oggi al giorno di `until` (massimo 8). */
function daysUntil(until: Date): Date[] {
  const out: Date[] = [];
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  const last = new Date(until);
  last.setHours(12, 0, 0, 0);
  while (d.getTime() <= last.getTime() && out.length < 8) {
    out.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  return out.length ? out : [new Date()];
}

export default function LastMinuteSheet() {
  const router = useRouter();
  const params = useLocalSearchParams<{ studentId?: string; date?: string }>();
  const dayParam = str(params.date);
  const { user } = useSession();

  const [student, setStudent] = useState<AutoscuolaStudent | null>(null);
  const [studentId, setStudentId] = useState<string | null>(() => str(params.studentId) ?? null);
  const optionsQuery = useBookingOptions(studentId);
  const options = optionsQuery.data ?? null;
  const policy = useMemo(() => resolveStudentBookingPolicy(options), [options]);
  const durations = useMemo(() => {
    const list = options?.bookingSlotDurations?.length ? options.bookingSlotDurations : [60];
    return [...list].sort((a, b) => a - b);
  }, [options?.bookingSlotDurations]);
  const [duration, setDuration] = useState<number | null>(null);
  // Come la home: 60 minuti se l'autoscuola li prevede, altrimenti la prima durata.
  const activeDuration = duration ?? (durations.includes(60) ? 60 : durations[0] ?? 60);

  const [phase, setPhase] = useState<Phase>('loading');
  const [days, setDays] = useState<Day[]>([]);
  const [selected, setSelected] = useState<AvailableSlot | null>(null);
  const [booking, setBooking] = useState(false);
  const [success, setSuccess] = useState<SuccessInfo | null>(null);
  const invalidateAfterBooking = useInvalidateAfterBooking();

  useEffect(() => {
    let alive = true;
    regloApi
      .getStudents()
      .then((list) => {
        if (!alive) return;
        const linked = findLinkedStudent(list, user);
        setStudent(linked);
        setStudentId((prev) => prev ?? linked?.id ?? null);
        if (!linked && !str(params.studentId)) setPhase('error');
      })
      .catch(() => {
        if (alive && !str(params.studentId)) setPhase('error');
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const hours = policy?.exceptions.lastMinuteHours ?? 24;
  const windowMode = !dayParam;

  // ── Caricamento degli slot ──
  const requestId = useRef(0);
  // Prenotata: nessun caricamento sovrascrive più il successo. Dopo la
  // prenotazione le opzioni si ricaricano e il server ricalcola
  // `lastMinuteUntil` da adesso: `load` cambia e l'effetto sotto ripartirebbe,
  // riportando il foglio all'elenco (visto su Android, 10/11).
  const booked = useRef(false);
  // I posti di ogni durata già letti (Tiziano 18/12/2026: cambiare durata coi dati in memoria = niente skeleton).
  const daysCache = useRef(new Map<number, Day[]>());
  const fetchDays = useCallback(
    async (sid: string, minutes: number): Promise<Day[]> => {
      const dates = dayParam
        ? [new Date(`${dayParam}T12:00:00`)]
        : daysUntil(policy?.lastMinuteUntil ? new Date(policy.lastMinuteUntil) : new Date(Date.now() + hours * 3_600_000));
      const results = await Promise.all(
        dates.map((d) => regloApi.getAvailableSlots({ studentId: sid, date: localDateKey(d), durationMinutes: minutes })),
      );
      const now = Date.now();
      const until = windowMode && policy?.lastMinuteUntil ? new Date(policy.lastMinuteUntil).getTime() : Infinity;
      const next: Day[] = dates
        .map((d, i) => ({
          key: localDateKey(d),
          label: dayWithNumber(d.toISOString()),
          slots: (results[i] ?? [])
            .filter((sl) => new Date(sl.startsAt).getTime() > now && new Date(sl.startsAt).getTime() <= until)
            .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
        }))
        .filter((d) => d.slots.length);
      daysCache.current.set(minutes, next);
      return next;
    },
    [dayParam, policy?.lastMinuteUntil, hours, windowMode],
  );
  const show = useCallback((next: Day[]) => {
    setDays(next);
    setSelected((prev) => {
      const all = next.flatMap((d) => d.slots);
      return (prev && all.find((sl) => slotKey(sl) === slotKey(prev))) ?? all[0] ?? null;
    });
    setPhase(next.length ? 'list' : 'empty');
  }, []);
  const load = useCallback(
    async (sid: string, minutes: number) => {
      const id = ++requestId.current;
      try {
        const next = await fetchDays(sid, minutes);
        if (id !== requestId.current || booked.current) return;
        show(next);
      } catch {
        if (id !== requestId.current || booked.current) return;
        setPhase('error');
      }
    },
    [fetchDays, show],
  );

  // Aspetta le opzioni (durate, finestra) prima del primo giro.
  const optionsReady = !!options || optionsQuery.isError;
  useEffect(() => {
    if (!studentId || !optionsReady || booked.current) return;
    const cached = daysCache.current.get(activeDuration);
    if (cached) {
      show(cached);
      return;
    }
    void load(studentId, activeDuration);
  }, [studentId, optionsReady, activeDuration, load, show]);
  // Prefetch delle altre durate a interazioni finite: cambiare durata di solito non aspetta il server.
  const prefetched = useRef(false);
  useEffect(() => {
    if (prefetched.current || !studentId || phase !== 'list' || durations.length < 2) return;
    prefetched.current = true;
    const task = InteractionManager.runAfterInteractions(() => {
      durations.forEach((d) => {
        if (!daysCache.current.has(d)) void fetchDays(studentId, d).catch(() => undefined);
      });
    });
    return () => task.cancel();
  }, [studentId, phase, durations, fetchDays]);

  /*
   * Cambio durata (Tiziano 18/12/2026, fluidità prima di tutto): il cursore corre da solo sul thread della UI e la
   * durata arriva a cursore fermo (`Segmented`). L'elenco sfuma via (90 ms), poi, non urgente, i posti già in
   * memoria (niente skeleton) o, se mancano davvero, lo skeleton; rientra in 140 ms.
   */
  const listFade = useSharedValue(1);
  const listFadeStyle = useAnimatedStyle(() => ({ opacity: listFade.value }));
  const swapDuration = useCallback((d: number) => {
    React.startTransition(() => {
      setDuration(d);
      if (!daysCache.current.has(d)) setPhase('loading');
    });
  }, []);
  const changeDuration = useCallback(
    (d: number) => {
      listFade.value = withTiming(0, { duration: 90, easing: Easing.out(Easing.quad) }, (done) => {
        if (done) runOnJS(swapDuration)(d);
      });
    },
    [listFade, swapDuration],
  );
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      listFade.value = withTiming(1, { duration: 140, easing: Easing.out(Easing.cubic) });
    });
    return () => cancelAnimationFrame(id);
  }, [days, phase, listFade]);

  // ── Prenota ──
  const book = useCallback(async () => {
    if (!studentId || !selected || booking) return;
    setBooking(true);
    const slot = selected;
    try {
      const res = await regloApi.createBookingRequest({
        studentId,
        preferredDate: localDateKey(new Date(slot.startsAt)),
        durationMinutes: activeDuration,
        selectedStartsAt: slot.startsAt,
        ...slotLocationParam(slot),
      });
      if (!res.matched) {
        showNotice('Questo posto non c’è più. Ecco quelli rimasti.', 'danger');
        await load(studentId, activeDuration);
        return;
      }
      booked.current = true;
      const appt = res.appointment;
      let info: SuccessInfo = {
        firstName: student?.firstName ?? firstNameOf(user?.name),
        startsAt: appt.startsAt,
        endsAt: appt.endsAt ?? slot.endsAt,
        instructorName: null,
        vehicleName: null,
        vehicleColor: null,
        locationName: slot.locationName ?? null,
        licenseCategory: student?.licenseCategory ?? null,
      };
      try {
        const day = new Date(appt.startsAt);
        const from = new Date(day.getFullYear(), day.getMonth(), day.getDate());
        const list = await regloApi.getAppointments({
          studentId,
          from: from.toISOString(),
          to: new Date(from.getTime() + 86_400_000).toISOString(),
          limit: 50,
        });
        const created = list.find((a) => a.id === appt.id);
        if (created) {
          info = {
            ...info,
            instructorName: created.instructor?.name ?? null,
            vehicleName: created.vehicle?.name ?? null,
            vehicleColor: created.vehicle?.color ?? null,
            locationName: created.location?.name ?? info.locationName,
            licenseCategory: created.vehicle?.licenseCategory ?? info.licenseCategory,
          };
        }
      } catch {
        // il successo resta con i dati della risposta
      }
      await invalidateAfterBooking();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      setSuccess(info);
      setPhase('success');
    } catch (err) {
      // REG-784: crediti non bastano → il foglio dei crediti al posto di questo.
      const credits = lessonCreditsSheetParams(err);
      if (credits) {
        router.replace({ pathname: '/(tabs)/home/credits-needed', params: credits });
        return;
      }
      // Limite settimanale: riprovare non serve → Foglio di notizia al posto di questo.
      if (problemCode(err) === 'WEEKLY_LIMIT_REACHED') {
        replaceWithNews(router, fullWeekNews(null, new Date(slot.startsAt)), '/(tabs)/home/news');
        return;
      }
      showProblem(err);
    } finally {
      setBooking(false);
    }
  }, [studentId, selected, booking, activeDuration, load, student, user?.name, invalidateAfterBooking, router]);

  const locationMode = useMemo(() => slotLocationMode(days.flatMap((d) => d.slots)), [days]);
  const onSelect = useCallback((slot: AvailableSlot) => {
    Haptics.selectionAsync().catch(() => undefined);
    setSelected(slot);
  }, []);
  const selectedKey = selected ? slotKey(selected) : null;

  // ── Testata ──
  const title = windowMode ? 'Posti liberi a breve' : 'Posti liberi';
  const subtitle =
    phase === 'success'
      ? undefined
      : windowMode
        ? `Nelle prossime ${hours} ore · li prenoti tu`
        : `${longDate(`${dayParam}T12:00:00`)}${locationMode.mode === 'single' ? ` · ${locationMode.name}` : ''}`;

  const segmented =
    durations.length > 1 && phase !== 'success' ? (
      <View style={s.seg}>
        <Segmented
          options={durations.map((d) => ({ value: String(d), label: `${d} min` }))}
          value={String(activeDuration)}
          onChange={(v) => changeDuration(Number(v))}
          testID="last-minute-durations"
        />
      </View>
    ) : null;

  const ctaLabel = selected
    ? `Prenota ${dayWithNumber(selected.startsAt).toLowerCase()} alle ${hm(selected.startsAt)}`
    : 'Prenota';

  let cta: React.ReactNode = null;
  if (phase === 'list' || phase === 'loading') {
    cta = (
      <Button
        label={phase === 'loading' ? 'Prenota' : ctaLabel}
        onPress={book}
        busy={booking}
        disabled={phase !== 'list' || !selected}
        testID="last-minute-book"
      />
    );
  } else if (phase === 'success') {
    cta = <Button label="Fatto" onPress={() => router.back()} testID="last-minute-done" />;
  } else if (phase === 'error') {
    cta = (
      <Button
        label="Riprova"
        variant="secondary"
        onPress={() => {
          if (!studentId) return;
          setPhase('loading');
          void load(studentId, activeDuration);
        }}
      />
    );
  } else {
    cta = <Button label="Chiudi" variant="secondary" onPress={() => router.back()} />;
  }

  // Le parti sopra l'elenco cambiano in dissolvenza (la lista non ha `contentKey`).
  const header = (
    <Animated.View key={phase === 'loading' || phase === 'list' ? 'list' : phase} entering={SOFT_SWAP_IN}>
      {segmented}
      {phase === 'loading' ? (
        <Animated.View style={listFadeStyle}>
          <CascadeItem index={0} bones={<SkPickDay n={3} />} />
        </Animated.View>
      ) : null}
      {phase === 'empty' ? (
        <View style={s.emptyWrap}>
          <EmptyState
            icon={MORALE_ART.espresso}
            title="Nessun posto libero"
            text={windowMode ? `Nelle prossime ${hours} ore è tutto pieno. Ti avvisiamo noi se si libera qualcosa.` : 'Per questo giorno i posti sono già finiti.'}
          />
        </View>
      ) : null}
      {phase === 'error' ? (
        <View>
          <Text style={s.stateTitle}>Posti non caricati</Text>
          <Text style={s.stateTx}>Controlla la connessione e riprova.</Text>
        </View>
      ) : null}
      {phase === 'success' && success ? <SuccessBody info={success} /> : null}
    </Animated.View>
  );

  // Skeleton col sistema unico (piano 013): un giorno di ossi finché si carica, poi ogni giorno entra a cascata
  // coi suoi ossi alle stesse quote. Al cambio di durata `round` riparte SOLO se quei posti non sono in memoria.
  return (
    <Cascade pending={phase === 'loading'} round={phase === 'loading' ? `d${activeDuration}` : 'dati'}>
    <FormSheet
      title={phase === 'success' ? undefined : title}
      subtitle={subtitle}
      leading={phase === 'success' && success ? <SuccessCover licenseCategory={success.licenseCategory} vehicleColor={success.vehicleColor} /> : undefined}
      contentKey={phase === 'success' ? 'success' : 'list'}
      busy={booking}
      cta={cta}
      testID="last-minute-sheet"
      list={{
        data: phase === 'list' ? days : [],
        keyExtractor: (d: Day) => d.key,
        extraData: `${selectedKey}|${locationMode.mode}`,
        initialNumToRender: 4,
        renderItem: ({ item, index }: { item: Day; index: number }) => (
          <DaySection
            index={index}
            day={item}
            selectedKey={selectedKey}
            showLocation={locationMode.mode === 'multi'}
            disabled={booking}
            onSelect={onSelect}
            fadeStyle={listFadeStyle}
          />
        ),
      }}
    >
      {header}
    </FormSheet>
    </Cascade>
  );
}

const DaySection = memo(function DaySection({
  index,
  day,
  selectedKey,
  showLocation,
  disabled,
  onSelect,
  fadeStyle,
}: {
  index: number;
  day: Day;
  selectedKey: string | null;
  showLocation: boolean;
  disabled: boolean;
  onSelect: (slot: AvailableSlot) => void;
  /** Dissolvenza del cambio durata (thread della UI). */
  fadeStyle: React.ComponentProps<typeof Animated.View>['style'];
}) {
  return (
    <CascadeItem index={index + 1} bones={<SkPickDay n={day.slots.length} />}>
    <Animated.View style={fadeStyle} pointerEvents={disabled ? 'none' : 'auto'}>
      <Text style={s.dayH}>{day.label}</Text>
      {day.slots.map((slot) => {
        const minutes = Math.round((new Date(slot.endsAt).getTime() - new Date(slot.startsAt).getTime()) / 60_000);
        // L'API degli slot non dice istruttore e veicolo: sotto l'orario il luogo
        // (con più luoghi) oppure la durata.
        const sub = showLocation && slot.locationName ? slot.locationName : `${minutes} min`;
        return (
          <PickRow
            key={slotKey(slot)}
            label={`${hm(slot.startsAt)} – ${hm(slot.endsAt)}`}
            sub={sub}
            on={slotKey(slot) === selectedKey}
            onPress={() => onSelect(slot)}
            testID={`last-minute-slot-${slot.startsAt}`}
          />
        );
      })}
    </Animated.View>
    </CascadeItem>
  );
});

const s = StyleSheet.create({
  seg: { marginBottom: ab(4) },
  // Giorno come i titoli di gruppo nei fogli di Airbnb: 18/600.
  dayH: { ...V2_TYPE.headline, marginTop: ab(20), marginBottom: ab(4) },
  emptyWrap: { paddingTop: ab(4) },
  stateTitle: { ...V2_TYPE.headline, marginTop: ab(6) },
  stateTx: { ...V2_TYPE.callout, marginTop: ab(4) },
});
