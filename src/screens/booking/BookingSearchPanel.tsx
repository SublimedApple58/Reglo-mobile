import React, { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  ReduceMotion,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bookingFlowStore, type BookingFlowState } from '../../stores/bookingFlowStore';
import {
  Bone,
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
  SkeletonPulse,
  isoDay,
  CALENDAR_ROW,
} from '../../components/v2';
import { CLOSE_X_HIT } from '../../components/v2/CloseX';
import { PlusGlyph } from '../../components/v2/PlusGlyph';
import { MORALE_ART } from '../../theme/moraleArt';
import { V2, V2_CASCADE, V2_CTA_HEIGHT, V2_MOTION, V2_SHADOW, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import { useSession } from '../../context/SessionContext';
import { takeBookingOrigin } from '../../flow/bookingOrigin';
import { bookingSearch, capsuleHidden, searchProgress } from '../../flow/bookingSearch';
import { useBookingOptions } from '../../hooks/queries/useBookingOptions';
import { resolveStudentBookingPolicy } from '../../utils/studentBookingPolicy';
import { fullWeekOf } from '../../utils/weeklyLimit';
import { isSameSlot, slotKey, slotLocationMode } from '../../utils/slotLocation';
import type { AvailableSlot } from '../../types/regloApi';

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

// Molle a smorzamento critico (piano 005 fase 2, Tiziano 14/12/2026): niente rimbalzo, si possono interrompere e
// la molla nuova parte dalla velocità di quella vecchia (Reanimated la eredita). `duration` è la durata percepita:
// Reanimated tara la rigidità perché la molla si spenga a 1,5 × `duration` con un residuo di ~1/10.000 del
// percorso, quindi l'arrivo non ha scattino. Il grosso del movimento somiglia al vecchio easeOutCubic 450/400:
// ~88% del percorso a metà della durata percepita.
// MAI `overshootClamping`: una chiusura partita a metà apertura ha la velocità nel verso opposto e il clamp di
// Reanimated la chiuderebbe di colpo al primo fotogramma.
const OPEN_SPRING = { duration: 500, dampingRatio: 1, reduceMotion: N };
const CLOSE_SPRING = { duration: 450, dampingRatio: 1, reduceMotion: N };
// Cambio di domanda (le card cambiano altezza).
const MOVE_SPRING = { duration: 320, dampingRatio: 1, reduceMotion: N };
// Chiudendo, la scritta della capsula rientra nell'ultimo tratto della molla salendo di qualche punto.
const CLOSE_LABEL_FROM = 0.4;
const CLOSE_LABEL_RISE = ab(8);
// Le card sotto la prima partono un poco dopo (come Airbnb): ciascuna ha la sua molla, ritardata di tanto.
const STAGGER_MS = 40;
// Il contenuto dentro la card: esce subito, entra quando la card ha quasi finito di allargarsi.
const OUT = { duration: 90, easing: Easing.out(Easing.quad), reduceMotion: N };
const IN = { duration: 170, easing: Easing.out(Easing.quad), reduceMotion: N };

// Righello sul riferimento Airbnb (iPhone 390×844, 14/12/2026): righe chiuse 60, 16 fra le card, margini 12,
// card aperta che finisce 16 sopra i pulsanti; pulsanti alti 48 che finiscono 50 sopra il fondo (34 + 16).
const ROW_H = ab(60);
const GAP = ab(16);
const SIDE = ab(12);
const RADIUS = ab(24);
// Testata degli orari: freccia 40, capsula alta 54, X 44, spazi 8, margini 12 (vedi `s.resultsTop`).
const RESULTS_SIDE = ab(12);
const RESULTS_GAP = ab(8);
const BACK_W = ab(40);
const CAPSULE_H = ab(54);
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
// Testa della card «Quando?»: 24 sopra + titolo (riga 34) + 10,5 + iniziali (24). Fissa e calcolata, non
// misurata: una misura arrivava a zoom già partito e ridisegnava tutto lo schermo a metà corsa (fluidità 14/12).
const WHEN_HEAD = ab(24) + ab(34) + ab(10.5) + 24;
// L'ombra della card a riposo esce mentre la card cambia misura e rientra a fine corsa (§4.4: niente ombre
// ridisegnate a ogni fotogramma).
const SH_OUT = { duration: 60, easing: Easing.out(Easing.quad), reduceMotion: N };
const SH_IN = { duration: 180, easing: Easing.out(Easing.quad), reduceMotion: N };
const FADE_SHOW = { duration: 180, easing: Easing.out(Easing.quad), reduceMotion: N };
const FADE_HIDE = { duration: 160, easing: Easing.out(Easing.quad), reduceMotion: N };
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

/** Il pannello della ricerca: lo monta `BookingSearchHost` sopra le tab, una volta per apertura (piano 005). */
export function BookingSearchPanel() {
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

  const [step, setStep] = useState<Step>('when');
  // Ricerca ↔ orari (piano 006 punto 5, come Airbnb): `toResults` = la pila si richiude nella capsula in alto,
  // `results` = orari (scheletro finché non arrivano, poi a cascata), `toSearch` = il percorso inverso.
  const [mode, setMode] = useState<'search' | 'toResults' | 'results' | 'toSearch'>(() =>
    bookingFlowStore.get()?.step === 2 ? 'results' : 'search',
  );
  // 0 = la pila della ricerca, 1 = la capsula degli orari (stessa molla della chiusura).
  const morph = useSharedValue(bookingFlowStore.get()?.step === 2 ? 1 : 0);
  // Le righe degli orari: escono in dissolvenza prima che la capsula si riapra.
  const listO = useSharedValue(1);
  const awaiting = useRef(false);
  // Il passo da cui è partita la ricerca: tornando dagli orari si riapre quello (percorso inverso vero).
  const searchedFrom = useRef<Step>('when');

  // ── Movimento ──
  // `open`: 0 = la capsula della Home, 1 = la ricerca aperta (zoom, sfocatura, cascata).
  // La molla del pannello è condivisa con la capsula della Home (`searchProgress`): la capsula ne legge
  // l'ombra, così la card e la capsula sono la stessa cosa in ogni fotogramma.
  const open = searchProgress;
  // 1 = si sta chiudendo: TUTTE le card (l'aperta e le righe) rientrano nella capsula, non solo la prima.
  const shut = useSharedValue(0);
  // 1 = la chiusura è partita: la scritta della capsula rientra salendo (`OriginPill`).
  const back = useSharedValue(0);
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
  // Ombra a riposo di ogni card: altezza (cambia solo a fine corsa) e opacità.
  const sh0 = useSharedValue(0);
  const sh1 = useSharedValue(0);
  const sh2 = useSharedValue(0);
  const so0 = useSharedValue(1);
  const so1 = useSharedValue(1);
  const so2 = useSharedValue(1);
  const shH = [sh0, sh1, sh2];
  const shO = [so0, so1, so2];
  const vis = [v0, v1, v2];
  const hs = [h0, h1, h2];
  const contentO = [c0, c1, c2];
  const rowO = [r0, r1, r2];
  // Molla di ogni card dopo la prima (per posizione nella pila): sfalsata rispetto a `open` (piano 005 fase 2).
  const p1 = useSharedValue(0);
  const p2 = useSharedValue(0);
  const lagOf = [open, p1, p2];
  const { width: winW, height: winH } = useWindowDimensions();
  const cardW = winW - SIDE * 2;
  const [home] = useState(() => takeBookingOrigin());
  // La pila si conosce già al primo render (la rotta è a tutto schermo): testa 56 + 4 sopra, piede 16 + 48 +
  // 16 + area sicura sotto. Così le card montano subito e lo zoom parte senza aspettare una misura (prima
  // ~250 ms fra il tocco e il primo fotogramma). Con la riga «last minute» sopra si misura, come prima.
  const [frame, setFrame] = useState<{ x: number; y: number; h: number } | null>(() =>
    bookingFlowStore.get()
      ? {
          x: SIDE,
          y: insets.top + ab(56) + ab(4),
          h: winH - (insets.top + ab(56) + ab(4)) - (ab(16) + V2_CTA_HEIGHT + insets.bottom + ab(16)),
        }
      : null,
  );
  const [natural, setNatural] = useState<[number, number, number]>([0, 0, 0]);
  // Il calendario monta subito solo i mesi fino a quello scelto; gli altri a zoom finito.
  const [settled, setSettled] = useState(false);
  const firstLayout = useRef(true);
  const opened = useRef(false);
  const closing = useRef(false);
  const closeRef = useRef<() => void>(() => undefined);
  // Ogni modo di chiudere fa lo stesso zoom: anche il «indietro» di Android (su iOS la rotta non ha gesto).
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeRef.current();
      return true;
    });
    return () => sub.remove();
  }, []);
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

  // Callback stabili: le card in `memo` non si ridisegnano mentre la ricerca si apre.
  const maxTime = (() => {
    if (!data) return 0;
    const until = lastMinute && policy?.lastMinuteUntil ? new Date(policy.lastMinuteUntil).getTime() : Infinity;
    return Math.min(until, data.bookingMaxDate.getTime());
  })();
  const unavailable = data?.unavailableDatesSet;
  const weekly = data?.weeklyLimit;
  const dayOff = useCallback(
    (d: Date) =>
      !(d >= today && d.getTime() <= maxTime) || !!unavailable?.has(homeKey(d)) || !!fullWeekOf(weekly ?? null, d),
    [today, maxTime, unavailable, weekly],
  );
  const onWhatNatural = useCallback((hgt: number) => setNatural((n) => (n[1] === hgt ? n : [n[0], hgt, n[2]])), []);
  const onWhoNatural = useCallback((hgt: number) => setNatural((n) => (n[2] === hgt ? n : [n[0], n[1], hgt])), []);

  // Ricerca non riuscita (l'Avviso lo dice): si torna alla pila col percorso inverso.
  const backRef = useRef<(to?: Step) => void>(() => undefined);
  const searchLoading = !!data?.loading;
  const gotSlots = data?.step === 2;
  useEffect(() => {
    if (!awaiting.current || searchLoading) return;
    awaiting.current = false;
    if (!gotSlots) backRef.current('when');
  }, [searchLoading, gotSlots]);

  if (!data) return <View style={s.flex} />;

  const {
    preferredDate, durationMinutes, selectedLessonTypes, selectedInstructorId, loading,
    availableDurations, availableLessonTypes, canSelectLessonType, isLockedToInstructor,
  } = data;
  const results = data.step === 2;

  // ── Quando ──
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
  // «Con chi?» c'è SOLO se l'autoscuola lascia scegliere l'istruttore: setting web «Consenti scelta istruttore»
  // (`limits.instructorPreferenceEnabled` → `bookingOptions.instructorPreferenceEnabled` → `canSelectInstructor`),
  // e l'allievo non è legato a un istruttore. Niente deduzioni dal numero di istruttori e, se non si sceglie,
  // nessuna riga col nome fisso: restano «Quando» e «Cosa» (Tiziano 14/12/2026).
  const hasWho = data.canSelectInstructor && !isLockedToInstructor;
  const chosen = visible.find((i) => i.id === selectedInstructorId) ?? null;
  const whoValue = chosen?.name ?? 'Qualsiasi';

  const order: Step[] = ['when', ...(hasWhat ? (['what'] as Step[]) : []), ...(hasWho ? (['who'] as Step[]) : [])];
  const isLast = order[order.length - 1] === step;
  const next = () => setStep(order[Math.min(order.indexOf(step) + 1, order.length - 1)]);

  // Chiudere = lo zoom d'apertura al contrario (Tiziano 14/12/2026, come Airbnb): la card aperta e le righe si
  // stringono nella capsula della Home da cui erano partite, il velo sfuma, resta la capsula; poi via (la
  // rotta non ha animazione sua). Stessa curva dell'apertura (ease-out anche in questa direzione), 400 ms; tutto sul
  // thread UI, un solo passaggio a JS a fine corsa.
  // Niente rotta da togliere: il pannello si smonta (la capsula vera è già tornata nello stesso fotogramma).
  const finishClose = () => { bookingSearch.closed(); data.onClose(); };
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    // Aperta del tutto: TUTTE le card rientrano nella capsula. Interrotta a metà apertura: si ripercorre
    // all'indietro la strada dell'apertura (stessa geometria, nessun salto) partendo dalla velocità attuale.
    shut.value = open.value > 0.999 ? 1 : 0;
    back.value = 1;
    bookingSearch.closing();
    p1.value = withSpring(0, CLOSE_SPRING);
    p2.value = withSpring(0, CLOSE_SPRING);
    open.value = withSpring(0, CLOSE_SPRING, (done) => {
      if (!done) return;
      // Stesso fotogramma: la capsula vera torna e la card (identica, ferma sulla capsula) se ne va.
      capsuleHidden.value = 0;
      runOnJS(finishClose)();
    });
  };
  closeRef.current = close;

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

  const toResultsDone = () => setMode((m) => (m === 'toResults' ? 'results' : m));
  const search = () => {
    if (!dateOk || loading || mode !== 'search') return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    // Subito il gesto (non si aspetta la rete): la pila si richiude nella capsula, sotto arriva lo scheletro.
    // Orari di una ricerca vecchia (tornati indietro prima che arrivassero): via, mai mostrati come nuovi.
    if (data.step === 2) bookingFlowStore.set({ step: 1, slots: [], selectedSlot: null });
    awaiting.current = true;
    searchedFrom.current = step;
    listO.value = 1;
    setMode('toResults');
    morph.value = withSpring(1, CLOSE_SPRING, (done) => {
      if (done) runOnJS(toResultsDone)();
    });
    data.onSearchSlots();
    // La ricerca non è partita (manca l'allievo): niente scheletro appeso, si torna subito alla pila.
    // (Qui `mode` è ancora quello di prima: il ritorno si fa a mano, non con `backToSearch`.)
    if (!bookingFlowStore.get()?.loading && bookingFlowStore.get()?.step !== 2) {
      awaiting.current = false;
      setMode('toSearch');
      morph.value = withSpring(0, OPEN_SPRING, (done) => {
        if (done) runOnJS(toSearchDone)();
      });
    }
  };

  const toSearchDone = () => {
    bookingFlowStore.set({ step: 1, slots: [], selectedSlot: null });
    setMode('search');
  };
  // Il percorso inverso: le righe escono, la capsula si riapre nella pila. Lo store si svuota a fine corsa.
  const backToSearch = (to: Step = searchedFrom.current) => {
    if (mode === 'toSearch' || mode === 'search') return;
    awaiting.current = false;
    setStep(to);
    setMode('toSearch');
    listO.value = withTiming(0, V2_MOTION.press);
    morph.value = withDelay(60, withSpring(0, OPEN_SPRING, (done) => {
      if (done) runOnJS(toSearchDone)();
    }));
  };
  backRef.current = backToSearch;

  // Le card della pila, nell'ordine; «Con chi» senza scelta resta una riga ferma.
  const cards: { key: Step | 'whoStatic'; label: string; value: string }[] = [
    { key: 'when', label: 'Quando', value: shortDay(preferredDate) },
    ...(hasWhat ? [{ key: 'what' as const, label: 'Cosa', value: whatValue }] : []),
    ...(hasWho ? [{ key: 'who' as const, label: 'Con chi', value: whoValue }] : []),
  ];
  const present = cards.map((c) => STEP_INDEX[c.key]);
  // Spazio della card aperta con `n` card visibili: la pila meno le righe chiuse.
  const availFor = (n: number) => (frame ? Math.max(ROW_H, frame.h - (n - 1) * (ROW_H + GAP)) : 0);
  // Le domande dopo quella aperta che non ci stanno si nascondono (dall'ultima), così il piede resta su.
  const openK = cards.findIndex((c) => c.key === step);
  const firstMonth = data.calendarMonths?.length
    ? new Date(data.calendarMonths[0].year, data.calendarMonths[0].month, 1)
    : new Date();
  const whenWant = WHEN_HEAD + CAL_CLIP + calendarViewport(firstMonth);
  const want = step === 'when' ? whenWant : natural[STEP_INDEX[step]] || 0;
  let shown = cards.length;
  while (frame && shown - 1 > openK && availFor(shown) < want) shown -= 1;
  const avail = availFor(shown);
  const openH = (k: Step | 'whoStatic') =>
    k === 'when' ? Math.min(whenWant, avail) : k === 'whoStatic' ? ROW_H : Math.min(natural[STEP_INDEX[k]] || avail, avail);

  // Da dove parte e dove arriva la capsula degli orari (stessa testata di `Results`).
  const stackH = cards.slice(0, shown).reduce((sum, c, k) => sum + (k === openK ? openH(c.key) : ROW_H), 0) + (shown - 1) * GAP;
  const capsuleRect = {
    x: RESULTS_SIDE + BACK_W + RESULTS_GAP,
    y: insets.top + ab(8),
    w: winW - RESULTS_SIDE * 2 - BACK_W - CLOSE_X_HIT - RESULTS_GAP * 2,
    h: CAPSULE_H,
  };
  const summaryTop = shortDay(preferredDate);
  const summaryBottom = [whatValue, hasWho && chosen ? chosen.name : null].filter(Boolean).join(' · ');
  const onResults = mode !== 'search';

  return (
    <View style={s.flex} testID="booking-search">
      <Backdrop open={open} />

      {onResults ? (
        <Fade open={open}>
          <Results
            key="results"
            data={data}
            top={insets.top}
            bottom={insets.bottom}
            summaryTop={summaryTop}
            summaryBottom={summaryBottom}
            morph={morph}
            listO={listO}
            pending={!results}
            go={mode === 'results'}
            onBack={() => backToSearch()}
            onClose={close}
            onPick={(slot) => {
              Haptics.selectionAsync().catch(() => undefined);
              bookingFlowStore.set({ selectedSlot: slot });
              router.push('/(tabs)/home/booking-review');
            }}
          />
        </Fade>
      ) : null}
      {/* La pila resta montata anche sugli orari (si rivede uguale tornando indietro), spenta e senza tocchi. */}
      <SearchLayer morph={morph} active={mode === 'search'}>
        <View key="search" style={[s.flex, { paddingTop: insets.top }]}>
          <Chrome open={open}>
            {/* Testata vuota (Tiziano 14/12/2026): «Prenota guida» vive solo nella capsula, che si spegne aprendo
                e risale chiudendo. Resta la X col suo bersaglio di 44. */}
            <View style={s.top} accessibilityLabel="Prenota una guida">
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
                stackRef.current?.measureInWindow((x, y) =>
                  setFrame((f) => (f && Math.abs(f.x - x) < 0.5 && Math.abs(f.y - y) < 0.5 && Math.abs(f.h - hgt) < 0.5 ? f : { x, y, h: hgt })),
                );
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
                        shH={shH[i]}
                        shO={shO[i]}
                        maxH={frame.h}
                        vis={vis[i]}
                        hidden={k >= shown}
                        open={open}
                        lag={lagOf[k] ?? open}
                        shut={shut}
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
                            viewport={Math.min(whenWant, avail) - WHEN_HEAD - CAL_CLIP}
                            settled={settled}
                          />
                        ) : !settled && !expanded ? null : c.key === 'what' ? (
                          <WhatCard
                            showTypes={showTypes}
                            types={availableLessonTypes}
                            selectedTypes={selectedLessonTypes}
                            durations={availableDurations}
                            duration={durationMinutes}
                            onNatural={onWhatNatural}
                          />
                        ) : c.key === 'who' ? (
                          <WhoCard
                            instructors={visible}
                            selected={selectedInstructorId}
                            onNatural={onWhoNatural}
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
                  shH={shH}
                  shO={shO}
                  vis={vis}
                  contentO={contentO}
                  rowO={rowO}
                  first={firstLayout}
                  onReady={() => {
                    if (opened.current) return;
                    opened.current = true;
                    // Il primo fotogramma del pannello è già disegnato con la card sulla capsula: ora la capsula
                    // vera può sparire (prima ci sono due capsule identiche una sull'altra, mai nessuna).
                    open.value = 0;
                    p1.value = 0;
                    p2.value = 0;
                    capsuleHidden.value = 1;
                    p1.value = withDelay(STAGGER_MS, withSpring(1, OPEN_SPRING));
                    p2.value = withDelay(STAGGER_MS * 2, withSpring(1, OPEN_SPRING));
                    // Un solo passaggio al thread JS, a zoom finito (mai nei fotogrammi): arrivano gli altri mesi.
                    open.value = withSpring(1, OPEN_SPRING, (done) => {
                      if (done) runOnJS(setSettled)(true);
                    });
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
                  leading={<Ionicons name="search" size={ab(16)} color={V2.onBrand} />}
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
      </SearchLayer>
      {onResults && frame ? (
        <MorphCapsule
          morph={morph}
          from={{ x: frame.x, y: frame.y, w: cardW, h: stackH }}
          to={capsuleRect}
          top={summaryTop}
          bottom={summaryBottom}
        />
      ) : null}
      {home && !onResults ? <OriginPill open={open} back={back} home={home} /> : null}
    </View>
  );
}

/**
 * La scritta della capsula: ferma dov'è la capsula, si spegne aprendo e si riaccende chiudendo. Sta nella radice
 * del pannello alle coordinate di finestra della capsula (non dentro la pila, spostata di `frame.y`): così la
 * scritta si arrotonda ai pixel come quella vera e allo scambio non si sposta nemmeno di un pixel.
 */
function OriginPill({
  open, back, home,
}: { open: SharedValue<number>; back: SharedValue<number>; home: NonNullable<ReturnType<typeof takeBookingOrigin>> }) {
  // Aprendo: si spegne ferma nel primo 30% della molla. Chiudendo (`back`, come Airbnb, Tiziano 14/12/2026):
  // si riaccende nell'ultimo 40% salendo di 8 pt dal basso. Tutto guidato dalla molla di chiusura (nessuna curva
  // a tempo): a molla ferma è già al suo posto, identica alla scritta vera che torna nello stesso fotogramma.
  const style = useAnimatedStyle(() => {
    const p = open.value;
    if (back.value === 0) return { opacity: interpolate(p, [0, 0.3], [1, 0], 'clamp'), transform: [{ translateY: 0 }] };
    return {
      opacity: interpolate(p, [0, CLOSE_LABEL_FROM], [1, 0], 'clamp'),
      transform: [{ translateY: interpolate(p, [0, CLOSE_LABEL_FROM], [0, CLOSE_LABEL_RISE], 'clamp') }],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[s.abs, s.pill, { left: home.x, top: home.y, width: home.width, height: home.height }, style]}
    >
      <PlusGlyph size={ab(17)} color={V2.ink} />
      <Text style={s.pillText}>{home.label}</Text>
    </Animated.View>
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
  cards, hs, shH, shO, vis, contentO, rowO, first, onReady,
}: {
  cards: { i: number; h: number; on: boolean; shown: boolean }[];
  hs: SharedValue<number>[];
  shH: SharedValue<number>[];
  shO: SharedValue<number>[];
  vis: SharedValue<number>[];
  contentO: SharedValue<number>[];
  rowO: SharedValue<number>[];
  first: React.MutableRefObject<boolean>;
  onReady: () => void;
}) {
  const sig = cards.map((c) => `${c.i}:${Math.round(c.h)}:${c.on ? 1 : 0}:${c.shown ? 1 : 0}`).join('|');
  const lastH = useRef<number[]>([0, 0, 0]);
  useEffect(() => {
    const now = first.current;
    first.current = false;
    cards.forEach(({ i, h, on, shown }) => {
      if (now) {
        vis[i].value = shown ? 1 : 0;
        hs[i].value = h;
        shH[i].value = h;
        shO[i].value = 1;
        lastH.current[i] = h;
        contentO[i].value = on ? 1 : 0;
        rowO[i].value = on ? 0 : 1;
        return;
      }
      // L'ombra non segue la misura fotogramma per fotogramma: esce, prende la misura nuova quando la molla si è
      // fermata e rientra. Anche se questo passo non cambia misura, a fine molla l'ombra torna (un passo
      // precedente interrotto l'aveva lasciata spenta).
      if (Math.round(lastH.current[i]) !== Math.round(h)) shO[i].value = withTiming(0, SH_OUT);
      const sh = shH[i];
      const so = shO[i];
      hs[i].value = withSpring(h, MOVE_SPRING, (done) => {
        if (!done) return;
        sh.value = h;
        if (so.value < 1) so.value = withTiming(1, SH_IN);
      });
      lastH.current[i] = h;
      // Nascosta: se ne va subito mentre l'altra si allarga; ricompare quando lo spazio si è liberato.
      vis[i].value = shown ? withDelay(120, withTiming(1, FADE_SHOW)) : withTiming(0, FADE_HIDE);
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

/**
 * Home velata dietro: entra con lo zoom. Solo un velo che sfuma (§4.4: niente BlurView che si ricalcola a
 * ogni fotogramma sotto un'opacità che cambia; il velo da solo è una dissolvenza e basta).
 */
function Backdrop({ open }: { open: SharedValue<number> }) {
  // Il velo è già sparito quando la card arriva alla capsula (e < 0,01), così la capsula vera sotto è pulita.
  const style = useAnimatedStyle(() => ({ opacity: interpolate(open.value, [0.01, 0.6], [0, 1], 'clamp') }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.veil, style]} />;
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
 * Una card della pila (piano 005). Resta montata e si muove con transform e opacità; l'unica altra proprietà
 * animata è il raggio della prima card (dalla capsula, alta/2, a 24: un `cornerRadius` su viste senza ombra).
 * - La forma è l'incrocio di QUATTRO ritagli fissi (larghi quanto la card, alti quanto la pila), uno per
 *   angolo: ognuno è spostato perché il suo angolo cada sull'angolo voluto. Così cambiano davvero larghezza
 *   e altezza visibili senza `scaleX` né layout: il testo resta alla sua scala, gli angoli restano tondi.
 * - La prima card parte esattamente dalla capsula della Home (posizione, misura, raggio) e chiudendo ci
 *   torna esatta; la scritta della capsula è una vista ferma alla posizione della capsula, mai scalata.
 * - L'ombra (due strati, come le card a riposo) sta su una vista a parte che non cambia misura nei
 *   fotogrammi: esce, prende la misura nuova a fine corsa e rientra (`Motion`).
 */
function StepCard({
  k, i, present, hs, shH, shO, maxH, vis, hidden, open, lag, shut, contentO, rowO, width, origin, layerH, expanded, label, value, onPressRow, testID, children,
}: {
  k: number;
  i: number;
  present: number[];
  hs: SharedValue<number>[];
  shH: SharedValue<number>;
  shO: SharedValue<number>;
  maxH: number;
  vis: SharedValue<number>;
  hidden: boolean;
  open: SharedValue<number>;
  /** La molla sfalsata di questa card (la prima usa `open`). */
  lag: SharedValue<number>;
  shut: SharedValue<number>;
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
  const W = width;
  const M = maxH;
  const R0 = o0 ? o0.height / 2 : RADIUS;

  // Chiudendo la forma arriva ESATTA sulla capsula a e = 0,01 e lì resta.
  const land = (e: number) => {
    'worklet';
    return interpolate(e, [0.01, 1], [0, 1], 'clamp');
  };
  const restTop = (H: number[]) => {
    'worklet';
    let top = 0;
    for (let j = 0; j < k; j++) top += H[present[j]] + GAP;
    return top;
  };
  /** Rettangolo della card nella pila: [x, y, larghezza, altezza]. Le altezze si leggono dentro gli stili. */
  const rect = (e: number, H: number[], V: number, S: number, L: number) => {
    'worklet';
    if (S > 0.5 && o0) {
      const g = land(e);
      return [
        interpolate(g, [0, 1], [o0.x, 0]),
        interpolate(g, [0, 1], [o0.y, restTop(H)]),
        interpolate(g, [0, 1], [o0.width, W]),
        interpolate(g, [0, 1], [o0.height, H[i]]),
      ];
    }
    const full0 = H[first];
    const fTop = o0 ? interpolate(e, [0, 1], [o0.y, 0]) : 0;
    const fH = o0 ? interpolate(e, [0, 1], [o0.height, full0]) : full0;
    if (k === 0) {
      return [
        o0 ? interpolate(e, [0, 1], [o0.x, 0]) : 0,
        fTop,
        o0 ? interpolate(e, [0, 1], [o0.width, W]) : W,
        fH,
      ];
    }
    let top = fTop + fH + GAP;
    for (let j = 1; j < k; j++) top += H[present[j]] + GAP;
    // Cascata sfalsata: la card segue il fondo della prima, ma la sua salita va con la sua molla.
    return [0, top + interpolate(L, [0, 1], [-CASCADE * k, 0]) + (1 - V) * CASCADE, W, H[i]];
  };
  const fadeOf = (e: number, V: number, S: number, L: number) => {
    'worklet';
    if (k === 0) return 1;
    if (S > 0.5) return interpolate(e, [0.3, 0.5], [0, 1], 'clamp') * V;
    return interpolate(L, [0.25, 0.8], [0, 1], 'clamp') * V;
  };
  const radiusOf = (e: number, S: number) => {
    'worklet';
    if (k !== 0 || !o0) return RADIUS;
    return interpolate(S > 0.5 ? land(e) : e, [0, 1], [R0, RADIUS], 'clamp');
  };
  // A: angolo in alto a sinistra.
  const a = useAnimatedStyle(() => {
    const e = open.value;
    const S = shut.value;
    const V = vis.value;
    const [x, y] = rect(e, [hs[0].value, hs[1].value, hs[2].value], V, S, lag.value);
    return { opacity: fadeOf(e, V, S, lag.value), borderRadius: radiusOf(e, S), transform: [{ translateX: x }, { translateY: y }] };
  });
  // B: in alto a destra.
  const b = useAnimatedStyle(() => {
    const e = open.value;
    const S = shut.value;
    const w = rect(e, [hs[0].value, hs[1].value, hs[2].value], vis.value, S, lag.value)[2];
    return { borderRadius: radiusOf(e, S), transform: [{ translateX: w - W }] };
  });
  // C: in basso a sinistra.
  const c = useAnimatedStyle(() => {
    const e = open.value;
    const S = shut.value;
    const r = rect(e, [hs[0].value, hs[1].value, hs[2].value], vis.value, S, lag.value);
    return { borderRadius: radiusOf(e, S), transform: [{ translateX: W - r[2] }, { translateY: r[3] - M }] };
  });
  // D: in basso a destra (il bianco della card).
  const d = useAnimatedStyle(() => {
    const e = open.value;
    const S = shut.value;
    const w = rect(e, [hs[0].value, hs[1].value, hs[2].value], vis.value, S, lag.value)[2];
    return { borderRadius: radiusOf(e, S), transform: [{ translateX: w - W }] };
  });
  // Contenuto: fermo all'angolo in alto a sinistra della card.
  const holder = useAnimatedStyle(() => {
    const r = rect(open.value, [hs[0].value, hs[1].value, hs[2].value], vis.value, shut.value, lag.value);
    return { transform: [{ translateX: W - r[2] }, { translateY: M - r[3] }] };
  });
  // Il contenuto se ne va per primo (aprendo arriva per ultimo), in ogni card quando si chiude.
  const content = useAnimatedStyle(() => ({
    opacity: contentO.value * (k === 0 || shut.value > 0.5 ? interpolate(open.value, [0.55, 1], [0, 1], 'clamp') : 1),
  }));
  const row = useAnimatedStyle(() => ({
    opacity: rowO.value * (k === 0 || shut.value > 0.5 ? interpolate(open.value, [0.55, 1], [0, 1], 'clamp') : 1),
  }));
  // Ombra a riposo: compare solo a zoom finito e fuori dai cambi di misura.
  const shadow = useAnimatedStyle(() => {
    const e = open.value;
    const S = shut.value;
    const V = vis.value;
    const r = rect(e, [hs[0].value, hs[1].value, hs[2].value], V, S, lag.value);
    return {
      height: shH.value,
      opacity: shO.value * fadeOf(e, V, S, lag.value) * interpolate(e, [0.85, 1], [0, 1], 'clamp'),
      transform: [{ translateY: r[1] }],
    };
  });
  const box = { width: W, height: M };
  return (
    <>
      <Animated.View pointerEvents="none" style={[s.abs, s.shadowCard, { width: W }, shadow]} />
      <Animated.View pointerEvents={hidden ? 'none' : 'box-none'} style={[s.abs, s.clipBox, box, a]} testID={testID}>
        <Animated.View pointerEvents="box-none" style={[s.abs, s.clipBox, box, b]}>
          <Animated.View pointerEvents="box-none" style={[s.abs, s.clipBox, box, c]}>
            <Animated.View pointerEvents="box-none" style={[s.abs, s.clipBox, s.white, box, d]}>
              <Animated.View pointerEvents="box-none" style={[s.abs, box, holder]}>
                <Animated.View
                  pointerEvents={expanded ? 'auto' : 'none'}
                  style={[s.layer, { width: W, height: layerH }, content]}
                >
                  {children}
                </Animated.View>
                <Animated.View pointerEvents={expanded ? 'none' : 'auto'} style={[s.rowLayer, { width: W }, row]}>
                  <SummaryRow label={label} value={value} onPress={onPressRow} testID={testID ? `${testID}-row` : undefined} />
                </Animated.View>
              </Animated.View>
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </>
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

/**
 * In `memo` con props stabili: non si ridisegna mentre la ricerca si apre. Prima dello zoom finito monta
 * solo i mesi fino a quello del giorno scelto (quello che si vede); gli altri arrivano dopo, fuori vista.
 */
const WhenCard = memo(function WhenCard({
  data, dayOff, viewport, settled,
}: {
  data: BookingFlowState;
  dayOff: (d: Date) => boolean;
  /** Altezza visibile del calendario (sotto le iniziali). */
  viewport: number;
  settled: boolean;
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
  const isDisabled = useCallback((d: string) => dayOff(isoDate(d)), [dayOff]);
  const onPress = useCallback((d: string) => {
    Haptics.selectionAsync().catch(() => undefined);
    bookingFlowStore.set({ preferredDate: isoDate(d) });
  }, []);
  const total = months?.length ?? 2;
  const picked = data.preferredDate;
  const pickedIdx = (picked.getFullYear() - from.getFullYear()) * 12 + picked.getMonth() - from.getMonth();
  const selKey = dateIso(picked);
  const selection = useMemo(() => ({ kind: 'single' as const, value: selKey }), [selKey]);
  const count = settled ? total : Math.min(total, Math.max(1, pickedIdx + 1));
  // Niente tondo verde sui giorni liberi (14/12/2026): liberi in nero, gli altri barrati.
  // Niente sottotitoli di servizio sotto i titoli degli step (Tiziano 14/12/2026, Airbnb non li ha):
  // né la data scelta, né «settimana piena», né «i giorni barrati…». I giorni spenti parlano da soli.
  return (
    <>
      <View style={s.cardHead}>
        <Text style={s.cardTitle} accessibilityRole="header">Quando?</Text>
        <CalendarWeekHeader style={s.week} />
      </View>
      <View style={s.calClip} />
      <ScrollView ref={scrollRef} style={s.flex} contentContainerStyle={s.calPad} showsVerticalScrollIndicator={false}>
        <MonthsCalendar
          from={from}
          count={count}
          selection={selection}
          onPress={onPress}
          isDisabled={isDisabled}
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
});

const WhatCard = memo(function WhatCard({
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
});

const WhoCard = memo(function WhoCard({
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
});

/**
 * Risultati (Airbnb: capsula «Gioia: alloggi / 25–26 dic · 2 ospiti» con la
 * freccia a sinistra, poi l'elenco). Tocco su un orario = riepilogo (foglio).
 */
const Results = memo(function Results({
  data, top, bottom, summaryTop, summaryBottom, morph, listO, pending, go, onBack, onClose, onPick,
}: {
  data: BookingFlowState;
  top: number;
  bottom: number;
  summaryTop: string;
  summaryBottom: string;
  morph: SharedValue<number>;
  listO: SharedValue<number>;
  /** Gli orari non sono ancora arrivati: scheletro. */
  pending: boolean;
  /** La capsula è arrivata: il contenuto può entrare. */
  go: boolean;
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
  // Il fondo bianco sale mentre la pila si richiude; freccia e X arrivano a fine corsa; la capsula vera prende
  // il posto di quella in movimento nello stesso fotogramma in cui quella si spegne.
  const bgStyle = useAnimatedStyle(() => ({ opacity: interpolate(morph.value, [0, 0.5], [0, 1], 'clamp') }));
  const headStyle = useAnimatedStyle(() => ({ opacity: interpolate(morph.value, [0.6, 1], [0, 1], 'clamp') }));
  const capStyle = useAnimatedStyle(() => ({ opacity: morph.value > 0.999 ? 1 : 0 }));
  const listStyle = useAnimatedStyle(() => ({ opacity: listO.value }));
  let n = 0;
  return (
    <View style={s.flex} testID="booking-search-results">
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.resultsBg, bgStyle]} />
      <Animated.View style={[s.resultsTop, { paddingTop: top + ab(8) }, headStyle]}>
        <Pressable onPress={onBack} hitSlop={8} style={({ pressed }) => [s.backBtn, pressed && s.pressed]} accessibilityLabel="Cambia ricerca" testID="booking-search-back">
          <Ionicons name="arrow-back" size={ab(20)} color={V2.ink} />
        </Pressable>
        <Animated.View style={[s.flex, capStyle]}>
          <Pressable onPress={onBack} style={({ pressed }) => [s.capsule, pressed && s.rowPressed]} accessibilityRole="button" testID="booking-search-summary">
            <Text style={s.capsuleTop} numberOfLines={1}>{summaryTop}</Text>
            <Text style={s.capsuleBottom} numberOfLines={1}>{summaryBottom}</Text>
          </Pressable>
        </Animated.View>
        <CloseX onPress={onClose} testID="booking-search-results-close" />
      </Animated.View>
      <Animated.View style={[s.flex, listStyle]}>
      <ScrollView contentContainerStyle={[s.resultsBody, { paddingBottom: bottom + ab(32) }]} showsVerticalScrollIndicator={false}>
        {!go ? null : pending ? (
          <SlotsSkeleton />
        ) : count === 0 ? (
          <Enter i={0} go={go}>
          <EmptyState
            icon={MORALE_ART.espresso}
            title="Nessun orario libero"
            text="Per questo giorno non ci sono guide libere. Prova un altro giorno."
            action={<Button variant="secondary" size="medium" label="Cambia giorno" onPress={onBack} />}
            testID="booking-slots-empty"
          />
          </Enter>
        ) : (
          <>
            <Enter i={n++} go={go}>
            <Text style={s.resultsCount}>
              {[count === 1 ? '1 orario libero' : `${count} orari liberi`, loc.mode === 'single' ? loc.name : null].filter(Boolean).join(' · ')}
            </Text>
            </Enter>
            {groups.map((g) => (
              <View key={g.key} style={s.group}>
                <Enter i={n++} go={go}>
                <Text style={s.groupTitle} accessibilityRole="header">{g.title}</Text>
                </Enter>
                {g.slots.map((slot) => (
                  <Enter key={slotKey(slot)} i={n++} go={go}>
                  <PickRow
                    key={slotKey(slot)}
                    label={`${hm(slot.startsAt)} – ${hm(slot.endsAt)}`}
                    sub={[slot.instructorName, loc.mode === 'multi' ? slot.locationName : null].filter(Boolean).join(' · ') || null}
                    on={isSameSlot(data.selectedSlot, slot)}
                    trailing={<Ionicons name="chevron-forward" size={ab(16)} color={V2.ink3} />}
                    onPress={() => onPick(slot)}
                    testID={`booking-slot-${hm(slot.startsAt)}`}
                  />
                  </Enter>
                ))}
              </View>
            ))}
          </>
        )}
      </ScrollView>
      </Animated.View>
    </View>
  );
});

/**
 * Una riga degli orari che entra (piano 006 punto 5): da 0,95 e trasparente a 1 in 280 ms, sfalsata di 50 ms;
 * dopo `maxSteps` righe il ritardo non cresce più. Solo opacità e scala, sul thread UI.
 */
function Enter({ i, go, children }: { i: number; go: boolean; children: React.ReactNode }) {
  const p = useSharedValue(0);
  useEffect(() => {
    if (!go) return;
    p.value = withDelay(Math.min(i, V2_CASCADE.maxSteps) * V2_CASCADE.stagger, withTiming(1, V2_MOTION.enter));
    // L'indice conta solo alla partenza.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go]);
  const a = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ scale: V2_CASCADE.scale + (1 - V2_CASCADE.scale) * p.value }] }));
  return <Animated.View style={a}>{children}</Animated.View>;
}

/** Gli orari in arrivo: la stessa forma della lista (conteggio, «Mattina», righe da 64). */
function SlotsSkeleton() {
  return (
    <Animated.View entering={FADE_IN} testID="booking-slots-loading">
      <SkeletonPulse>
        <Bone w="32%" h={ab(14)} />
        <Bone w="30%" h={ab(22)} style={s.skTitle} />
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <View key={k} style={s.skRow}>
            <Bone w="38%" h={ab(18)} />
          </View>
        ))}
      </SkeletonPulse>
    </Animated.View>
  );
}

/**
 * La ricerca sotto gli orari: si spegne nella prima metà della molla e si riaccende nell'ultima tornando, incrociata
 * con la card che si richiude (`MorphCapsule`): mai la card vuota che si apre e poi il contenuto di colpo (14/12/2026).
 */
function SearchLayer({ morph, active, children }: { morph: SharedValue<number>; active: boolean; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({ opacity: interpolate(morph.value, [0, 0.45], [1, 0], 'clamp') }));
  return (
    <Animated.View pointerEvents={active ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, style]}>
      {children}
    </Animated.View>
  );
}

/**
 * La pila che si richiude nella capsula in alto (e si riapre tornando): una sola card bianca con l'ombra della
 * capsula, dalla misura della pila a quella della capsula; la scritta della capsula si accende a fine corsa.
 * Esiste solo durante il passaggio: a molla ferma c'è la capsula vera di `Results` (stesso fotogramma).
 */
function MorphCapsule({
  morph, from, to, top, bottom,
}: {
  morph: SharedValue<number>;
  from: { x: number; y: number; w: number; h: number };
  to: { x: number; y: number; w: number; h: number };
  top: string;
  bottom: string;
}) {
  const box = useAnimatedStyle(() => {
    const m = morph.value;
    return {
      // Incrociata con la ricerca sotto (0 → 0,45): tornando sfuma mentre cresce, il contenuto vero la sostituisce.
      opacity: m < 0.999 ? interpolate(m, [0, 0.45], [0, 1], 'clamp') : 0,
      left: from.x + (to.x - from.x) * m,
      top: from.y + (to.y - from.y) * m,
      width: from.w + (to.w - from.w) * m,
      height: from.h + (to.h - from.h) * m,
      borderRadius: RADIUS + (to.h / 2 - RADIUS) * m,
    };
  });
  const text = useAnimatedStyle(() => ({ opacity: interpolate(morph.value, [0.6, 1], [0, 1], 'clamp') }));
  return (
    <Animated.View pointerEvents="none" style={[s.morph, box]}>
      <Animated.View style={[s.morphText, text]}>
        <Text style={s.capsuleTop} numberOfLines={1}>{top}</Text>
        <Text style={s.capsuleBottom} numberOfLines={1}>{bottom}</Text>
      </Animated.View>
    </Animated.View>
  );
}

const PAD = ab(24);
const s = StyleSheet.create({
  flex: { flex: 1 },
  // Prima sfocatura + velo 0,78: ora solo il velo, un po' più pieno perché la Home dietro non disturbi.
  veil: { backgroundColor: 'rgba(247,247,247,0.92)' },
  pressed: { opacity: 0.55 },
  top: { height: ab(56), alignItems: 'center', justifyContent: 'center' },
  x: { position: 'absolute', right: ab(14), top: ab(6) },
  lastMinute: { ...V2_TYPE.meta, textAlign: 'center', marginTop: -ab(6), marginBottom: ab(8), paddingHorizontal: PAD },
  stack: { flex: 1, paddingHorizontal: SIDE, paddingTop: ab(4) },
  abs: { position: 'absolute', top: 0, left: 0 },
  // Ombra della card a riposo: vista a parte, bianca come la card, sotto la finestra.
  shadowCard: { backgroundColor: V2.bg, borderRadius: RADIUS, ...V2_SHADOW.card },
  // I quattro ritagli della card: misure fisse, si muovono solo per traslazione.
  clipBox: { borderRadius: RADIUS, overflow: 'hidden' },
  white: { backgroundColor: V2.bg },
  layer: { position: 'absolute', top: 0, left: 0 },
  rowLayer: { position: 'absolute', top: 0, left: 0, height: ROW_H },
  pill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: ab(9) },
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
  resultsTop: { flexDirection: 'row', alignItems: 'center', gap: RESULTS_GAP, paddingHorizontal: RESULTS_SIDE, paddingBottom: ab(12), borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: V2.line },
  backBtn: { width: BACK_W, height: ab(40), alignItems: 'center', justifyContent: 'center' },
  // Niente `flex: 1` qui: la capsula sta dentro la vista della dissolvenza (colonna), dove `flex` la stirava in
  // altezza fino alla riga (44, la X) invece dei suoi 54. Era il secondo scatto dopo «Cerca» (piano 022 I).
  capsule: { height: CAPSULE_H, borderRadius: CAPSULE_H / 2, backgroundColor: V2.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: ab(16), ...V2_SHADOW.float },
  capsuleTop: { fontFamily: V2_FONT.semibold, fontSize: ab(14), lineHeight: ab(18), color: V2.ink },
  capsuleBottom: { fontFamily: V2_FONT.regular, fontSize: ab(12), lineHeight: ab(16), color: V2.ink2 },
  resultsBody: { paddingHorizontal: PAD, paddingTop: ab(20) },
  skTitle: { marginTop: ab(26), marginBottom: ab(10) },
  skRow: { height: ab(64), justifyContent: 'center' },
  morph: { position: 'absolute', backgroundColor: V2.bg, overflow: 'hidden', ...V2_SHADOW.float },
  morphText: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', paddingHorizontal: ab(16) },
  resultsCount: { ...V2_TYPE.meta },
  group: { marginTop: ab(20) },
  groupTitle: { ...V2_TYPE.sectionTitle, marginBottom: ab(4) },
});

/**
 * Il livello della ricerca sopra la tab bar (piano 005): niente rotta, il pannello si monta all'apertura e si
 * smonta quando è tornato capsula. Prende i tocchi solo mentre è aperto.
 */
// Memo: quando l'Host cambia solo i tocchi (chiusura), il pannello non si ridisegna mentre la molla corre.
const Panel = memo(BookingSearchPanel);

export function BookingSearchHost() {
  const st = useSyncExternalStore(bookingSearch.subscribe, bookingSearch.get);
  // Le tab si smontano col pannello aperto (es. REG-981: «App bloccata» a metà ricerca porta alla schermata di
  // blocco): lo stato del pannello vive fuori dai componenti, quindi si chiude qui. Senza, al rientro la capsula
  // della Home resterebbe nascosta (`capsuleHidden` a 1) e «Prenota una guida» non si vedrebbe più.
  useEffect(() => () => bookingSearch.dismiss(), []);
  if (!st.open) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={st.closing ? 'none' : 'auto'}>
      <Panel key={st.seq} />
    </View>
  );
}
