import { formatDrivingTime } from '../utils/date';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View, type ViewToken } from 'react-native';
import Animated from 'react-native-reanimated';
import { StatusBar } from 'expo-status-bar';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { Button, Cascade, CascadeItem, EmptyMoment, FilterPager, RowCard, SkEmptyMoment, SkGuideDone, SkGuideUpcoming, useBonesShape } from '../components/v2';
import { firstName } from '../components/studentLesson/LessonSheetParts';
import { ROUTE_PAPER, RouteThumb, ZoneTile } from '../components/studentLesson/RouteThumb';
import { useTabBarOverlap } from '../components/tabBarSpace';
import { useSession } from '../context/SessionContext';
import { GroupDots, initialsOf } from '../components/studentLesson/GroupDots';
import { DateTile } from '../components/studentLesson/DateTile';
import { useAppointments } from '../hooks/queries/useAppointments';
import { studentHistoryParams } from '../hooks/useStudentHistory';
import { useAutoscuolaSettings } from '../hooks/queries/useAutoscuolaSettings';
import { useBookingOptions } from '../hooks/queries/useBookingOptions';
import { useStudentSwaps } from '../hooks/useStudentSwaps';
import { useStudentLessonActions } from '../hooks/useStudentLessonActions';
import { HOME_MOVE, rowExit, useHeldUpcoming } from './allievoHome/homeMotion';
import { showNotice } from '../feedback/notice';
import { guideLevelStore } from '../stores/guideLevelStore';
import { guideSeenStore, useGuideSeenVersion } from '../stores/guideSeenStore';
import { formatKm, formatMinutes } from '../road/format';
import { doneLessonStore } from '../stores/doneLessonStore';
import { V2, V2_GUTTER, V2_RADIUS_SMALL, V2_THUMB, V2_TYPE, ab } from '../theme/v2';
import { isCompanyManualMode } from '../utils/lessonPayments';
import { studentEvaluationLevels, type StudentEvaluationLevel } from '../utils/evaluationSheet';
import {
  isAwaitingOutcome,
  isDoneLesson,
  isExamLesson,
  isPastLesson,
  isUpcomingLesson,
  LESSON_STATUS_LINE,
  lessonMinutes,
  lessonPayment,
  lessonStatus,
  lessonTypeWord,
  durationWords,
  monthLong,
  scoreWord,
  timeRangeWords,
  weekdayWord,
} from '../utils/studentLessons';
import { fetchRoadForAppointment, roadForAppointmentKey } from './StudentDoneLessonSheet';
import type { AutoscuolaAppointmentWithRelations } from '../types/regloApi';
const PERSONE = require('../../assets/icons3d-ai/persone.png');
const MOTO_ART = require('../../assets/icons3d-ai/moto.png');


/** Il pagellino è la stella (14/12/2026, Tiziano: la cartellina resta solo all'esame). */
const PAGELLINO = require('../../assets/vita/stella.png');

/** Guide fatte mostrate prima di «Mostra tutte». */
const DONE_PREVIEW = 8;
/** Percorsi Road pronti in cache prima del tocco (le ultime guide fatte). */
const ROAD_PREFETCH = 6;
/** Le righe più in alto chiedono il percorso subito; le altre quando entrano a schermo (`roadWanted`). */
const ROAD_THUMB_FETCH = 12;
/** Righe-guida oltre l'ultima visibile che chiedono già il percorso: arrivano a schermo con la miniatura pronta. */
const ROAD_AHEAD = 4;
const ROAD_STALE = 10 * 60 * 1000;

/**
 * Le guide fatte che hanno chiesto il percorso Road per la miniatura (22/12/2026). Prima lo chiedevano solo le
 * prime 12 righe: più giù restava la casetta («guida senza Road») finché il dettaglio non riempiva la cache.
 * Ora ogni riga lo chiede quando entra a schermo (più un piccolo anticipo). Lo stato sta qui fuori, per id: si
 * ridisegna solo la riga che si accende, mai la lista, e niente fetch a raffica (una volta accesa resta accesa).
 */
const roadWanted = (() => {
  const ids = new Set<string>();
  const listeners = new Set<() => void>();
  return {
    has: (id: string) => ids.has(id),
    add(next: string[]) {
      const fresh = next.filter((id) => !ids.has(id));
      if (!fresh.length) return;
      fresh.forEach((id) => ids.add(id));
      listeners.forEach((fn) => fn());
    },
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
  };
})();
const ROAD_VIEWABILITY = { itemVisiblePercentThreshold: 1 };

type View2 = 'done' | 'upcoming' | 'missed';
// Fisse fuori dal render: le pill non si ridisegnano a ogni cambio della schermata.
const VIEW_OPTIONS: Array<{ value: View2; label: string }> = [
  // Niente puntino sulla pill «Fatte» (Tiziano 13/12/2026): il nuovo si vede nelle righe.
  { value: 'done', label: 'Fatte' },
  { value: 'upcoming', label: 'In programma' },
  // Annullate dall'allievo + assenze, mai dentro «Fatte» (24/12/2026, come «Le tue guide»).
  { value: 'missed', label: 'Non svolte' },
];
type DoneItem =
  | { kind: 'more'; key: string; count: number; target: 'done' | 'missed' }
  | { kind: 'month'; key: string; title: string }
  | { kind: 'lesson'; key: string; lesson: AutoscuolaAppointmentWithRelations; index: number };

/** Il contenuto sotto le capsule: esce in 70 ms, cambia elenco da invisibile, rientra in 130 ms (200 in tutto). */

/** Righe di un elenco di guide passate: mesi come titoli, le prime `DONE_PREVIEW` e «Mostra tutte». */
function buildDoneItems(list: AutoscuolaAppointmentWithRelations[], showAll: boolean, target: 'done' | 'missed'): DoneItem[] {
  const shown = showAll ? list : list.slice(0, DONE_PREVIEW);
  const items: DoneItem[] = [];
  let month = '';
  shown.forEach((l, index) => {
    const d = new Date(l.startsAt);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    if (key !== month) {
      const label = monthLong(l.startsAt) + (d.getFullYear() !== new Date().getFullYear() ? ` ${d.getFullYear()}` : '');
      items.push({ kind: 'month', key: `m-${key}`, title: label.charAt(0).toUpperCase() + label.slice(1) });
      month = key;
    }
    // Le non svolte non hanno percorso Road: niente richiesta anticipata della miniatura.
    items.push({ kind: 'lesson', key: l.id, lesson: l, index: target === 'done' ? index : ROAD_THUMB_FETCH });
  });
  if (!showAll && list.length > DONE_PREVIEW) items.push({ kind: 'more', key: 'more', count: list.length, target });
  return items;
}

/** Guida fatta col pagellino o la nota dell'istruttore: quella che può avere il puntino «nuovo». */
const hasFeedback = (l: AutoscuolaAppointmentWithRelations) =>
  lessonStatus(l) === 'completed' &&
  ((l.evaluations ?? []).some((e) => !e.notApplicable && e.score != null) || !!l.notes?.trim());

// ── «Come stai andando»: riga-card (tavola 82) ──────────────────────────────

const ProgressCard = memo(function ProgressCard({ items, onPress }: { items: StudentEvaluationLevel[]; onPress: () => void }) {
  const ratio = (i: StudentEvaluationLevel) => i.score / i.scaleMax;
  const weak = items.filter((i) => scoreWord(i.score, i.scaleMax) !== 'Bene').sort((a, b) => ratio(a) - ratio(b));
  const good = items.length - weak.length;
  const headline =
    good === items.length
      ? items.length === 1
        ? 'Bene, per ora'
        : 'Bene in tutte le voci'
      : `Bene in ${good} ${good === 1 ? 'voce' : 'voci'} su ${items.length}`;
  const lead = weak.length
    ? `Da rifinire: ${weak
        .slice(0, 3)
        .map((i) => i.label.charAt(0).toLowerCase() + i.label.slice(1))
        .join(', ')}`
    : headline;
  return (
    <RowCard
      icon={PAGELLINO}
      title="Come stai andando"
      // Due righe al massimo: solo la riga più utile (ciò che c'è da rifinire, o «Bene in tutte le voci»).
      lead={lead}
      onPress={onPress}
      style={s.progress}
      testID="guide-progress"
    />
  );
});

// ── Le guide fatte: righe con la miniatura (B) ───────────────────────────────

const THUMB = V2_THUMB.row;
/** Guide vuota: la leva del cambio 3D (`icons3d-ai/leva`, PNG ritagliato 365 × 525 @3x), alta 150. */
const LEVA = require('../../assets/icons3d-ai/leva.png');
const LEVA_H = ab(150);
const LEVA_W = Math.round((LEVA_H * 365) / 525);
/** Zoom nativo (iOS 18+ via `Link.AppleZoom`; su iOS più vecchi expo-router fa un push normale). */
const ZOOM = Platform.OS === 'ios';

/** Una guida fatta: miniatura del percorso (o l'auto a linea), giorno e tipo, poi «Da pagare · durata · istruttore · km». */
const DoneRow = memo(function DoneRow({
  lesson,
  fresh,
  fetchRoad,
  roadVisible,
  companyId,
  manualMode,
  myInitials,
  onOpen,
}: {
  lesson: AutoscuolaAppointmentWithRelations;
  /** Pagellino o nota non ancora aperti: puntino lime sulla miniatura. */
  fresh: boolean;
  fetchRoad: boolean;
  roadVisible: boolean;
  companyId: string | null;
  manualMode: boolean;
  myInitials: string;
  onOpen: (lesson: AutoscuolaAppointmentWithRelations, navigate: boolean) => void;
}) {
  const completed = lessonStatus(lesson) === 'completed';
  const [pressed, setPressed] = useState(false);
  const wanted = useSyncExternalStore(roadWanted.subscribe, () => roadWanted.has(lesson.id));
  const road = useQuery({
    queryKey: roadForAppointmentKey(companyId, lesson.id),
    queryFn: () => fetchRoadForAppointment(lesson.id),
    enabled: roadVisible && completed && (fetchRoad || wanted),
    staleTime: ROAD_STALE,
  }).data;
  // Finché il server non ha risposto la miniatura resta sul fondo carta (poi il percorso entra in dissolvenza,
  // 200 ms): la casetta solo quando la risposta dice che il Road non c'è, mai «in attesa».
  const waitingRoad = roadVisible && completed && road === undefined;

  const payment = lessonPayment(lesson, manualMode);
  const statusLine = LESSON_STATUS_LINE[lessonStatus(lesson)] ?? null;
  const d = new Date(lesson.startsAt);
  const type = lessonTypeWord(lesson);
  const isGroup = !!lesson.groupLessonId;
  const typeShort = type === 'Guida di gruppo moto' ? 'gruppo moto' : type === 'Guida di gruppo' ? 'di gruppo' : type.toLowerCase();
  const title = `${weekdayWord(lesson.startsAt)} ${d.getDate()}${type === 'Guida' ? '' : ` · ${typeShort}`}`;
  // REG-801: nella guida di gruppo coi turni conta quanto ha guidato lui sul totale.
  const turns = road?.mode === 'group' && road.outing?.mine.length ? road.outing : null;
  // In nero solo ciò che c'è da fare («Da pagare»); lo stato (assente, annullata) apre la riga in grigio.
  const due = payment === 'due';
  const rest = [
    !due && statusLine ? statusLine.label : null,
    turns ? `${formatMinutes(road!.durationSec)} min su ${formatMinutes(turns.durationSec)}` : durationWords(lessonMinutes(lesson)),
    isGroup ? null : firstName(lesson.instructor?.name),
    road && road.track.length > 1 && !turns ? `${formatKm(road.distanceMeters)} km` : null,
    due && statusLine ? statusLine.label : null,
  ]
    .filter(Boolean)
    .join(' · ');

  // Fase 4 (tavole 91–92): su iOS la guida si apre con lo zoom nativo. Con il
  // percorso la sorgente è la sola miniatura (piatta) e si allarga nella
  // copertina mappa; senza percorso è la riga intera, che diventa la pagina.
  const routeThumb = !!road && road.track.length > 1;
  const thumbArt = routeThumb ? (
    <RouteThumb
      track={road!.track}
      segments={road!.mode === 'group' ? road!.segments : undefined}
      under={road!.mode === 'group' && road!.outing?.mine.length ? road!.outing.track : undefined}
    />
  ) : waitingRoad ? null : isGroup ? (
    // Piano 016 fase 7: la guida di gruppo senza percorso ha le sue persone (moto: la moto), non la zona.
    <Image source={type === 'Guida di gruppo moto' ? MOTO_ART : PERSONE} style={s.groupArt} resizeMode="contain" accessibilityIgnoresInvertColors />
  ) : (
    <ZoneTile />
  );
  const inner = (
    <>
      <View style={s.thumbWrap}>
        {ZOOM && routeThumb ? (
          <Link.AppleZoom>
            <View collapsable={false} style={s.thumb}>
              {thumbArt}
            </View>
          </Link.AppleZoom>
        ) : (
          <View style={s.thumb}>{thumbArt}</View>
        )}
      </View>
      <View style={s.doneText}>
        <Text style={s.doneTitle} numberOfLines={1}>
          {title}
        </Text>
        <View style={s.doneSubRow}>
          {isGroup ? (
            <GroupDots
              count={road?.outing?.present ?? lesson.groupLessonFilled}
              initials={myInitials}
              size={20}
              instructor={
                lesson.instructor?.name ? { id: lesson.instructor.userId ?? lesson.instructor.id, name: lesson.instructor.name } : null
              }
            />
          ) : null}
          <Text style={s.doneSub} numberOfLines={1}>
            {due ? <Text style={s.todo}>Da pagare</Text> : null}
            {due && rest ? ' · ' : ''}
            {rest}
          </Text>
        </View>
      </View>
      <Ionicons name="chevron-forward" size={20} color={V2.ink2} />
    </>
  );
  // La disposizione in riga sta su una View interna: `Link asChild` (Slot di expo-router)
  // appiattisce lo stile del figlio e uno stile a funzione si perdeva (riga impilata).
  // Ogni figlio diretto di uno Slot (`Link asChild`, `Link.AppleZoom*`) vuole UN oggetto, mai un array.
  const row = (
    <Pressable
      onPress={ZOOM ? undefined : () => onOpen(lesson, true)}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={s.doneRowShell}
      accessibilityRole="button"
      accessibilityLabel={`${title}${fresh ? ', pagellino nuovo' : ''}, ${due ? 'da pagare, ' : ''}${rest}`}
      testID={`guide-done-${lesson.id}`}
    >
      {ZOOM && !routeThumb ? (
        <Link.AppleZoom>
          <View collapsable={false} style={StyleSheet.flatten([s.doneRowZoom, pressed && s.pressed])}>
            {inner}
          </View>
        </Link.AppleZoom>
      ) : (
        <View style={[s.doneRow, pressed && s.pressed]}>{inner}</View>
      )}
    </Pressable>
  );
  if (!ZOOM) return row;
  // Il Link naviga; prima `onOpen` prepara la pagina (seed) senza spingerla.
  return (
    <Link href="/(tabs)/guide/lesson" onPress={() => onOpen(lesson, false)} asChild>
      {row}
    </Link>
  );
});

// ── In programma: card con la data (tavola 82) ───────────────────────────────

const UpcomingCard = memo(function UpcomingCard({
  lesson,
  next,
  swapAsked,
  onPress,
}: {
  lesson: AutoscuolaAppointmentWithRelations;
  /** La prossima guida: il giorno nel cerchio lime, una volta sola. */
  next: boolean;
  swapAsked: boolean;
  onPress: (lesson: AutoscuolaAppointmentWithRelations) => void;
}) {
  const d = new Date(lesson.startsAt);
  const who = firstName(lesson.instructor?.name);
  const group = !!lesson.groupLessonId;
  const day = `${weekdayWord(lesson.startsAt)} ${d.getDate()} ${monthLong(lesson.startsAt)}`;
  // Piano 016 fase 7: la guida di gruppo si riconosce a colpo d'occhio come su Airbnb un'esperienza da una casa:
  // miniatura sua (le persone; il gruppo moto la moto) al posto della data e il titolo che dice cosa è; il giorno
  // scende nel sottotitolo. Le singole restano con la data in tessera e il giorno come titolo.
  const type = lessonTypeWord(lesson);
  const sub = swapAsked
    ? `${timeRangeWords(lesson)} · in attesa di un compagno`
    : group
      ? [day, timeRangeWords(lesson)].join(' · ')
      : [timeRangeWords(lesson), who ? `con ${who}` : 'istruttore da assegnare'].join(' · ');
  return (
    <RowCard
      thumb={
        group ? (
          <View style={s.groupThumb}>
            <Image source={type === 'Guida di gruppo moto' ? MOTO_ART : PERSONE} style={s.groupArt} resizeMode="contain" accessibilityIgnoresInvertColors />
          </View>
        ) : (
          <DateTile iso={lesson.startsAt} next={next} />
        )
      }
      title={group ? (who ? `${type} con ${who}` : type) : day}
      subtitle={sub}
      onPress={() => onPress(lesson)}
      style={s.upCard}
      testID={`upcoming-${lesson.id}`}
    />
  );
});

/**
 * Tab «Guide» dell'allievo (v2, tavola 82 approvata da Tiziano il 13/12/2026):
 * capsule «Fatte · In programma» in cima (le «Today · Upcoming» di Airbnb Host:
 * la scelta grigio scuro, trascinabili), poi il titolo grande e l'elenco.
 * - «Fatte» (di default): «Come stai andando» in riga-card (col pagellino
 *   condiviso; apre `guide/level`), il riepilogo in una riga, le guide per mese
 *   a righe con la miniatura del percorso. Tocco → `guide/lesson`.
 * - «In programma»: le guide future in card con la data; la prossima ha il
 *   giorno nel cerchio lime. Stesse azioni di sempre (`useStudentLessonActions`).
 *   La Home ci arriva con `?view=upcoming`.
 * - «Non svolte» (24/12/2026, regola unica con «Le tue guide» e la scheda
 *   allievo): annullate dall'allievo e assenze, che prima stavano dentro
 *   «Fatte». Stesse righe, stesso foglio al tocco, il conteggio in una riga.
 * Lime solo dove Airbnb mette il rosa: voce attiva della tab bar, giorno della
 * prossima guida, puntino «nuovo» (pagellino o nota non ancora aperti) sulla
 * capsula «Fatte». Sulla miniatura della riga niente puntino (Tiziano, 13/12/2026).
 */
export function StudentGuideScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const barOverlap = useTabBarOverlap();
  const { user, activeCompanyId } = useSession();
  const studentId = user?.id ?? null;
  const [showAllDone, setShowAllDone] = useState(false);
  const [showAllMissed, setShowAllMissed] = useState(false);
  /** La pill scelta (il cambio di contenuto lo fa `FilterPager`). */
  const [tab, setTab] = useState<View2>('done');
  const { view, at } = useLocalSearchParams<{ view?: string; at?: string }>();
  useEffect(() => {
    if (view === 'upcoming' || view === 'done' || view === 'missed') setTab(view);
  }, [view, at]);

  const settings = useAutoscuolaSettings().data ?? null;
  const manualMode = isCompanyManualMode(settings);
  const notesShared = settings?.studentNotesEnabled === true;
  const roadVisible = notesShared && settings?.roadEnabled === true;

  // Tre anni indietro, quattro mesi avanti: lo storico intero (stessa chiave del Profilo).
  const params = useMemo(() => studentHistoryParams(studentId), [studentId]);
  const query = useAppointments(params);
  const all = useMemo(() => query.data ?? [], [query.data]);
  const ready = !!query.data || query.isError;

  const upcoming = useMemo(
    () =>
      all
        .filter((l) => isUpcomingLesson(l) && !isExamLesson(l))
        .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()),
    [all],
  );
  const past = useMemo(
    () => all.filter((l) => isPastLesson(l)).sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime()),
    [all],
  );
  // Svolte: anche quelle finite che aspettano l'esito dell'istruttore.
  const done = useMemo(() => past.filter((l) => isDoneLesson(l) || isAwaitingOutcome(l)), [past]);
  // Non svolte: il resto delle passate, cioè annullate dall'allievo e assenze (`isPastLesson`).
  const missed = useMemo(() => past.filter((l) => !(isDoneLesson(l) || isAwaitingOutcome(l))), [past]);

  const recap = useMemo(() => {
    const minutes = done.reduce((sum, l) => sum + (lessonMinutes(l) ?? 0), 0);
    const oldest = done[done.length - 1];
    let since: string | null = null;
    if (oldest) {
      const d = new Date(oldest.startsAt);
      since = `da ${monthLong(oldest.startsAt)}${d.getFullYear() !== new Date().getFullYear() ? ` ${d.getFullYear()}` : ''}`;
    }
    return { count: done.length, minutes, since };
  }, [done]);

  // «Come stai andando»: l'ultimo voto di ogni voce (solo col pagellino condiviso).
  const levels = useMemo(() => (notesShared ? studentEvaluationLevels(done) : null), [done, notesShared]);

  // Puntino «nuovo»: pagellini e note non ancora aperti (salvati sul telefono).
  const seenVersion = useGuideSeenVersion();
  useEffect(() => {
    if (studentId) guideSeenStore.load(studentId);
  }, [studentId]);
  const withFeedback = useMemo(() => (notesShared ? past.filter(hasFeedback) : []), [past, notesShared]);
  useEffect(() => {
    if (query.data && guideSeenStore.ready()) guideSeenStore.baseline(withFeedback.map((l) => l.id));
  }, [query.data, withFeedback, seenVersion]);
  const freshIds = useMemo(() => {
    void seenVersion;
    return new Set(withFeedback.filter((l) => guideSeenStore.isNew(l.id)).map((l) => l.id));
  }, [withFeedback, seenVersion]);

  // Percorsi delle ultime guide in cache: il foglio si apre già con la mappa.
  useEffect(() => {
    if (!roadVisible) return;
    done
      .filter((l) => lessonStatus(l) === 'completed')
      .slice(0, ROAD_PREFETCH)
      .forEach((l) =>
        queryClient.prefetchQuery({
          queryKey: roadForAppointmentKey(activeCompanyId, l.id),
          queryFn: () => fetchRoadForAppointment(l.id),
          staleTime: ROAD_STALE,
        }),
      );
  }, [roadVisible, done, queryClient, activeCompanyId]);

  // Una guida annullata dal foglio sparisce quando la tab torna a schermo, non dietro il foglio.
  const focused = useIsFocused();
  const { shown: shownUpcoming } = useHeldUpcoming(upcoming, ready, focused);
  // Stato vuoto già noto (cache): lo skeleton ha la forma del momento (piano 013).
  const doneEmptyBones = useBonesShape(ready && !done.length);
  const missedEmptyBones = useBonesShape(ready && !missed.length);
  const upcomingEmptyBones = useBonesShape(ready && !shownUpcoming.length);
  const myInitials = initialsOf(user?.name);

  // REG-842: guide «Presente» per la richiesta di recensione alla chiusura del foglio.
  const completedCount = useMemo(
    () => done.filter((l) => lessonStatus(l) === 'completed' && !isExamLesson(l)).length,
    [done],
  );
  const openDone = useCallback(
    (lesson: AutoscuolaAppointmentWithRelations, navigate: boolean) => {
      doneLessonStore.set({ lesson, manualMode, roadVisible, completedCount });
      // Su iOS naviga il `Link` della riga (zoom nativo): qui solo il seed.
      if (navigate) router.push('/(tabs)/guide/lesson');
      // Il puntino si spegne dietro il foglio, non sotto il dito.
      setTimeout(() => guideSeenStore.markSeen(lesson.id), 400);
    },
    [manualMode, roadVisible, completedCount, router],
  );
  const bookingOptions = useBookingOptions(studentId).data ?? null;
  const swapEnabled = (bookingOptions?.swapEnabled ?? settings?.swapEnabled) === true;
  const { myOffers } = useStudentSwaps({ enabled: swapEnabled });
  const mySwapByAppointment = useMemo(() => new Map(myOffers.map((o) => [o.appointmentId, o.id])), [myOffers]);
  const { openUpcoming: openUpcomingLesson } = useStudentLessonActions({
    stack: 'guide',
    studentId,
    settings,
    swapEnabled,
    canCancel: bookingOptions?.studentCancellationEnabled === true,
    mySwapByAppointment,
    notice: showNotice,
  });
  const openNext = useCallback((l: AutoscuolaAppointmentWithRelations) => openUpcomingLesson(l, all), [openUpcomingLesson, all]);
  const openLevel = useCallback(() => {
    if (!levels?.items.length) return;
    guideLevelStore.set(levels.items);
    router.push('/(tabs)/guide/level');
  }, [levels, router]);

  // «Fatte» = solo le svolte; «Non svolte» = annullate dall'allievo + assenze (24/12/2026, stessa regola di
  // «Le tue guide» e della scheda allievo). Due elenchi a sé, stesse righe e stesso foglio al tocco.
  const doneItems = useMemo(() => buildDoneItems(done, showAllDone, 'done'), [done, showAllDone]);
  const missedItems = useMemo(() => buildDoneItems(missed, showAllMissed, 'missed'), [missed, showAllMissed]);
  // Le righe di «Fatte» e «Non svolte» restano montate anche con un'altra pill davanti: mai smontate e rimontate.
  const listData = useMemo(() => (!ready ? [] : doneItems), [ready, doneItems]);
  const missedData = useMemo(() => (!ready ? [] : missedItems), [ready, missedItems]);
  // Le righe che entrano a schermo (e le prossime ROAD_AHEAD) chiedono il loro percorso. Callback stabile (la
  // FlatList non accetta di cambiarla): legge la lista da un ref.
  const listRef = useRef(listData);
  listRef.current = listData;
  const onViewable = useRef(({ viewableItems }: { viewableItems: ViewToken<DoneItem>[] }) => {
    const data = listRef.current;
    let last = -1;
    const ids: string[] = [];
    viewableItems.forEach((v) => {
      if (v.item?.kind === 'lesson') ids.push(v.item.lesson.id);
      if (v.index != null && v.index > last) last = v.index;
    });
    for (let i = last + 1, n = 0; i < data.length && n < ROAD_AHEAD; i++) {
      const it = data[i];
      if (it.kind === 'lesson') {
        ids.push(it.lesson.id);
        n++;
      }
    }
    roadWanted.add(ids);
  }).current;

  const renderItem = useCallback(
    ({ item, index }: { item: DoneItem; index: number }) => (
      <CascadeItem index={1 + index}>{renderDone(item)}</CascadeItem>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [manualMode, openDone, roadVisible, activeCompanyId, myInitials, freshIds],
  );
  const renderDone = (item: DoneItem) =>
      item.kind === 'more' ? (
        <View style={s.more}>
          <Button
            label={`Mostra tutte le ${item.count} guide`}
            variant="secondary"
            onPress={() => (item.target === 'missed' ? setShowAllMissed(true) : setShowAllDone(true))}
            testID={item.target === 'missed' ? 'guide-missed-all' : 'guide-done-all'}
          />
        </View>
      ) : item.kind === 'month' ? (
        <Text style={s.month} accessibilityRole="header">
          {item.title}
        </Text>
      ) : (
        <View style={s.rowWrap}>
          <DoneRow
            lesson={item.lesson}
            fresh={freshIds.has(item.lesson.id)}
            fetchRoad={item.index < ROAD_THUMB_FETCH}
            roadVisible={roadVisible}
            companyId={activeCompanyId}
            manualMode={manualMode}
            myInitials={myInitials}
            onOpen={openDone}
          />
        </View>
      );

  // Titolo grande sopra, pill di filtro sotto (piano 007; dal 15/12/2026 `FilterPager`): le pill scorrono col
  // titolo finché arrivano in cima, poi restano ferme. «Fatte» e «In programma» sono due elenchi a sé, sempre
  // montati, ognuno col suo scorrimento: il cambio è una dissolvenza incrociata, senza righe rimontate né salti.
  const title = (
    <Text style={s.title} accessibilityRole="header">
      Guide
    </Text>
  );
  // Skeleton (piano 013): la forma di ogni elenco nel flusso finché le guide non ci sono, sotto la regia di una
  // `Cascade` per pagina (respiro e dissolvenza unici di tutte le schermate).

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <FilterPager<View2>
        options={VIEW_OPTIONS}
        value={tab}
        onChange={setTab}
        testID="guide-view"
        renderPage={(key, page) =>
          key === 'missed' ? (
            <Cascade fast={ready} pending={!ready}>
            <Animated.FlatList
              style={StyleSheet.absoluteFill}
              contentContainerStyle={{ paddingTop: page.contentTop, paddingBottom: barOverlap + ab(32) }}
              onScroll={page.onScroll}
              scrollEventThrottle={16}
              data={missedData}
              keyExtractor={(item) => item.key}
              renderItem={renderItem}
              ListHeaderComponent={
                <View style={s.head}>
                  {title}
                  {page.slot}
                  <CascadeItem index={0} bones={missedEmptyBones ? <SkEmptyMoment artW={LEVA_W} artH={LEVA_H} style={s.emptyMoment} /> : <SkGuideDone card={false} />}>
                  {!ready ? null : (
                    missed.length ? (
                      <Text style={[s.recap, s.recapFirst]}>
                        {missed.length} {missed.length === 1 ? 'guida non svolta' : 'guide non svolte'}
                      </Text>
                    ) : (
                      <EmptyMoment
                        art={LEVA}
                        artW={LEVA_W}
                        artH={LEVA_H}
                        title="Nessuna guida non svolta"
                        line="Qui trovi le guide che annulli e quelle a cui non ti presenti."
                        style={s.emptyMoment}
                        testID="guide-missed-empty"
                      />
                    )
                  )}
                  </CascadeItem>
                </View>
              }
              showsVerticalScrollIndicator={false}
              initialNumToRender={12}
              windowSize={7}
              testID="guide-screen-missed"
            />
            </Cascade>
          ) : key === 'done' ? (
            <Cascade fast={ready} pending={!ready}>
            <Animated.FlatList
              style={StyleSheet.absoluteFill}
              contentContainerStyle={{ paddingTop: page.contentTop, paddingBottom: barOverlap + ab(32) }}
              onScroll={page.onScroll}
              scrollEventThrottle={16}
              data={listData}
              keyExtractor={(item) => item.key}
              renderItem={renderItem}
              ListHeaderComponent={
                <View style={s.head}>
                  {title}
                  {page.slot}
                  <CascadeItem index={0} bones={doneEmptyBones ? <SkEmptyMoment artW={LEVA_W} artH={LEVA_H} style={s.emptyMoment} /> : <SkGuideDone card={notesShared} />}>
                  {!ready ? null : (
                    done.length ? (
                    <View>
                      {levels?.items.length ? <ProgressCard items={levels.items} onPress={openLevel} /> : null}
                      <Text style={[s.recap, !levels?.items.length && s.recapFirst]}>
                        {recap.count} {recap.count === 1 ? 'guida' : 'guide'}
                        {recap.minutes ? ` · ${formatDrivingTime(recap.minutes)} al volante` : ''}
                        {recap.since ? ` · ${recap.since}` : ''}
                      </Text>
                    </View>
                    ) : (
                      // Tavola `guide2.png` (Tiziano 16/12/2026): solo il momento, niente bottone.
                      <EmptyMoment
                        art={LEVA}
                        artW={LEVA_W}
                        artH={LEVA_H}
                        title="Nessuna guida fatta"
                        line="Dopo la prima guida qui trovi percorso e pagellino."
                        style={s.emptyMoment}
                        testID="guide-done-empty"
                      />
                    )
                  )}
                  </CascadeItem>
                </View>
              }
              showsVerticalScrollIndicator={false}
              initialNumToRender={12}
              windowSize={7}
              onViewableItemsChanged={onViewable}
              viewabilityConfig={ROAD_VIEWABILITY}
              testID="guide-screen"
            />
            </Cascade>
          ) : (
            <Animated.ScrollView
              style={StyleSheet.absoluteFill}
              contentContainerStyle={{ paddingTop: page.contentTop, paddingBottom: barOverlap + ab(32) }}
              onScroll={page.onScroll}
              scrollEventThrottle={16}
              showsVerticalScrollIndicator={false}
              testID="guide-screen-upcoming"
            >
              <View style={s.head}>
                {title}
                {page.slot}
                <Cascade fast={ready} pending={!ready}>
                <CascadeItem index={0} bones={upcomingEmptyBones ? <SkEmptyMoment artW={LEVA_W} artH={LEVA_H} lines={2} style={s.emptyMoment} /> : <SkGuideUpcoming />}>
                {!ready ? null : (
                  <View>
                    {shownUpcoming.length ? (
                      shownUpcoming.map((l, i) => (
                        // Una guida annullata si dissolve e le altre risalgono (REG-792).
                        <Animated.View key={l.id} exiting={rowExit} layout={HOME_MOVE}>
                          <UpcomingCard lesson={l} next={i === 0} swapAsked={mySwapByAppointment.has(l.id)} onPress={openNext} />
                        </Animated.View>
                      ))
                    ) : (
                      // Tavola `guide2.png` (Tiziano 16/12/2026): solo il momento, niente bottone (si prenota
                      // dalla capsula della Home: il momento grande sta nelle tab senza capsula, §3.4bis).
                      <EmptyMoment
                        art={LEVA}
                        artW={LEVA_W}
                        artH={LEVA_H}
                        title="Nessuna guida in programma"
                        line="Quando ne prenoti una la trovi qui, con istruttore e luogo."
                        style={s.emptyMoment}
                        testID="guide-upcoming-empty"
                      />
                    )}
                  </View>
                )}
                </CascadeItem>
                </Cascade>
              </View>
            </Animated.ScrollView>
          )
        }
      />
    </View>
  );
}

const s = StyleSheet.create({
  groupArt: { width: '66%', height: '66%' },
  groupThumb: { flex: 1, backgroundColor: '#F7F7F7', alignItems: 'center', justifyContent: 'center' },
  root: { flex: 1, backgroundColor: V2.bg },
  head: { paddingHorizontal: V2_GUTTER, paddingTop: ab(10) },
  title: { ...V2_TYPE.largeTitle },
  // Tavola `guide2.png`: la leva a 250 dal bordo dello schermo, ~80 sotto le pill.
  emptyMoment: { marginTop: ab(80), marginHorizontal: -V2_GUTTER },
  pressed: { opacity: 0.6 },

  progress: { marginTop: ab(16) },
  recap: { ...V2_TYPE.meta, marginTop: ab(20) },
  recapFirst: { marginTop: ab(12) },
  month: { ...V2_TYPE.sectionTitle, paddingHorizontal: V2_GUTTER, paddingTop: ab(26), paddingBottom: ab(4) },
  more: { paddingHorizontal: V2_GUTTER, paddingTop: ab(16) },
  rowWrap: { paddingHorizontal: V2_GUTTER },

  // Tavola 82: righe alte 76 (il passo delle righe di dettaglio v2).
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: ab(16), minHeight: ab(76) },
  // Senza percorso la sorgente dello zoom è la riga intera: fondo bianco pieno (piatta, niente ombra).
  doneRowShell: { minHeight: ab(76) },
  doneRowZoom: { flexDirection: 'row', alignItems: 'center', gap: ab(16), minHeight: ab(76), backgroundColor: V2.bg },
  thumbWrap: { width: THUMB, height: THUMB },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: V2_RADIUS_SMALL,
    backgroundColor: ROUTE_PAPER,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  doneText: { flex: 1, minWidth: 0 },
  doneTitle: { ...V2_TYPE.body, lineHeight: 20 },
  doneSubRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  doneSub: { ...V2_TYPE.meta, flexShrink: 1 },
  todo: { color: V2.ink },

  upCard: { marginTop: ab(16) },

});
