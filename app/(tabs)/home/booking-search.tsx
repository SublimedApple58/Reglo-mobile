import React, { memo, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  ReduceMotion,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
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
  CALENDAR_ROW,
} from '../../../src/components/v2';
import { MORALE_ART } from '../../../src/theme/moraleArt';
import { V2, V2_SHADOW, V2_TYPE, ab } from '../../../src/theme/v2';
import { V2_FONT } from '../../../src/theme/fonts';
import { useSession } from '../../../src/context/SessionContext';
import { takeBookingOrigin } from '../../../src/flow/bookingOrigin';
import { useBookingOptions } from '../../../src/hooks/queries/useBookingOptions';
import { resolveStudentBookingPolicy } from '../../../src/utils/studentBookingPolicy';
import { fullWeekOf } from '../../../src/utils/weeklyLimit';
import { isSameSlot, slotKey, slotLocationMode } from '../../../src/utils/slotLocation';
import type { AvailableSlot } from '../../../src/types/regloApi';

/**
 * «Prenota una guida» come la ricerca di Airbnb (piano 004 fase 6, video di
 * Tiziano `prenotazione-airbnb`, misurato a 390 pt).
 *
 * Movimento (14/12/2026, fotogrammi del video a 30 fps): la capsula della Home
 * si INGRANDISCE nella card «Quando?» (zoom continuo, la Home si sfoca dietro) e
 * le righe sotto arrivano in cascata con lei; niente dissolvenza a tutto schermo.
 * Fra una domanda e l'altra le card restano montate: quella che si chiude si
 * rimpicciolisce nella sua riga (etichetta a sinistra, valore a destra) e quella
 * dopo si allarga al suo posto, anche all'indietro toccando una riga. Si anima
 * l'altezza (Reanimated, thread UI); il contenuto entra ed esce in dissolvenza
 * veloce dentro la card. Chiudere rifà lo zoom al contrario verso la capsula.
 * Card bianche impilate, una per domanda: quella attiva aperta (titolo 25/600),
 * le altre righe riassuntive (etichetta grigia a sinistra, valore a destra) che
 * si riaprono al tocco. Quando? = calendario coi giorni con orari liberi in
 * verde scuro su lime tenue (come i «prezzi bassi»), spenti e barrati quelli
 * fuori finestra / senza disponibilità / in una settimana piena, scelto nel
 * tondo nero. Niente sottotitoli sotto i titoli degli step (14/12/2026). Dal 14/12/2026 niente tondo verde sui giorni liberi (Tiziano: è
 * inutile): liberi in nero normale, gli altri barrati, il giorno scelto nero pieno. Cosa? = tipo di guida (anche più d'uno) e durata. Con chi? =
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

// Morbido, senza rimbalzo (come Airbnb): parte deciso e si posa piano.
const EASE = Easing.bezier(0.2, 0, 0, 1);
const OPEN_MS = 300;
const MOVE = { duration: 280, easing: EASE, reduceMotion: N };
// Il contenuto dentro la card: esce subito, entra quando la card ha quasi finito di allargarsi.
const OUT = { duration: 90, easing: Easing.out(Easing.quad), reduceMotion: N };
const IN = { duration: 170, easing: Easing.out(Easing.quad), reduceMotion: N };

// Righello sul riferimento Airbnb (iPhone 390×844, 14/12/2026): righe chiuse 60, 16 fra le card, margini 12,
// card aperta che finisce 16 sopra i pulsanti; pulsanti alti 48 che finiscono 50 sopra il fondo (34 + 16).
const ROW_H = ab(60);
const GAP = ab(16);
const SIDE = ab(12);
const RADIUS = ab(24);
// Numeri già calcolati: dentro i worklet (thread UI) `ab()` non si può chiamare.
const LIFT = ab(16);
const CASCADE = ab(10);
// Quanto vuole «Quando?» per stare comodo (titolo, iniziali, il mese intero e l'inizio del successivo, ~ la
// card di Airbnb): se non ci sta, le domande dopo si nascondono finché non si richiude (Airbnb toglie «Chi?»
// con il calendario aperto). Su iPhone 17 Pro: con tre card «Quando?» avrebbe ~510 pt → «Con chi» si nasconde.
// «Quando?» a riposo mostra UN mese, come Airbnb (Tiziano 14/12/2026): la card è alta quanto la sua testa
// (titolo e iniziali, misurata), lo spazio sotto le iniziali, il mese corrente (titolo + righe, 5 o 6) e sotto
// l'ultima riga lo stesso bianco di Airbnb: 55 pt dal centro dell'ultima riga alla barra in fondo, meno mezza
// riga = 32. Il mese dopo comincia 40 pt sotto l'ultima riga: arriva solo scorrendo.
const CAL_CLIP = ab(8);
// Righello su `airbnb-quando-3.jpg` (a riposo, 390 pt): iniziali → «dicembre 2026» 46,5 fra i centri; sotto
// l'ultima riga 46 dal centro alla barra in fondo, meno mezza riga = 23. (Il riferimento precedente era
// scorso di 9 pt: dava 38 e 32.) 12 (mezze iniziali) + 8 (ritaglio) + 15,5 + 12 (mezzo mese) ≈ 46,5 a schermo.
const CAL_BOTTOM = ab(23);
const SEARCH_FIRST_MONTH_TOP = ab(15.5);
/** Righe (settimane, da lunedì) del mese di `d`. */
const weeksOf = (d: Date) => {
  const offset = (new Date(d.getFullYear(), d.getMonth(), 1).getDay() + 6) % 7;
  const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return Math.ceil((offset + days) / 7);
};
/** Area visibile del calendario a riposo: il primo mese intero (il contenuto risale degli 8 del ritaglio). */
const LABEL_REST = 24 + ab(6); // riga del nome del mese + spazio sotto (come `MonthsCalendar`)
const calendarViewport = (first: Date) => SEARCH_FIRST_MONTH_TOP + LABEL_REST + weeksOf(first) * CALENDAR_ROW + CAL_BOTTOM;
// Testa della card prima della misura (24 + titolo 34 + 18 + iniziali 24).
const WHEN_HEAD_GUESS = ab(24) + ab(34) + ab(10.5) + 24;
const STEP_INDEX: Record<Step | 'whoStatic', number> = { when: 0, what: 1, who: 2, whoStatic: 2 };

/** La card mentre si apre: dalla capsula (coordinate della pila) al suo posto. */
type Origin = { x: number; y: number; width: number; height: number; label: string | null };

const LESSON_TYPES: Record<string, string> = {
  manovre: 'Manovre', urbano: 'Urbano', extraurbano: 'Extraurbano',
  notturna: 'Notturna', autostrada: 'Autostrada', guida: 'Guida',
};
const formatLessonType = (v: string | null | undefined) => LESSON_TYPES[(v ?? '').trim().toLowerCase()] ?? v ?? 'Guida';

const WEEK_SHORT = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const MONTH_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const shortDay = (d: Date) => `${WEEK_SHORT[d.getDay()]} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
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

  // ── Movimento ──
  // `open`: 0 = la capsula della Home, 1 = la ricerca aperta (zoom, sfocatura, cascata).
  const open = useSharedValue(0);
  // Altezza e dissolvenze di ogni card (Quando, Cosa, Con chi): restano montate.
  const h0 = useSharedValue(0);
  const h1 = useSharedValue(0);
  const h2 = useSharedValue(0);
  const c0 = useSharedValue(0);
  const c1 = useSharedValue(0);
  const c2 = useSharedValue(0);
  const r0 = useSharedValue(1);
  const r1 = useSharedValue(1);
  const r2 = useSharedValue(1);
  const v0 = useSharedValue(1);
  const v1 = useSharedValue(1);
  const v2 = useSharedValue(1);
  const vis = [v0, v1, v2];
  const hs = [h0, h1, h2];
  const contentO = [c0, c1, c2];
  const rowO = [r0, r1, r2];
  const { width: winW } = useWindowDimensions();
  const cardW = winW - SIDE * 2;
  const [home] = useState(() => takeBookingOrigin());
  const [frame, setFrame] = useState<{ x: number; y: number; h: number } | null>(null);
  const [natural, setNatural] = useState<[number, number, number]>([0, 0, 0]);
  const [whenHead, setWhenHead] = useState(0);
  const firstLayout = useRef(true);
  const opened = useRef(false);
  const closing = useRef(false);
  const stackRef = useRef<View>(null);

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
    assignedInstructorName, unavailableDatesSet, weeklyLimit, bookingMaxDate,
  } = data;
  const results = data.step === 2;

  // ── Quando ──
  const maxDate = lastMinuteUntil && lastMinuteUntil < bookingMaxDate ? lastMinuteUntil : bookingMaxDate;
  const dayOff = (d: Date) => !(d >= today && d <= maxDate) || unavailableDatesSet.has(homeKey(d)) || !!fullWeekOf(weeklyLimit ?? null, d);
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

  // Chiudere = lo zoom al contrario verso la capsula, poi via (la rotta non ha animazione sua).
  const finishClose = () => { router.back(); data.onClose(); };
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    open.value = withTiming(0, { duration: 260, easing: EASE, reduceMotion: N }, (done) => {
      if (done) runOnJS(finishClose)();
    });
  };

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

  // Le card della pila, nell'ordine; «Con chi» senza scelta resta una riga ferma.
  const cards: { key: Step | 'whoStatic'; label: string; value: string }[] = [
    { key: 'when', label: 'Quando', value: shortDay(preferredDate) },
    ...(hasWhat ? [{ key: 'what' as const, label: 'Cosa', value: whatValue }] : []),
    ...(hasWho
      ? [{ key: 'who' as const, label: 'Con chi', value: whoValue }]
      : showWhoRow
        ? [{ key: 'whoStatic' as const, label: 'Con chi', value: whoValue }]
        : []),
  ];
  const present = cards.map((c) => STEP_INDEX[c.key]);
  // Spazio della card aperta con `n` card visibili: la pila meno le righe chiuse.
  const availFor = (n: number) => (frame ? Math.max(ROW_H, frame.h - (n - 1) * (ROW_H + GAP)) : 0);
  // Le domande dopo quella aperta che non ci stanno si nascondono (dall'ultima), così il piede resta su.
  const openK = cards.findIndex((c) => c.key === step);
  const firstMonth = data.calendarMonths?.length
    ? new Date(data.calendarMonths[0].year, data.calendarMonths[0].month, 1)
    : new Date();
  const whenWant = (whenHead || WHEN_HEAD_GUESS) + CAL_CLIP + calendarViewport(firstMonth);
  const want = step === 'when' ? whenWant : natural[STEP_INDEX[step]] || 0;
  let shown = cards.length;
  while (frame && shown - 1 > openK && availFor(shown) < want) shown -= 1;
  const avail = availFor(shown);
  const openH = (k: Step | 'whoStatic') =>
    k === 'when' ? Math.min(whenWant, avail) : k === 'whoStatic' ? ROW_H : Math.min(natural[STEP_INDEX[k]] || avail, avail);

  return (
    <View style={s.flex} testID="booking-search">
      <Backdrop open={open} />

      {results ? (
        <Fade open={open}>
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
        </Fade>
      ) : (
        <View key="search" style={[s.flex, { paddingTop: insets.top }]}>
          <Chrome open={open}>
            <View style={s.top}>
              <Text style={s.topTitle} accessibilityRole="header">Prenota una guida</Text>
              <CloseX onPress={close} style={s.x} testID="booking-search-close" />
            </View>
            {lastMinute ? (
              <Text style={s.lastMinute}>{`Puoi prenotare tu solo le guide entro ${policy!.exceptions.lastMinuteHours} ore`}</Text>
            ) : null}
          </Chrome>

          <View style={s.stack}>
            <View
              ref={stackRef}
              style={s.flex}
              onLayout={(e) => {
                const hgt = e.nativeEvent.layout.height;
                stackRef.current?.measureInWindow((x, y) => setFrame({ x, y, h: hgt }));
              }}
            >
              {frame
                ? cards.map((c, k) => {
                    const i = STEP_INDEX[c.key];
                    const expanded = c.key === step;
                    return (
                      <StepCard
                        key={c.key}
                        k={k}
                        i={i}
                        present={present}
                        hs={hs}
                        vis={vis[i]}
                        hidden={k >= shown}
                        open={open}
                        contentO={contentO[i]}
                        rowO={rowO[i]}
                        width={cardW}
                        origin={k === 0 ? originIn(home, frame, cardW) : null}
                        layerH={openH(c.key)}
                        expanded={expanded}
                        label={c.label}
                        value={c.value}
                        onPressRow={c.key === 'whoStatic' || expanded ? undefined : () => setStep(c.key as Step)}
                        testID={`booking-search-${c.key}`}
                      >
                        {c.key === 'when' ? (
                          <WhenCard
                            data={data}
                            dayOff={dayOff}
                            viewport={Math.min(whenWant, avail) - (whenHead || WHEN_HEAD_GUESS) - CAL_CLIP}
                            onHead={(hgt) => setWhenHead((v) => (Math.abs(v - hgt) < 0.5 ? v : hgt))}
                          />
                        ) : c.key === 'what' ? (
                          <WhatCard
                            showTypes={showTypes}
                            types={availableLessonTypes}
                            selectedTypes={selectedLessonTypes}
                            durations={availableDurations}
                            duration={durationMinutes}
                            onNatural={(hgt) => setNatural((n) => (n[1] === hgt ? n : [n[0], hgt, n[2]]))}
                          />
                        ) : c.key === 'who' ? (
                          <WhoCard
                            instructors={visible}
                            selected={selectedInstructorId}
                            onNatural={(hgt) => setNatural((n) => (n[2] === hgt ? n : [n[0], n[1], hgt]))}
                          />
                        ) : null}
                      </StepCard>
                    );
                  })
                : null}
              {frame ? (
                <Motion
                  cards={cards.map((c, k) => ({
                    i: STEP_INDEX[c.key],
                    h: c.key === step ? openH(c.key) : ROW_H,
                    on: c.key === step,
                    shown: k < shown,
                  }))}
                  hs={hs}
                  vis={vis}
                  contentO={contentO}
                  rowO={rowO}
                  first={firstLayout}
                  onReady={() => {
                    if (opened.current) return;
                    opened.current = true;
                    open.value = withTiming(1, { duration: OPEN_MS, easing: EASE, reduceMotion: N });
                  }}
                />
              ) : null}
            </View>
          </View>

          <Chrome open={open} lift>
            <View style={[s.foot, { paddingBottom: insets.bottom + ab(16) }]}>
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
          </Chrome>
        </View>
      )}
    </View>
  );
}

/** La capsula della Home nelle coordinate della pila; senza capsula, una capsula finta in cima alla pila. */
function originIn(home: ReturnType<typeof takeBookingOrigin>, frame: { x: number; y: number }, cardW: number): Origin {
  if (home) return { x: home.x - frame.x, y: home.y - frame.y, width: home.width, height: home.height, label: home.label };
  return { x: ab(16), y: -ab(8), width: cardW - ab(32), height: ab(54), label: null };
}

/**
 * Applica le altezze e le dissolvenze quando cambia la domanda aperta: la prima
 * volta di colpo (poi parte lo zoom d'apertura), dopo animate.
 */
function Motion({
  cards, hs, vis, contentO, rowO, first, onReady,
}: {
  cards: { i: number; h: number; on: boolean; shown: boolean }[];
  hs: SharedValue<number>[];
  vis: SharedValue<number>[];
  contentO: SharedValue<number>[];
  rowO: SharedValue<number>[];
  first: React.MutableRefObject<boolean>;
  onReady: () => void;
}) {
  const sig = cards.map((c) => `${c.i}:${Math.round(c.h)}:${c.on ? 1 : 0}:${c.shown ? 1 : 0}`).join('|');
  useEffect(() => {
    const now = first.current;
    first.current = false;
    cards.forEach(({ i, h, on, shown }) => {
      if (now) {
        vis[i].value = shown ? 1 : 0;
        hs[i].value = h;
        contentO[i].value = on ? 1 : 0;
        rowO[i].value = on ? 0 : 1;
        return;
      }
      hs[i].value = withTiming(h, MOVE);
      // Nascosta: se ne va subito mentre l'altra si allarga; ricompare quando lo spazio si è liberato.
      vis[i].value = shown ? withDelay(120, withTiming(1, { ...MOVE, duration: 180 })) : withTiming(0, { ...MOVE, duration: 160 });
      if (on) {
        rowO[i].value = withTiming(0, OUT);
        contentO[i].value = withDelay(110, withTiming(1, IN));
      } else {
        contentO[i].value = withTiming(0, OUT);
        rowO[i].value = withDelay(150, withTiming(1, IN));
      }
    });
    if (now) onReady();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  return null;
}

/** Home sfocata dietro: entra con lo zoom. */
function Backdrop({ open }: { open: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: interpolate(open.value, [0, 0.6], [0, 1], 'clamp') }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, s.veil]} />
    </Animated.View>
  );
}

/** Titolo in alto e piede: arrivano quando la card ha quasi finito di allargarsi. */
function Chrome({ open, lift, children }: { open: SharedValue<number>; lift?: boolean; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(open.value, [0.45, 1], [0, 1], 'clamp'),
    transform: [{ translateY: lift ? interpolate(open.value, [0, 1], [LIFT, 0], 'clamp') : 0 }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** Gli orari: entrano in dissolvenza (sono un'altra pagina) e se ne vanno con la ricerca. */
function Fade({ open, children }: { open: SharedValue<number>; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({ opacity: open.value }));
  return <Animated.View style={[s.flex, style]}>{children}</Animated.View>;
}

/**
 * Una card della pila. Resta montata: si anima solo l'altezza (e, la prima,
 * lo zoom dalla capsula). Dentro due strati fermi: il contenuto aperto, alto
 * quanto serve, e la riga chiusa; si scambiano in dissolvenza veloce.
 */
function StepCard({
  k, i, present, hs, vis, hidden, open, contentO, rowO, width, origin, layerH, expanded, label, value, onPressRow, testID, children,
}: {
  k: number;
  i: number;
  present: number[];
  hs: SharedValue<number>[];
  vis: SharedValue<number>;
  hidden: boolean;
  open: SharedValue<number>;
  contentO: SharedValue<number>;
  rowO: SharedValue<number>;
  width: number;
  origin: Origin | null;
  layerH: number;
  expanded: boolean;
  label: string;
  value: string;
  onPressRow?: () => void;
  testID?: string;
  children?: React.ReactNode;
}) {
  const first = present[0];
  const o0 = origin;
  const box = useAnimatedStyle(() => {
    const e = open.value;
    const full0 = hs[first].value;
    // La prima card: dalla capsula al suo posto (posizione, larghezza, altezza, raggio).
    const fTop = o0 ? interpolate(e, [0, 1], [o0.y, 0]) : 0;
    const fH = o0 ? interpolate(e, [0, 1], [o0.height, full0]) : full0;
    if (k === 0) {
      return {
        top: fTop,
        height: fH,
        left: o0 ? interpolate(e, [0, 1], [o0.x, 0]) : 0,
        width: o0 ? interpolate(e, [0, 1], [o0.width, width]) : width,
        borderRadius: o0 ? interpolate(e, [0, 1], [o0.height / 2, RADIUS]) : RADIUS,
        opacity: 1,
        transform: [{ translateY: 0 }],
      };
    }
    // Le altre seguono il fondo della prima: scendono con lei ed entrano in cascata.
    let top = fTop + fH + GAP;
    for (let j = 1; j < k; j++) top += hs[present[j]].value + GAP;
    return {
      top,
      height: hs[i].value,
      left: 0,
      width,
      borderRadius: RADIUS,
      opacity: interpolate(e, [0.25 + 0.1 * k, 0.8 + 0.08 * k], [0, 1], 'clamp') * vis.value,
      transform: [{ translateY: interpolate(e, [0, 1], [-CASCADE * k, 0]) + (1 - vis.value) * CASCADE }],
    };
  });
  const content = useAnimatedStyle(() => ({
    opacity: contentO.value * (k === 0 ? interpolate(open.value, [0.55, 1], [0, 1], 'clamp') : 1),
  }));
  const row = useAnimatedStyle(() => ({
    opacity: rowO.value * (k === 0 ? interpolate(open.value, [0.55, 1], [0, 1], 'clamp') : 1),
  }));
  // La scritta della capsula si spegne mentre la card si allarga.
  const pill = useAnimatedStyle(() => ({ opacity: interpolate(open.value, [0, 0.3], [1, 0], 'clamp') }));
  const clip = useAnimatedStyle(() => ({ borderRadius: k === 0 && o0 ? interpolate(open.value, [0, 1], [o0.height / 2, RADIUS]) : RADIUS }));
  return (
    <Animated.View pointerEvents={hidden ? 'none' : 'box-none'} style={[s.card, s.abs, box]} testID={testID}>
      <Animated.View style={[StyleSheet.absoluteFill, s.clip, clip]}>
        <Animated.View
          pointerEvents={expanded ? 'auto' : 'none'}
          style={[s.layer, { width, height: layerH }, content]}
        >
          {children}
        </Animated.View>
        <Animated.View pointerEvents={expanded ? 'none' : 'auto'} style={[s.rowLayer, { width }, row]}>
          <SummaryRow label={label} value={value} onPress={onPressRow} testID={testID ? `${testID}-row` : undefined} />
        </Animated.View>
      </Animated.View>
      {k === 0 && o0?.label ? (
        <Animated.View pointerEvents="none" style={[s.pill, { height: o0.height }, pill]}>
          <Ionicons name="search" size={ab(17)} color={V2.ink} />
          <Text style={s.pillText}>{o0.label}</Text>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

/** Domanda chiusa: «Quando» grigio a sinistra, valore a destra (Airbnb «Dove · Gioia, Milano»). */
function SummaryRow({ label, value, onPress, testID }: { label: string; value: string; onPress?: () => void; testID?: string }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [s.row, pressed && s.rowPressed]}
      accessibilityRole={onPress ? 'button' : undefined}
      testID={testID}
    >
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={s.rowValue} numberOfLines={1}>{value}</Text>
    </Pressable>
  );
}

function WhenCard({
  data, dayOff, onHead, viewport,
}: {
  data: BookingFlowState;
  dayOff: (d: Date) => boolean;
  onHead: (h: number) => void;
  /** Altezza visibile del calendario (sotto le iniziali). */
  viewport: number;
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
  // Niente tondo verde sui giorni liberi (14/12/2026): liberi in nero, gli altri barrati.
  // Niente sottotitoli di servizio sotto i titoli degli step (Tiziano 14/12/2026, Airbnb non li ha):
  // né la data scelta, né «settimana piena», né «i giorni barrati…». I giorni spenti parlano da soli.
  return (
    <>
      <View style={s.cardHead} onLayout={(e) => onHead(e.nativeEvent.layout.height)}>
        <Text style={s.cardTitle} accessibilityRole="header">Quando?</Text>
        <CalendarWeekHeader style={s.week} />
      </View>
      <View style={s.calClip} />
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
          marked={marked}
          onMeasureSelected={(y) => {
            if (scrolled.current) return;
            scrolled.current = true;
            // Si scorre solo se il giorno scelto sta fuori dal mese visibile (un mese dopo): lo si porta a metà.
            const inView = y + CALENDAR_ROW / 2;
            if (inView > viewport) scrollRef.current?.scrollTo({ y: Math.max(0, inView - viewport / 2 - CALENDAR_ROW / 2), animated: false });
          }}
          firstMonthTop={SEARCH_FIRST_MONTH_TOP}
          testID="booking-search-calendar"
        />
      </ScrollView>
    </>
  );
}

function WhatCard({
  showTypes, types, selectedTypes, durations, duration, onNatural,
}: {
  showTypes: boolean;
  types: string[];
  selectedTypes: string[];
  durations: number[];
  duration: number;
  onNatural: (h: number) => void;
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
    <ScrollView
      style={s.flex}
      contentContainerStyle={s.cardBody}
      onContentSizeChange={(_, h) => onNatural(Math.ceil(h))}
      showsVerticalScrollIndicator={false}
      bounces={false}
    >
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

function WhoCard({
  instructors, selected, onNatural,
}: {
  instructors: BookingFlowState['instructors'];
  selected: string | null;
  onNatural: (h: number) => void;
}) {
  const pick = (id: string | null) => {
    Haptics.selectionAsync().catch(() => undefined);
    bookingFlowStore.set({ selectedInstructorId: id });
  };
  return (
    <ScrollView
      style={s.flex}
      contentContainerStyle={s.cardBody}
      onContentSizeChange={(_, h) => onNatural(Math.ceil(h))}
      showsVerticalScrollIndicator={false}
      bounces={false}
    >
      <Text style={s.cardTitle} accessibilityRole="header">Con chi?</Text>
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
    <Animated.View entering={FADE_IN} style={[s.flex, s.resultsBg]} testID="booking-search-results">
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
  stack: { flex: 1, paddingHorizontal: SIDE, paddingTop: ab(4) },
  card: { backgroundColor: V2.bg, borderRadius: RADIUS, ...V2_SHADOW.card },
  abs: { position: 'absolute' },
  // L'ombra sta fuori, il ritaglio dentro (su iOS `overflow: hidden` taglierebbe l'ombra).
  clip: { overflow: 'hidden' },
  layer: { position: 'absolute', top: 0, left: 0 },
  rowLayer: { position: 'absolute', top: 0, left: 0, height: ROW_H },
  pill: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: ab(9) },
  pillText: { fontFamily: V2_FONT.semibold, fontSize: ab(14), lineHeight: ab(18), color: V2.ink, letterSpacing: -0.1 },
  row: { height: ab(58), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: ab(20), gap: ab(16) },
  rowPressed: { opacity: 0.7 },
  rowLabel: { fontFamily: V2_FONT.regular, fontSize: ab(15), lineHeight: ab(20), color: V2.ink2 },
  rowValue: { fontFamily: V2_FONT.medium, fontSize: ab(15), lineHeight: ab(20), color: V2.ink, flexShrink: 1, textAlign: 'right' },
  cardHead: { paddingHorizontal: PAD, paddingTop: PAD },
  cardBody: { paddingHorizontal: PAD, paddingTop: PAD, paddingBottom: PAD },
  // «Quando?» di Airbnb: maiuscola alta 21,6 pt (a 402 di larghezza) → 28.
  cardTitle: { fontFamily: V2_FONT.semibold, fontSize: ab(28), lineHeight: ab(34), letterSpacing: -0.6, color: V2.ink },
  // Titolo → iniziali come Airbnb titolo → segmented: 23 pt dal fondo del titolo alla cima del blocco (righello 14/12).
  week: { marginTop: ab(10.5) },
  // Airbnb (rif. 14/12/2026, misurato a 390 pt): le iniziali restano ferme e i giorni, scorrendo, spariscono
  // 8 pt sotto di loro (uno spazio vero sopra la ScrollView). Iniziali → mese resta 38 fra i centri perché sopra
  // il primo mese c'è `SEARCH_FIRST_MONTH_TOP`. Un margine negativo nel contenuto spostava il doppio
  // (misurati 30 pt invece di 38 il 14/12): niente margini negativi.
  calClip: { height: CAL_CLIP },
  calPad: { paddingHorizontal: PAD, paddingBottom: PAD },
  block: { marginTop: ab(24) },
  blockTitle: { ...V2_TYPE.sectionTitle },
  blockTitleGap: { marginBottom: ab(14) },
  blockSub: { ...V2_TYPE.meta, marginTop: ab(2), marginBottom: ab(4) },
  anyFace: { width: ab(44), height: ab(44), borderRadius: ab(22), backgroundColor: V2.fill, alignItems: 'center', justifyContent: 'center' },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: PAD, paddingTop: ab(16) },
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
