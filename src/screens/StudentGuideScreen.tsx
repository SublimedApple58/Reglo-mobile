import { formatDrivingTime } from '../utils/date';
import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { Bone, Button, Capsules, NewDot, RowCard, SkeletonPulse } from '../components/v2';
import { firstName } from '../components/studentLesson/LessonSheetParts';
import { useTabBarOverlap } from '../components/tabBarSpace';
import { useSession } from '../context/SessionContext';
import { GroupDots, initialsOf } from '../components/studentLesson/GroupDots';
import { useAppointments } from '../hooks/queries/useAppointments';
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
import { V2, V2_GUTTER, V2_RADIUS, V2_RADIUS_SMALL, V2_THUMB, V2_TYPE, ab } from '../theme/v2';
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
import type { AutoscuolaAppointmentWithRelations, RoadDetail } from '../types/regloApi';

const STELLA = require('../../assets/vita/stella.png');

const IN = FadeIn.duration(200).reduceMotion(ReduceMotion.Never);
const OUT = FadeOut.duration(150).reduceMotion(ReduceMotion.Never);
const THUMB_IN = FadeIn.duration(200).reduceMotion(ReduceMotion.Never);
/** Guide fatte mostrate prima di «Mostra tutte». */
const DONE_PREVIEW = 8;
/** Percorsi Road pronti in cache prima del tocco (le ultime guide fatte). */
const ROAD_PREFETCH = 6;
/** Le righe più in alto chiedono il percorso per la miniatura; le altre la usano solo se è già in cache. */
const ROAD_THUMB_FETCH = 12;
const ROAD_STALE = 10 * 60 * 1000;

type View2 = 'done' | 'upcoming';
type DoneItem =
  | { kind: 'more'; key: string; count: number }
  | { kind: 'month'; key: string; title: string }
  | { kind: 'lesson'; key: string; lesson: AutoscuolaAppointmentWithRelations; index: number };

/** Il contenuto sotto le capsule: esce in 70 ms, cambia elenco da invisibile, rientra in 130 ms (200 in tutto). */
const CONTENT_OUT = { duration: 70, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never } as const;
const CONTENT_IN = { duration: 130, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never } as const;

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
      icon={STELLA}
      title="Come stai andando"
      lead={lead}
      subtitle={weak.length ? headline : undefined}
      onPress={onPress}
      style={s.progress}
      testID="guide-progress"
    />
  );
});

// ── Le guide fatte: righe con la miniatura (B) ───────────────────────────────

const THUMB = V2_THUMB.row;
const THUMB_PAD = ab(12);

/** La traccia della guida dentro la tessera: proiezione piana, punti ridotti, nessuna mappa. */
const routePath = (track: RoadDetail['track'], segments?: RoadDetail['segments'], under?: Array<[number, number]>) => {
  const step = Math.max(1, Math.floor(track.length / 80));
  // REG-801: guida di gruppo = i tratti dell'allievo, staccati (ogni tratto riparte con «M»).
  const breaks = new Set<number>();
  let n = 0;
  for (const g of segments ?? []) {
    breaks.add(n);
    n += g.length;
  }
  const keep = track.map((_, i) => i % step === 0 || i === track.length - 1 || breaks.has(i) || breaks.has(i + 1));
  const starts: number[] = [];
  let k2 = 0;
  keep.forEach((on, i) => {
    if (!on) return;
    if (breaks.has(i) && k2 > 0) starts.push(k2);
    k2 += 1;
  });
  const pts = track.filter((_, i) => keep[i]);
  const lat0 = (pts[0][0] * Math.PI) / 180;
  const xy = pts.map(([lat, lng]) => [lng * Math.cos(lat0), -lat] as const);
  // Il giro dell'uscita entra nelle misure: i suoi tratti restano al loro posto dentro il giro.
  const uStep = Math.max(1, Math.floor((under?.length ?? 0) / 80));
  const uxy = (under ?? [])
    .filter((_, i, a) => i % uStep === 0 || i === a.length - 1)
    .map(([lat, lng]) => [lng * Math.cos(lat0), -lat] as const);
  const xs = [...xy, ...uxy].map((p) => p[0]);
  const ys = [...xy, ...uxy].map((p) => p[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const w = Math.max(...xs) - minX || 1e-6;
  const h = Math.max(...ys) - minY || 1e-6;
  const box = THUMB - THUMB_PAD * 2;
  const k = box / Math.max(w, h);
  const ox = THUMB_PAD + (box - w * k) / 2;
  const oy = THUMB_PAD + (box - h * k) / 2;
  const out = xy.map(([x, y]) => [ox + (x - minX) * k, oy + (y - minY) * k] as const);
  const d = out.map(([x, y], i) => `${i && !starts.includes(i) ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const underD =
    uxy.length > 1
      ? uxy.map(([x, y], i) => `${i ? 'L' : 'M'}${(ox + (x - minX) * k).toFixed(1)} ${(oy + (y - minY) * k).toFixed(1)}`).join('')
      : null;
  return { d, under: underD, start: out[0], end: out[out.length - 1] };
};

const RouteThumb = memo(function RouteThumb({
  track,
  segments,
  under,
}: {
  track: RoadDetail['track'];
  segments?: RoadDetail['segments'];
  /** REG-801: il giro dell'uscita di gruppo, in grigio sotto i tratti dell'allievo. */
  under?: Array<[number, number]>;
}) {
  const r = useMemo(() => routePath(track, segments, under), [track, segments, under]);
  return (
    <Animated.View entering={THUMB_IN}>
      <Svg width={THUMB} height={THUMB}>
        {r.under ? (
          <Path d={r.under} stroke="rgba(34,34,34,0.22)" strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        ) : null}
        <Path d={r.d} stroke="#FFFFFF" strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Path d={r.d} stroke={V2.ink} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {/* Tavola 92: nelle miniature i capi sono lime con l'anello nero; la fine ha il punto. */}
        <Circle cx={r.start[0]} cy={r.start[1]} r={4.5} fill={V2.lime} stroke={V2.ink} strokeWidth={1.5} />
        <Circle cx={r.end[0]} cy={r.end[1]} r={5} fill={V2.lime} stroke={V2.ink} strokeWidth={1.5} />
        <Circle cx={r.end[0]} cy={r.end[1]} r={1.6} fill={V2.ink} />
      </Svg>
    </Animated.View>
  );
});

/**
 * Tavola 93 (Tiziano 13/12/2026) — la guida senza percorso Road: una tessera
 * della zona quasi vuota (fondo carta, una strada, un filo di verde) con il pin
 * della casa IDENTICO a quello della mappa di Airbnb: disco #222 Ø 43 con la
 * coda corta e la casa bianca, ombra morbida. Qui scalato con le stesse
 * proporzioni (34 su 64). Un SVG fisso: mai mappe né snapshot nelle liste.
 */
const ZONE_PIN = THUMB * 0.53;
const ZoneTile = memo(function ZoneTile() {
  const pinH = (ZONE_PIN * 50) / 44;
  return (
    <View style={s.zone}>
      <Svg width={THUMB} height={THUMB} viewBox="0 0 46 46" style={StyleSheet.absoluteFill}>
        <Path d="M-4 33C10 30 20 26 50 14" stroke="#FFFFFF" strokeWidth={3} fill="none" strokeLinecap="round" />
        <Path d="M30 -4C28 14 31 30 36 50" stroke="#FFFFFF" strokeWidth={1.6} fill="none" />
        <Ellipse cx={38} cy={38} rx={9} ry={6} fill="#E3ECDC" />
      </Svg>
      <Svg width={ZONE_PIN} height={pinH} viewBox="0 0 44 50" style={{ position: 'absolute', left: (THUMB - ZONE_PIN) / 2, top: THUMB / 2 - (ZONE_PIN * 23) / 44 }}>
        {/* Ombra morbida sotto il pin (0 2 5, nero al 22% su Airbnb). */}
        <Path d={AB_PIN} fill="rgba(0,0,0,0.10)" transform="translate(0 2.4) scale(1.0)" />
        <Path d={AB_PIN} fill="rgba(0,0,0,0.12)" transform="translate(0 1.2)" />
        <Path d={AB_PIN} fill={V2.ink} />
        <Path d={AB_HOUSE} fill="#FFFFFF" fillRule="evenodd" />
      </Svg>
    </View>
  );
});
const AB_PIN = 'M22 0.5A21.5 21.5 0 0 1 25.8 43.2L22 47.3L18.2 43.2A21.5 21.5 0 0 1 22 0.5Z';
const AB_HOUSE =
  'M22 13.2C22.4 13.2 22.8 13.35 23.1 13.6L30.1 19.7C30.6 20.1 30.3 21 29.6 21H28.2V28.6C28.2 29.3 27.6 29.8 27 29.8H17C16.4 29.8 15.8 29.3 15.8 28.6V21H14.4C13.7 21 13.4 20.1 13.9 19.7L20.9 13.6C21.2 13.35 21.6 13.2 22 13.2ZM20.2 29.8V24.6C20.2 24.1 20.6 23.7 21.1 23.7H22.9C23.4 23.7 23.8 24.1 23.8 24.6V29.8Z';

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
  onOpen: (lesson: AutoscuolaAppointmentWithRelations) => void;
}) {
  const completed = lessonStatus(lesson) === 'completed';
  const road = useQuery({
    queryKey: roadForAppointmentKey(companyId, lesson.id),
    queryFn: () => fetchRoadForAppointment(lesson.id),
    enabled: roadVisible && completed && fetchRoad,
    staleTime: ROAD_STALE,
  }).data;
  const waitingRoad = roadVisible && completed && fetchRoad && road === undefined;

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

  return (
    <Pressable
      onPress={() => onOpen(lesson)}
      style={({ pressed }) => [s.doneRow, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${title}${fresh ? ', pagellino nuovo' : ''}, ${due ? 'da pagare, ' : ''}${rest}`}
      testID={`guide-done-${lesson.id}`}
    >
      <View style={s.thumbWrap}>
        <View style={s.thumb}>
          {road && road.track.length > 1 ? (
            <RouteThumb
              track={road.track}
              segments={road.mode === 'group' ? road.segments : undefined}
              under={road.mode === 'group' && road.outing?.mine.length ? road.outing.track : undefined}
            />
          ) : waitingRoad ? null : (
            <ZoneTile />
          )}
        </View>
        {fresh ? <NewDot style={s.thumbDot} /> : null}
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
    </Pressable>
  );
});

// ── In programma: card con la data (tavola 82) ───────────────────────────────

const DateTile = memo(function DateTile({ iso, next }: { iso: string; next: boolean }) {
  const d = new Date(iso);
  const wd = d.toLocaleDateString('it-IT', { weekday: 'short' }).replace('.', '');
  return (
    <View style={s.tile}>
      <Text style={s.tileWd}>{wd}</Text>
      <View style={[s.tileDay, next && s.tileDayNext]}>
        <Text style={s.tileDayTx}>{d.getDate()}</Text>
      </View>
    </View>
  );
});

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
  const sub = swapAsked
    ? `${timeRangeWords(lesson)} · in attesa di un compagno`
    : [timeRangeWords(lesson), group ? (who ? `di gruppo con ${who}` : 'di gruppo') : who ? `con ${who}` : 'istruttore da assegnare'].join(' · ');
  return (
    <RowCard
      thumb={<DateTile iso={lesson.startsAt} next={next} />}
      title={`${weekdayWord(lesson.startsAt)} ${d.getDate()} ${monthLong(lesson.startsAt)}`}
      subtitle={sub}
      onPress={() => onPress(lesson)}
      style={s.upCard}
      testID={`upcoming-${lesson.id}`}
    />
  );
});

// ── Caricamento: la stessa forma ─────────────────────────────────────────────

const GuideSkeleton = memo(function GuideSkeleton({ withCard }: { withCard: boolean }) {
  return (
    <SkeletonPulse style={s.skeleton}>
      {withCard ? <Bone w="100%" h={THUMB + ab(16)} r={V2_RADIUS} /> : null}
      <Bone w="58%" h={14} style={s.skRecap} />
      <Bone w="34%" h={18} style={s.skMonth} />
      {[0, 1, 2].map((k) => (
        <View key={k} style={s.skRow}>
          <Bone w={THUMB} h={THUMB} r={V2_RADIUS_SMALL} />
          <View style={s.skText}>
            <Bone w="55%" h={16} />
            <Bone w="80%" h={13} />
          </View>
        </View>
      ))}
    </SkeletonPulse>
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
 * Lime solo dove Airbnb mette il rosa: voce attiva della tab bar, giorno della
 * prossima guida, puntino «nuovo» (pagellino o nota non ancora aperti) sulla
 * riga e sulla capsula «Fatte».
 */
export function StudentGuideScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const barOverlap = useTabBarOverlap();
  const { user, activeCompanyId } = useSession();
  const studentId = user?.id ?? null;
  const [showAllDone, setShowAllDone] = useState(false);
  /** La capsula scelta. */
  const [tab, setTab] = useState<View2>('done');
  /** L'elenco che si vede: segue `tab` a metà dissolvenza, così il cambio avviene a contenuto invisibile. */
  const [shownTab, setShownTab] = useState<View2>('done');
  const contentFade = useSharedValue(1);
  const showView = useCallback(
    (v: View2) => {
      setShownTab(v);
      requestAnimationFrame(() => {
        contentFade.value = withTiming(1, CONTENT_IN);
      });
    },
    [contentFade],
  );
  const selectTab = useCallback(
    (v: View2) => {
      if (v === tab) return;
      setTab(v);
      contentFade.value = withTiming(0, CONTENT_OUT, (finished) => {
        if (finished) runOnJS(showView)(v);
      });
    },
    [contentFade, showView, tab],
  );
  const contentStyle = useAnimatedStyle(() => ({ opacity: contentFade.value }));
  const { view, at } = useLocalSearchParams<{ view?: string; at?: string }>();
  useEffect(() => {
    // Arrivando dalla Home l'elenco è già quello giusto: niente dissolvenza.
    if (view === 'upcoming') {
      setTab('upcoming');
      setShownTab('upcoming');
    }
  }, [view, at]);
  const showUpcoming = shownTab === 'upcoming';

  const settings = useAutoscuolaSettings().data ?? null;
  const manualMode = isCompanyManualMode(settings);
  const notesShared = settings?.studentNotesEnabled === true;
  const roadVisible = notesShared && settings?.roadEnabled === true;

  // Tre anni indietro, quattro mesi avanti: lo storico intero di un allievo.
  const params = useMemo(() => {
    if (!studentId) return null;
    const from = new Date();
    from.setMonth(from.getMonth() - 36);
    from.setHours(0, 0, 0, 0);
    const to = new Date();
    to.setDate(to.getDate() + 120);
    to.setHours(23, 59, 59, 999);
    return { studentId, from: from.toISOString(), to: to.toISOString(), limit: 500 };
  }, [studentId]);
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
  const myInitials = initialsOf(user?.name);

  // REG-842: guide «Presente» per la richiesta di recensione alla chiusura del foglio.
  const completedCount = useMemo(
    () => done.filter((l) => lessonStatus(l) === 'completed' && !isExamLesson(l)).length,
    [done],
  );
  const openDone = useCallback(
    (lesson: AutoscuolaAppointmentWithRelations) => {
      doneLessonStore.set({ lesson, manualMode, roadVisible, completedCount });
      router.push('/(tabs)/guide/lesson');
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

  const doneItems = useMemo<DoneItem[]>(() => {
    const shown = showAllDone ? past : past.slice(0, DONE_PREVIEW);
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
      items.push({ kind: 'lesson', key: l.id, lesson: l, index });
    });
    if (!showAllDone && past.length > DONE_PREVIEW) items.push({ kind: 'more', key: 'more', count: past.length });
    return items;
  }, [past, showAllDone]);
  const listData = useMemo(() => (!ready || showUpcoming ? [] : doneItems), [ready, showUpcoming, doneItems]);

  const renderItem = useCallback(
    ({ item }: { item: DoneItem }) =>
      item.kind === 'more' ? (
        <Animated.View style={[s.more, contentStyle]}>
          <Button label={`Mostra tutte le ${item.count} guide`} variant="secondary" onPress={() => setShowAllDone(true)} testID="guide-done-all" />
        </Animated.View>
      ) : item.kind === 'month' ? (
        <Animated.Text style={[s.month, contentStyle]} accessibilityRole="header">
          {item.title}
        </Animated.Text>
      ) : (
        <Animated.View style={[s.rowWrap, contentStyle]}>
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
        </Animated.View>
      ),
    [manualMode, openDone, roadVisible, activeCompanyId, myInitials, contentStyle, freshIds],
  );

  const capsTop = insets.top + ab(8);
  const bandH = capsTop + 40 + ab(8);

  const header = (
    <View style={s.head}>
      <Text style={s.title} accessibilityRole="header">
        Guide
      </Text>
      {!ready ? (
        <Animated.View exiting={OUT}>
          <GuideSkeleton withCard={notesShared} />
        </Animated.View>
      ) : (
        <Animated.View entering={IN}>
          <Animated.View style={contentStyle}>
            {/* I due elenchi restano montati: cambia solo quale si vede, in dissolvenza. */}
            <View style={showUpcoming ? null : s.hidden}>
              {shownUpcoming.length ? (
                shownUpcoming.map((l, i) => (
                  // Una guida annullata si dissolve e le altre risalgono (REG-792).
                  <Animated.View key={l.id} exiting={rowExit} layout={HOME_MOVE}>
                    <UpcomingCard lesson={l} next={i === 0} swapAsked={mySwapByAppointment.has(l.id)} onPress={openNext} />
                  </Animated.View>
                ))
              ) : (
                <Text style={s.lead}>Non hai guide in programma. Le prenoti dalla Home.</Text>
              )}
            </View>
            <View style={showUpcoming ? s.hidden : null}>
              {levels?.items.length ? <ProgressCard items={levels.items} onPress={openLevel} /> : null}
              {past.length ? (
                <Text style={[s.recap, !levels?.items.length && s.recapFirst]}>
                  {recap.count} {recap.count === 1 ? 'guida' : 'guide'}
                  {recap.minutes ? ` · ${formatDrivingTime(recap.minutes)} al volante` : ''}
                  {recap.since ? ` · ${recap.since}` : ''}
                </Text>
              ) : (
                <Text style={s.lead}>Qui trovi le guide che fai, con il percorso quando c'è.</Text>
              )}
            </View>
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <FlatList
        style={StyleSheet.absoluteFill}
        contentContainerStyle={{ paddingTop: bandH, paddingBottom: barOverlap + ab(32) }}
        data={listData}
        keyExtractor={(item) => item.key}
        renderItem={renderItem}
        ListHeaderComponent={header}
        showsVerticalScrollIndicator={false}
        initialNumToRender={12}
        windowSize={7}
        testID="guide-screen"
      />
      {/* Capsule ferme in cima, su una fascia bianca: il titolo e l'elenco ci scorrono sotto. */}
      <View style={[s.band, { height: bandH, paddingTop: capsTop }]}>
        <Capsules<View2>
          options={[
            { value: 'done', label: 'Fatte', dot: freshIds.size > 0 },
            { value: 'upcoming', label: 'In programma' },
          ]}
          value={tab}
          onChange={selectTab}
          testID="guide-view"
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  band: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: V2.bg },
  head: { paddingHorizontal: V2_GUTTER, paddingTop: ab(10) },
  title: { ...V2_TYPE.largeTitle },
  lead: { ...V2_TYPE.callout, marginTop: ab(16) },
  hidden: { display: 'none' },
  pressed: { opacity: 0.6 },

  progress: { marginTop: ab(16) },
  recap: { ...V2_TYPE.meta, marginTop: ab(20) },
  recapFirst: { marginTop: ab(12) },
  month: { ...V2_TYPE.sectionTitle, paddingHorizontal: V2_GUTTER, paddingTop: ab(26), paddingBottom: ab(4) },
  more: { paddingHorizontal: V2_GUTTER, paddingTop: ab(16) },
  rowWrap: { paddingHorizontal: V2_GUTTER },

  // Tavola 82: righe alte 76 (il passo delle righe di dettaglio v2).
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: ab(16), minHeight: ab(76) },
  thumbWrap: { width: THUMB, height: THUMB },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: V2_RADIUS_SMALL,
    backgroundColor: '#F1EEE7',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbDot: { position: 'absolute', top: -4, right: -4 },
  zone: { width: THUMB, height: THUMB, backgroundColor: '#F4F2EE' },
  doneText: { flex: 1, minWidth: 0 },
  doneTitle: { ...V2_TYPE.body, lineHeight: 20 },
  doneSubRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  doneSub: { ...V2_TYPE.meta, flexShrink: 1 },
  todo: { color: V2.ink },

  upCard: { marginTop: ab(16) },
  tile: { flex: 1, backgroundColor: '#F7F7F7', alignItems: 'center', justifyContent: 'center' },
  tileWd: { ...V2_TYPE.footnote, fontSize: 12, lineHeight: 14 },
  tileDay: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  tileDayNext: { backgroundColor: V2.lime },
  tileDayTx: { ...V2_TYPE.headline, lineHeight: 22 },

  skeleton: { marginTop: ab(16) },
  skRecap: { marginTop: ab(20) },
  skMonth: { marginTop: ab(30), marginBottom: ab(4) },
  skRow: { flexDirection: 'row', alignItems: 'center', gap: ab(16), minHeight: ab(76) },
  skText: { flex: 1, gap: 8 },
});
