import React, { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bookingFlowStore, type BookingFlowState } from '../../../src/stores/bookingFlowStore';
import {
  Button,
  CalendarWeekHeader,
  Checkbox,
  CloseX,
  EmptyState,
  Face,
  LineIcon,
  MonthsCalendar,
  PickRow,
  Segmented,
  isoDay,
} from '../../../src/components/v2';
import { MORALE_ART } from '../../../src/theme/moraleArt';
import { V2, V2_SHADOW, V2_TYPE, ab } from '../../../src/theme/v2';
import { V2_FONT } from '../../../src/theme/fonts';
import { useSession } from '../../../src/context/SessionContext';
import { useBookingOptions } from '../../../src/hooks/queries/useBookingOptions';
import { resolveStudentBookingPolicy } from '../../../src/utils/studentBookingPolicy';
import { fullWeekLine, fullWeekOf } from '../../../src/utils/weeklyLimit';
import { isSameSlot, slotKey, slotLocationMode } from '../../../src/utils/slotLocation';
import type { AvailableSlot } from '../../../src/types/regloApi';

/**
 * «Prenota una guida» come la ricerca di Airbnb (piano 004 fase 6, video di
 * Tiziano `prenotazione-airbnb`, misurato a 390 pt): la capsula della Home apre
 * un modale a tutto schermo in dissolvenza, la Home resta sfocata dietro.
 * Card bianche impilate, una per domanda: quella attiva aperta (titolo 25/600),
 * le altre righe riassuntive (etichetta grigia a sinistra, valore a destra) che
 * si riaprono al tocco. Quando? = calendario coi giorni con orari liberi in
 * verde scuro su lime tenue (come i «prezzi bassi»), spenti e barrati quelli
 * fuori finestra / senza disponibilità / in una settimana piena, scelto nel
 * tondo nero. Cosa? = tipo di guida (anche più d'uno) e durata. Con chi? =
 * istruttore, solo se l'autoscuola lo lascia scegliere. Piede sul fondo grigio:
 * «Ripristina» | «Avanti» nero, all'ultima domanda «Cancella tutto» | «Cerca
 * orari» lime. Gli orari arrivano nella stessa schermata come risultati (capsula
 * di riepilogo in alto con la freccia, poi Mattina / Pomeriggio / Sera); un
 * orario apre il riepilogo (`booking-review`, foglio) che conferma.
 * Regole, crediti, limite settimanale, luoghi e rifiuti restano quelli di
 * `AllievoHomeScreen` (stesso `bookingFlowStore`, stesse callback).
 */

type Step = 'when' | 'what' | 'who';
type SlotWithInstructor = AvailableSlot & { instructorName?: string | null };

const N = ReduceMotion.Never;
const FADE_IN = FadeIn.duration(220).easing(Easing.out(Easing.quad)).reduceMotion(N);
const FADE_OUT = FadeOut.duration(160).reduceMotion(N);

const LESSON_TYPES: Record<string, string> = {
  manovre: 'Manovre', urbano: 'Urbano', extraurbano: 'Extraurbano',
  notturna: 'Notturna', autostrada: 'Autostrada', guida: 'Guida',
};
const formatLessonType = (v: string | null | undefined) => LESSON_TYPES[(v ?? '').trim().toLowerCase()] ?? v ?? 'Guida';

const WEEK_SHORT = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const MONTH_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const WEEK_LONG = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const MONTH_LONG = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const shortDay = (d: Date) => `${WEEK_SHORT[d.getDay()]} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
const longDay = (d: Date) => `${WEEK_LONG[d.getDay()]} ${d.getDate()} ${MONTH_LONG[d.getMonth()]}`;
const hm = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const dateIso = (d: Date) => isoDay(d.getFullYear(), d.getMonth(), d.getDate());
const isoDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
/** Chiave dei set della home: `anno-mese0-giorno`. */
const homeKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

const ALL = '__all__';
const MAX_SEGMENTS = 4;
const PARTS = [
  { key: 'morning', title: 'Mattina', from: 0, until: 13 },
  { key: 'afternoon', title: 'Pomeriggio', from: 13, until: 19 },
  { key: 'evening', title: 'Sera', from: 19, until: 24 },
];

// Istruttori disponibili nel giorno scelto (date non ancora caricate = tutti).
const visibleInstructorsOf = (s: BookingFlowState) => {
  if (!s.canSelectInstructor || !s.instructors.length) return s.instructors;
  const key = dateIso(s.preferredDate);
  if (!(key in s.availabilityDates)) return s.instructors;
  const ids = s.instructorsByDate[key] ?? [];
  return s.instructors.filter((i) => ids.includes(i.id));
};

export default function BookingSearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const live = useSyncExternalStore(bookingFlowStore.subscribe, bookingFlowStore.get);
  // Alla chiusura il genitore svuota lo store mentre la schermata sfuma.
  const lastRef = useRef(live);
  if (live) lastRef.current = live;
  const data = live ?? lastRef.current;
  const [initial] = useState(() => bookingFlowStore.get());

  const { user } = useSession();
  const policy = resolveStudentBookingPolicy(useBookingOptions(user?.id ?? null).data);
  const lastMinute = !!policy && !policy.hold && policy.mode === 'exceptions' && policy.exceptions.lastMinute;
  const lastMinuteUntil = lastMinute && policy?.lastMinuteUntil ? new Date(policy.lastMinuteUntil) : null;

  const [step, setStep] = useState<Step>('when');

  // Gli orari arrivano qui (niente foglio «Orari liberi»); lo store si svuota
  // quando la ricerca si smonta (X, indietro di sistema, prenotazione fatta).
  useEffect(() => {
    bookingFlowStore.set({ inlineResults: true, step: 1 });
    return () => bookingFlowStore.clear();
  }, []);

  // Istruttore scelto non disponibile nel nuovo giorno → «Qualsiasi».
  useEffect(() => {
    const d = bookingFlowStore.get();
    if (!d || !d.canSelectInstructor || d.isLockedToInstructor || !d.selectedInstructorId) return;
    const ids = visibleInstructorsOf(d).map((i) => i.id);
    if (ids.length && !ids.includes(d.selectedInstructorId)) bookingFlowStore.set({ selectedInstructorId: null });
  }, [data?.preferredDate, data?.instructorsByDate, data?.availabilityDates, data?.selectedInstructorId]);

  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }, []);

  if (!data) return <View style={s.flex} />;

  const {
    preferredDate, durationMinutes, selectedLessonTypes, selectedInstructorId, loading,
    availableDurations, availableLessonTypes, canSelectLessonType, isLockedToInstructor,
    assignedInstructorName, unavailableDatesSet, weeklyLimit, availabilityDates, bookingMaxDate,
  } = data;
  const results = data.step === 2;

  // ── Quando ──
  const maxDate = lastMinuteUntil && lastMinuteUntil < bookingMaxDate ? lastMinuteUntil : bookingMaxDate;
  const dayOff = (d: Date) => !(d >= today && d <= maxDate) || unavailableDatesSet.has(homeKey(d)) || !!fullWeekOf(weeklyLimit ?? null, d);
  const weekFull = weeklyLimit ? fullWeekLine(weeklyLimit, preferredDate) : null;
  const dateOk = !dayOff(preferredDate);

  // ── Cosa ──
  const showTypes = canSelectLessonType && availableLessonTypes.length > 1;
  const showDurations = availableDurations.length > 1;
  const hasWhat = showTypes || showDurations;
  const allTypes = availableLessonTypes.length > 1 && availableLessonTypes.every((t) => selectedLessonTypes.includes(t));
  const typeValue = !canSelectLessonType ? null : allTypes ? 'Qualsiasi' : selectedLessonTypes.map(formatLessonType).join(', ') || 'Qualsiasi';
  const whatValue = [showTypes ? typeValue : null, `${durationMinutes} min`].filter(Boolean).join(' · ');

  // ── Con chi ──
  const visible = visibleInstructorsOf(data);
  const hasWho = !isLockedToInstructor && data.canSelectInstructor && visible.length > 1;
  const chosen = visible.find((i) => i.id === selectedInstructorId) ?? null;
  const whoValue = isLockedToInstructor && assignedInstructorName
    ? assignedInstructorName
    : chosen?.name ?? (visible.length === 1 ? visible[0].name : 'Qualsiasi');
  const showWhoRow = hasWho || (isLockedToInstructor && !!assignedInstructorName) || (data.canSelectInstructor && visible.length === 1);

  const order: Step[] = ['when', ...(hasWhat ? (['what'] as Step[]) : []), ...(hasWho ? (['who'] as Step[]) : [])];
  const isLast = order[order.length - 1] === step;
  const next = () => setStep(order[Math.min(order.indexOf(step) + 1, order.length - 1)]);

  const close = () => { router.back(); data.onClose(); };

  const reset = () => {
    if (!initial) return;
    if (step === 'when' || isLast) {
      bookingFlowStore.set({
        preferredDate: initial.preferredDate,
        ...(isLast ? {
          durationMinutes: initial.durationMinutes,
          selectedLessonTypes: initial.selectedLessonTypes,
          selectedInstructorId: initial.selectedInstructorId,
        } : {}),
      });
      if (isLast) setStep('when');
    } else if (step === 'what') {
      bookingFlowStore.set({ durationMinutes: initial.durationMinutes, selectedLessonTypes: initial.selectedLessonTypes });
    } else {
      bookingFlowStore.set({ selectedInstructorId: initial.selectedInstructorId });
    }
  };

  const search = () => {
    if (!dateOk || loading) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    data.onSearchSlots();
  };

  const backToSearch = (to: Step = 'when') => {
    bookingFlowStore.set({ step: 1, slots: [], selectedSlot: null });
    setStep(to);
  };

  return (
    <View style={s.flex} testID="booking-search">
      <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, s.veil]} />

      {results ? (
        <Results
          key="results"
          data={data}
          top={insets.top}
          bottom={insets.bottom}
          summaryTop={shortDay(preferredDate)}
          summaryBottom={[whatValue, showWhoRow && whoValue !== 'Qualsiasi' ? whoValue : null].filter(Boolean).join(' · ')}
          onBack={() => backToSearch()}
          onClose={close}
          onPick={(slot) => {
            Haptics.selectionAsync().catch(() => undefined);
            bookingFlowStore.set({ selectedSlot: slot });
            router.push('/(tabs)/home/booking-review');
          }}
        />
      ) : (
        <Animated.View key="search" entering={FADE_IN} exiting={FADE_OUT} style={[s.flex, { paddingTop: insets.top }]}>
          <View style={s.top}>
            <Text style={s.topTitle} accessibilityRole="header">Prenota una guida</Text>
            <CloseX onPress={close} style={s.x} testID="booking-search-close" />
          </View>
          {lastMinute ? (
            <Text style={s.lastMinute}>{`Puoi prenotare tu solo le guide entro ${policy!.exceptions.lastMinuteHours} ore`}</Text>
          ) : null}

          <View style={s.stack}>
            {step === 'when' ? (
              <Animated.View key="when" entering={FADE_IN} style={[s.card, s.cardOpen]} testID="booking-search-when">
                <WhenCard
                  data={data}
                  dayOff={dayOff}
                  weekFull={weekFull}
                  dateOk={dateOk}
                  availabilityDates={availabilityDates}
                />
              </Animated.View>
            ) : (
              <SummaryRow label="Quando" value={shortDay(preferredDate)} onPress={() => setStep('when')} testID="booking-search-when-row" />
            )}

            {hasWhat ? (
              step === 'what' ? (
                <Animated.View key="what" entering={FADE_IN} style={[s.card, s.cardHug]} testID="booking-search-what">
                  <WhatCard
                    showTypes={showTypes}
                    types={availableLessonTypes}
                    selectedTypes={selectedLessonTypes}
                    durations={availableDurations}
                    duration={durationMinutes}
                  />
                </Animated.View>
              ) : (
                <SummaryRow label="Cosa" value={whatValue} onPress={() => setStep('what')} testID="booking-search-what-row" />
              )
            ) : null}

            {hasWho ? (
              step === 'who' ? (
                <Animated.View key="who" entering={FADE_IN} style={[s.card, s.cardHug]} testID="booking-search-who">
                  <WhoCard instructors={visible} selected={selectedInstructorId} />
                </Animated.View>
              ) : (
                <SummaryRow label="Con chi" value={whoValue} onPress={() => setStep('who')} testID="booking-search-who-row" />
              )
            ) : showWhoRow ? (
              <SummaryRow label="Con chi" value={whoValue} />
            ) : null}
          </View>

          <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, ab(16)) }]}>
            <Pressable onPress={reset} hitSlop={12} style={({ pressed }) => pressed && s.pressed} testID="booking-search-reset">
              <Text style={s.reset}>{isLast ? 'Cancella tutto' : 'Ripristina'}</Text>
            </Pressable>
            {isLast ? (
              <Button
                variant="brand"
                label="Cerca orari"
                leading={<Ionicons name="search" size={ab(16)} color={V2.onLime} />}
                onPress={search}
                busy={loading}
                disabled={!dateOk}
                style={s.footBtn}
                testID="booking-search-go"
              />
            ) : (
              <Button
                label="Avanti"
                onPress={next}
                disabled={step === 'when' && !dateOk}
                style={s.footBtn}
                testID="booking-search-next"
              />
            )}
          </View>
        </Animated.View>
      )}
    </View>
  );
}

/** Domanda chiusa: «Quando» grigio a sinistra, valore a destra (Airbnb «Dove · Gioia, Milano»). */
function SummaryRow({ label, value, onPress, testID }: { label: string; value: string; onPress?: () => void; testID?: string }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [s.card, s.row, pressed && s.rowPressed]}
      accessibilityRole={onPress ? 'button' : undefined}
      testID={testID}
    >
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={s.rowValue} numberOfLines={1}>{value}</Text>
    </Pressable>
  );
}

function WhenCard({
  data, dayOff, weekFull, dateOk, availabilityDates,
}: {
  data: BookingFlowState;
  dayOff: (d: Date) => boolean;
  weekFull: string | null;
  dateOk: boolean;
  availabilityDates: Record<string, boolean>;
}) {
  const scrollRef = useRef<ScrollView>(null);
  const scrolled = useRef(false);
  const months = data.calendarMonths;
  const from = useMemo(
    () => (months?.length ? new Date(months[0].year, months[0].month, 1) : new Date()),
    [months],
  );
  const marked = useMemo(() => {
    const out = new Set<string>();
    data.bookedDatesSet?.forEach((k) => {
      const [y, m, d] = k.split('-').map(Number);
      out.add(isoDay(y, m, d));
    });
    return out;
  }, [data.bookedDatesSet]);
  const tone = useCallback((iso: string) => (availabilityDates[iso] ? 'good' as const : null), [availabilityDates]);
  const note = weekFull ?? (!dateOk ? 'In verde i giorni con orari liberi.' : null);
  return (
    <>
      <View style={s.cardHead}>
        <Text style={s.cardTitle} accessibilityRole="header">Quando?</Text>
        <Text style={s.cardSub}>{longDay(data.preferredDate)}</Text>
        {note ? <Text style={s.cardNote} testID="booking-search-note">{note}</Text> : null}
        <CalendarWeekHeader style={s.week} />
      </View>
      <ScrollView ref={scrollRef} style={s.flex} contentContainerStyle={s.calPad} showsVerticalScrollIndicator={false}>
        <MonthsCalendar
          from={from}
          count={months?.length ?? 2}
          selection={{ kind: 'single', value: dateIso(data.preferredDate) }}
          onPress={(d) => {
            Haptics.selectionAsync().catch(() => undefined);
            bookingFlowStore.set({ preferredDate: isoDate(d) });
          }}
          isDisabled={(d) => dayOff(isoDate(d))}
          tone={tone}
          marked={marked}
          onMeasureSelected={(y) => {
            if (scrolled.current) return;
            scrolled.current = true;
            if (y > ab(260)) scrollRef.current?.scrollTo({ y: y - ab(160), animated: false });
          }}
          testID="booking-search-calendar"
        />
      </ScrollView>
    </>
  );
}

function WhatCard({
  showTypes, types, selectedTypes, durations, duration,
}: {
  showTypes: boolean;
  types: string[];
  selectedTypes: string[];
  durations: number[];
  duration: number;
}) {
  const toggleType = (t: string) => {
    Haptics.selectionAsync().catch(() => undefined);
    const on = selectedTypes.includes(t);
    // Almeno un tipo resta scelto.
    if (on && selectedTypes.length === 1) return;
    bookingFlowStore.set({ selectedLessonTypes: on ? selectedTypes.filter((x) => x !== t) : [...selectedTypes, t] });
  };
  const segmented = durations.length > 1 && durations.length <= MAX_SEGMENTS;
  return (
    <ScrollView style={s.hug} contentContainerStyle={s.cardBody} showsVerticalScrollIndicator={false} bounces={false}>
      <Text style={s.cardTitle} accessibilityRole="header">Cosa?</Text>
      {showTypes ? (
        <View style={s.block}>
          <Text style={s.blockTitle}>Tipo di guida</Text>
          <Text style={s.blockSub}>Puoi sceglierne più di uno.</Text>
          {types.map((t) => (
            <PickRow
              key={t}
              label={formatLessonType(t)}
              trailing={<Checkbox on={selectedTypes.includes(t)} />}
              onPress={() => toggleType(t)}
              testID={`booking-search-type-${t}`}
            />
          ))}
        </View>
      ) : null}
      {durations.length > 1 ? (
        <View style={s.block}>
          <Text style={[s.blockTitle, s.blockTitleGap]}>Durata</Text>
          {segmented ? (
            <Segmented
              options={durations.map((d) => ({ value: String(d), label: `${d} min`, testID: `booking-duration-${d}` }))}
              value={String(duration)}
              onChange={(v) => bookingFlowStore.set({ durationMinutes: Number(v) })}
              testID="booking-search-duration"
            />
          ) : (
            durations.map((d) => (
              <PickRow
                key={d}
                label={`${d} min`}
                on={d === duration}
                onPress={() => bookingFlowStore.set({ durationMinutes: d })}
                testID={`booking-duration-${d}`}
              />
            ))
          )}
        </View>
      ) : null}
    </ScrollView>
  );
}

function WhoCard({ instructors, selected }: { instructors: BookingFlowState['instructors']; selected: string | null }) {
  const pick = (id: string | null) => {
    Haptics.selectionAsync().catch(() => undefined);
    bookingFlowStore.set({ selectedInstructorId: id });
  };
  return (
    <ScrollView style={s.hug} contentContainerStyle={s.cardBody} showsVerticalScrollIndicator={false} bounces={false}>
      <Text style={s.cardTitle} accessibilityRole="header">Con chi?</Text>
      <Text style={[s.blockSub, s.whoSub]}>Solo gli istruttori liberi quel giorno.</Text>
      <PickRow
        label="Qualsiasi"
        sub="Il primo istruttore libero"
        leading={<View style={s.anyFace}><LineIcon name="people" size={ab(22)} /></View>}
        on={!selected}
        onPress={() => pick(null)}
        testID={`booking-search-instructor-${ALL}`}
      />
      {instructors.map((i) => (
        <PickRow
          key={i.id}
          label={i.name}
          leading={<Face userId={i.userId ?? null} name={i.name} size={ab(44)} />}
          on={selected === i.id}
          onPress={() => pick(i.id)}
          testID={`booking-search-instructor-${i.id}`}
        />
      ))}
    </ScrollView>
  );
}

/**
 * Risultati (Airbnb: capsula «Gioia: alloggi / 25–26 dic · 2 ospiti» con la
 * freccia a sinistra, poi l'elenco). Tocco su un orario = riepilogo (foglio).
 */
const Results = memo(function Results({
  data, top, bottom, summaryTop, summaryBottom, onBack, onClose, onPick,
}: {
  data: BookingFlowState;
  top: number;
  bottom: number;
  summaryTop: string;
  summaryBottom: string;
  onBack: () => void;
  onClose: () => void;
  onPick: (slot: SlotWithInstructor) => void;
}) {
  const slots = data.slots as SlotWithInstructor[];
  const loc = useMemo(() => slotLocationMode(slots), [slots]);
  const groups = useMemo(
    () => PARTS.map((p) => ({
      ...p,
      slots: slots.filter((sl) => { const h = new Date(sl.startsAt).getHours(); return h >= p.from && h < p.until; }),
    })).filter((g) => g.slots.length),
    [slots],
  );
  const count = slots.length;
  return (
    <Animated.View entering={FADE_IN} exiting={FADE_OUT} style={[s.flex, s.resultsBg]} testID="booking-search-results">
      <View style={[s.resultsTop, { paddingTop: top + ab(8) }]}>
        <Pressable onPress={onBack} hitSlop={8} style={({ pressed }) => [s.backBtn, pressed && s.pressed]} accessibilityLabel="Cambia ricerca" testID="booking-search-back">
          <Ionicons name="arrow-back" size={ab(20)} color={V2.ink} />
        </Pressable>
        <Pressable onPress={onBack} style={({ pressed }) => [s.capsule, pressed && s.rowPressed]} accessibilityRole="button" testID="booking-search-summary">
          <Text style={s.capsuleTop} numberOfLines={1}>{summaryTop}</Text>
          <Text style={s.capsuleBottom} numberOfLines={1}>{summaryBottom}</Text>
        </Pressable>
        <CloseX onPress={onClose} testID="booking-search-results-close" />
      </View>
      <ScrollView contentContainerStyle={[s.resultsBody, { paddingBottom: bottom + ab(32) }]} showsVerticalScrollIndicator={false}>
        {count === 0 ? (
          <EmptyState
            icon={MORALE_ART.espresso}
            title="Nessun orario libero"
            text="Per questo giorno non ci sono guide libere. Prova un altro giorno."
            action={<Button variant="secondary" size="medium" label="Cambia giorno" onPress={onBack} />}
            testID="booking-slots-empty"
          />
        ) : (
          <>
            <Text style={s.resultsCount}>
              {[count === 1 ? '1 orario libero' : `${count} orari liberi`, loc.mode === 'single' ? loc.name : null].filter(Boolean).join(' · ')}
            </Text>
            {groups.map((g) => (
              <View key={g.key} style={s.group}>
                <Text style={s.groupTitle} accessibilityRole="header">{g.title}</Text>
                {g.slots.map((slot) => (
                  <PickRow
                    key={slotKey(slot)}
                    label={`${hm(slot.startsAt)} – ${hm(slot.endsAt)}`}
                    sub={[slot.instructorName, loc.mode === 'multi' ? slot.locationName : null].filter(Boolean).join(' · ') || null}
                    on={isSameSlot(data.selectedSlot, slot)}
                    trailing={<Ionicons name="chevron-forward" size={ab(16)} color={V2.ink3} />}
                    onPress={() => onPick(slot)}
                    testID={`booking-slot-${hm(slot.startsAt)}`}
                  />
                ))}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </Animated.View>
  );
});

const PAD = ab(24);
const s = StyleSheet.create({
  flex: { flex: 1 },
  veil: { backgroundColor: 'rgba(247,247,247,0.78)' },
  pressed: { opacity: 0.55 },
  top: { height: ab(56), alignItems: 'center', justifyContent: 'center' },
  topTitle: { ...V2_TYPE.subhead },
  x: { position: 'absolute', right: ab(14), top: ab(6) },
  lastMinute: { ...V2_TYPE.meta, textAlign: 'center', marginTop: -ab(6), marginBottom: ab(8), paddingHorizontal: PAD },
  stack: { flex: 1, paddingHorizontal: ab(12), gap: ab(12), paddingTop: ab(4) },
  card: { backgroundColor: V2.bg, borderRadius: ab(24), ...V2_SHADOW.card },
  cardOpen: { flex: 1, overflow: 'hidden' },
  // Cosa? / Con chi?: la card abbraccia il contenuto (Airbnb «Chi?»), scorre solo se non ci sta.
  cardHug: { flexShrink: 1, overflow: 'hidden' },
  hug: { flexGrow: 0 },
  row: { height: ab(58), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: ab(20), gap: ab(16) },
  rowPressed: { opacity: 0.7 },
  rowLabel: { fontFamily: V2_FONT.regular, fontSize: ab(15), lineHeight: ab(20), color: V2.ink2 },
  rowValue: { fontFamily: V2_FONT.medium, fontSize: ab(15), lineHeight: ab(20), color: V2.ink, flexShrink: 1, textAlign: 'right' },
  cardHead: { paddingHorizontal: PAD, paddingTop: PAD },
  cardBody: { paddingHorizontal: PAD, paddingTop: PAD, paddingBottom: PAD },
  cardTitle: { fontFamily: V2_FONT.semibold, fontSize: ab(26), lineHeight: ab(32), letterSpacing: -0.6, color: V2.ink },
  cardSub: { ...V2_TYPE.meta, marginTop: ab(4) },
  cardNote: { ...V2_TYPE.meta, color: V2.ink, marginTop: ab(10) },
  week: { marginTop: ab(18) },
  calPad: { paddingHorizontal: PAD, paddingBottom: PAD },
  block: { marginTop: ab(24) },
  blockTitle: { ...V2_TYPE.sectionTitle },
  blockTitleGap: { marginBottom: ab(14) },
  blockSub: { ...V2_TYPE.meta, marginTop: ab(2), marginBottom: ab(4) },
  whoSub: { marginTop: ab(4), marginBottom: ab(8) },
  anyFace: { width: ab(44), height: ab(44), borderRadius: ab(22), backgroundColor: V2.fill, alignItems: 'center', justifyContent: 'center' },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: PAD, paddingTop: ab(14) },
  reset: { ...V2_TYPE.button },
  footBtn: { minWidth: ab(130) },
  resultsBg: { backgroundColor: V2.bg },
  resultsTop: { flexDirection: 'row', alignItems: 'center', gap: ab(8), paddingHorizontal: ab(12), paddingBottom: ab(12), borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: V2.line },
  backBtn: { width: ab(40), height: ab(40), alignItems: 'center', justifyContent: 'center' },
  capsule: { flex: 1, height: ab(54), borderRadius: ab(27), backgroundColor: V2.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: ab(16), ...V2_SHADOW.float },
  capsuleTop: { fontFamily: V2_FONT.semibold, fontSize: ab(14), lineHeight: ab(18), color: V2.ink },
  capsuleBottom: { fontFamily: V2_FONT.regular, fontSize: ab(12), lineHeight: ab(16), color: V2.ink2 },
  resultsBody: { paddingHorizontal: PAD, paddingTop: ab(20) },
  resultsCount: { ...V2_TYPE.meta },
  group: { marginTop: ab(20) },
  groupTitle: { ...V2_TYPE.sectionTitle, marginBottom: ab(4) },
});
