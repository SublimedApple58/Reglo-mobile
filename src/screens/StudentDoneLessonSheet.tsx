import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, interpolate, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigation, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bone, FormSheet, IconButton, ListRow, ListSection, SkeletonPulse } from '../components/v2';
import { RoadRouteMap } from '../components/road/RoadMiniMap';
import { coverCamera, RouteCoverArt } from '../components/road/RouteCoverArt';
import { YardHero } from '../components/road/GroupParts';
import { GroupDots, initialsOf, TurnBar } from '../components/studentLesson/GroupDots';
import { firstName, lessonNoteTitle, MarkerRows } from '../components/studentLesson/LessonSheetParts';
import { PersonRow, PlaceRow, ScoreRow, SectionHead } from '../components/studentLesson/V2LessonParts';
import { COVER_OVERLAP, StretchyCover, StretchySpacer, useStretchyCover } from '../components/clay/StretchyCover';
import { useTabBarOverlap } from '../components/tabBarSpace';
import { useSession } from '../context/SessionContext';
import { regloApi } from '../services/regloApi';
import { storeReview } from '../services/storeReview';
import { queryKeys } from '../hooks/queries/queryKeys';
import { roadRouteMapStore } from '../road/routeMapStore';
import { formatKm, formatMinutes } from '../road/format';
import { DoneLessonData, doneLessonStore } from '../stores/doneLessonStore';
import { V2, V2_GUTTER, V2_SHADOW, V2_TYPE, ab } from '../theme/v2';
import { ROUTE_PAPER } from '../components/studentLesson/RouteThumb';
import {
  durationWords,
  LESSON_STATUS_LINE,
  lessonMinutes,
  lessonPayment,
  lessonStatus,
  isAwaitingOutcome,
  AWAITING_OUTCOME_LINE,
  lessonTypeWord,
  longDay,
  paidHow,
  scoreWord,
  timeRangeWords,
} from '../utils/studentLessons';
import type { AutoscuolaSettings, RoadDetail } from '../types/regloApi';

const IN = FadeIn.duration(220).reduceMotion(ReduceMotion.Never);
/** Mappa nel foglio (home). */
const MAP_H = 236;
/** Copertina della pagina (tavola 90: 300, il foglio bianco ci sale sopra di 24). */
const COVER_H = 300;
const PANEL_OVERLAP = 24;
/**
 * Tavola 90: il percorso riempie la copertina. Respiro stretto ai lati (la
 * mappa aggiunge già 26 in alto per le capsule dei pin) e in alto solo quanto
 * basta a stare sotto l'ora: la barra di stato, non anche il tondo indietro.
 */
const COVER_PAD = 14;
/** Zoom nativo di iOS 18 (`Link.AppleZoom`); altrove push normale. */
const ZOOM = Platform.OS === 'ios';

export const roadForAppointmentKey = (companyId: string | null, appointmentId: string) =>
  ['road-appointment', companyId, appointmentId] as const;

/** La traccia della guida per l'allievo: `null` se Road non c'era o non è condiviso. */
export const fetchRoadForAppointment = async (appointmentId: string): Promise<RoadDetail | null> => {
  const d = await regloApi.getRoadForAppointment(appointmentId);
  // REG-801: in piazzale (gruppo moto in Birilli) non c'è traccia, ma ci sono gli esercizi.
  return d && (d.track?.length || d.surface === 'yard') ? d : null;
};

/**
 * Rotta della tab Guide (`guide/lesson`): dal 13/12/2026 (tavola 90) è una
 * PAGINA spinta da destra, con la mappa come copertina elastica. Il seed
 * arriva da `doneLessonStore`.
 */
export function StudentDoneLessonSheet({ stack = 'guide' }: { stack?: 'home' | 'guide' } = {}) {
  const live = useSyncExternalStore(doneLessonStore.subscribe, doneLessonStore.get);
  // Il seed vale per tutta la vita della pagina: chi apre un'altra guida dopo non lo cambia sotto.
  const [data] = useState(() => live);
  // REG-842: tornati alla lista da una guida «Presente», con almeno 3 guide fatte,
  // si può chiedere la recensione (il servizio aspetta che la pagina sia uscita).
  useEffect(
    () => () => {
      if (!data) return;
      storeReview.afterStudentLessonSheet({
        lessonCompleted: lessonStatus(data.lesson) === 'completed',
        completedCount: data.completedCount,
      });
    },
    [data],
  );
  if (!data) return <View style={s.root} />;
  return <DoneLessonSheetView data={data} stack={stack} mode="page" />;
}

/**
 * La guida fatta: UNA sola, uguale da ovunque si apra, sempre nello stesso
 * ordine (Tiziano, 30/11/2026; v2 dalla tavola 90 del 13/12/2026):
 * percorso Road (copertina nella pagina, mappa piatta nel foglio; in piazzale
 * gli esercizi) → numeri → esito (assente, annullata, in attesa) → da pagare
 * → pagellino → nota → da ripassare e fatto bene → «La guida» (istruttore,
 * auto, luogo, pagata). I blocchi che mancano non lasciano buchi.
 * `mode="page"`: tab Guide (push). `mode="sheet"`: guide passate aperte dalla
 * home (`home/lesson-detail`), nello stesso FormSheet v2 di prima.
 * Il percorso c'è solo se Road è acceso e l'autoscuola condivide i percorsi
 * (lo decide il server, altrimenti risponde null); la nota e il pagellino solo
 * con `studentNotesEnabled`.
 */
export function DoneLessonSheetView({
  data,
  stack,
  mode = 'sheet',
}: {
  data: DoneLessonData;
  stack: 'home' | 'guide';
  mode?: 'page' | 'sheet';
}) {
  const router = useRouter();
  const { activeCompanyId, user } = useSession();
  const { lesson, manualMode, roadVisible } = data;
  const status = lessonStatus(lesson);

  const roadEnabled = roadVisible && status === 'completed';
  const roadQuery = useQuery({
    queryKey: roadForAppointmentKey(activeCompanyId, lesson.id),
    queryFn: () => fetchRoadForAppointment(lesson.id),
    enabled: roadEnabled,
    staleTime: 10 * 60 * 1000,
  });
  const road = roadQuery.data ?? null;
  const roadLoading = roadEnabled && roadQuery.isLoading;

  const { review, good } = useMemo(() => {
    const markers = road?.markers ?? [];
    return { review: markers.filter((m) => m.sentiment !== 'good'), good: markers.filter((m) => m.sentiment === 'good') };
  }, [road]);
  // Le voci deboli in cima, come in «Come stai andando».
  const evaluations = useMemo(
    () =>
      (lesson.evaluations ?? [])
        .filter((e) => !e.notApplicable && e.score != null)
        .map((e) => ({ key: e.itemId, label: e.label, score: e.score as number, scaleMax: e.scaleMax }))
        .sort((a, b) => a.score / a.scaleMax - b.score / b.scaleMax),
    [lesson],
  );

  const payment = lessonPayment(lesson, manualMode);
  const statusLine = LESSON_STATUS_LINE[status] ?? null;
  const awaiting = !statusLine && isAwaitingOutcome(lesson);
  const minutes = lessonMinutes(lesson);
  const typeWord = lessonTypeWord(lesson);
  const teacher = firstName(lesson.instructor?.name);
  const subtitle = [typeWord, timeRangeWords(lesson), teacher ? `con ${teacher}` : null].filter(Boolean).join(' · ');

  // L'interruttore «Mostra note e percorsi nell'app allievi» si legge dalla
  // cache delle impostazioni (già caricata dalle tab): nessuna chiamata al tocco.
  const settings = useQuery<AutoscuolaSettings>({
    queryKey: queryKeys.autoscuolaSettings(activeCompanyId),
    queryFn: () => regloApi.getAutoscuolaSettings(),
    enabled: false,
  }).data;
  const note = settings?.studentNotesEnabled === true ? lesson.notes?.trim() || null : null;

  const openMap = () => {
    if (!road || road.surface === 'yard') return;
    roadRouteMapStore.set(road);
    router.push(`/(tabs)/${stack}/road-map`);
  };

  // REG-801: guida di gruppo. Il server manda SOLO la parte dell'allievo: i
  // tratti in cui guidava lui (staccati), le sue segnalazioni, i suoi numeri.
  const group = road?.mode === 'group';
  const yard = road?.surface === 'yard';
  // Tiziano 29/11: che era di gruppo si deve vedere, senza dire chi c'era: la
  // pila di cerchi (lui nero, i compagni grigi) e la striscia dei turni.
  const outing = group ? road?.outing ?? null : null;
  const turns = outing?.mine.length ? outing : null;
  const dots = group ? (
    <GroupDots
      count={outing?.present ?? lesson.groupLessonFilled}
      initials={initialsOf(user?.name)}
      size={30}
      instructor={
        lesson.instructor?.name ? { id: lesson.instructor.userId ?? lesson.instructor.id, name: lesson.instructor.name } : null
      }
    />
  ) : null;

  const hasRoad = roadLoading || !!road;
  const page = mode === 'page';

  // ── La mappa: copertina nella pagina, piatta in cima nel foglio ──
  const map = (h: number, insets?: { top?: number; bottom?: number }, pad?: number) =>
    road && !yard ? (
      <Animated.View entering={IN} style={{ height: h }}>
        <RoadRouteMap
          track={road.track}
          markers={road.markers}
          stops={road.stops}
          segments={group ? road.segments : undefined}
          ghost={false}
          under={turns ? turns.track : undefined}
          insets={insets}
          edgePadding={pad}
          style={{ height: h }}
        />
      </Animated.View>
    ) : road && yard ? (
      <Animated.View entering={IN}>
        <YardHero height={Math.min(h, 220)} />
      </Animated.View>
    ) : (
      <SkeletonPulse style={{ height: h }}>
        <Bone w="100%" h={h} r={0} />
      </SkeletonPulse>
    );

  const stats = road ? (
    <Animated.View entering={IN}>
      {turns ? (
        <View style={s.turns}>
          <TurnBar mine={turns.mine} />
        </View>
      ) : null}
      <View style={s.stats}>
        {yard ? (
          <>
            <Stat value={`${formatMinutes(road.durationSec)} min`} label="in piazzale" first />
            <Stat value={String(review.length)} label="da ripassare" />
            <Stat value={String(good.length)} label="fatti bene" />
          </>
        ) : (
          <>
            <Stat value={`${formatKm(road.distanceMeters)} km`} label="percorsi" first />
            <Stat
              value={`${formatMinutes(road.durationSec)} min`}
              label={turns ? `su ${formatMinutes(turns.durationSec)} alla guida` : 'alla guida'}
            />
            <Stat value={String(review.length)} label="da ripassare" />
          </>
        )}
      </View>
    </Animated.View>
  ) : roadLoading ? (
    <SkeletonPulse style={s.stats}>
      <Bone w={ab(70)} h={ab(40)} />
      <Bone w={ab(70)} h={ab(40)} />
      <Bone w={ab(70)} h={ab(40)} />
    </SkeletonPulse>
  ) : null;

  const body = (
    <>
      {group && dots ? (
        <View style={s.groupRow}>
          <Text style={s.groupTx}>{yard ? 'I tuoi esercizi' : 'Il tuo percorso'}</Text>
          <View style={s.dots}>{dots}</View>
        </View>
      ) : null}
      {stats}
      {awaiting ? (
        <Text style={s.statusLine}>{AWAITING_OUTCOME_LINE.label}</Text>
      ) : statusLine ? (
        <Text style={[s.statusLine, status === 'no_show' && s.statusDanger]}>{statusLine.label}</Text>
      ) : null}
      {payment === 'due' ? (
        <ListSection detail flush first style={s.firstRows}>
          <ListRow icon="card" label="Da pagare" subtitle="Saldala in segreteria" />
        </ListSection>
      ) : null}
      {evaluations.length ? (
        <>
          <SectionHead title={teacher ? `Il pagellino di ${teacher}` : 'Il pagellino'} right={evalShort(evaluations)} />
          {evaluations.map((e) => (
            <ScoreRow key={e.key} label={e.label} score={e.score} scaleMax={e.scaleMax} />
          ))}
        </>
      ) : null}
      {note ? (
        <>
          <SectionHead title={lessonNoteTitle(teacher)} />
          <Text style={s.note} selectable testID="lesson-note">
            {note}
          </Text>
        </>
      ) : null}
      {review.length ? (
        <>
          <SectionHead title="Da ripassare" right={String(review.length)} />
          <MarkerRows markers={review} withTime onPress={yard ? undefined : openMap} />
        </>
      ) : null}
      {good.length ? (
        <>
          <SectionHead title="Fatto bene" right={String(good.length)} />
          <MarkerRows markers={good} />
        </>
      ) : null}
      <SectionHead title="La guida" />
      <PersonRow person={lesson.instructor} subtitle={durationWords(minutes) ?? 'Istruttore'} />
      <ListSection detail flush first style={s.rows}>
        {lesson.vehicle ? <ListRow icon="car" label={lesson.vehicle.name ?? 'Da assegnare'} subtitle="L'auto della guida" /> : null}
        {lesson.location ? <PlaceRow location={lesson.location} /> : null}
        {payment === 'paid' ? <ListRow icon="card" label="Pagata" subtitle={paidHow(lesson)} /> : null}
      </ListSection>
    </>
  );

  if (page) {
    return (
      <DoneLessonPage
        title={longDay(lesson.startsAt)}
        lead={subtitle}
        cover={
          hasRoad
            ? (h, top) =>
                road && !yard ? (
                  <CoverRoute road={road} under={turns ? turns.track : undefined} group={group} height={h} top={top} />
                ) : (
                  map(h, { top, bottom: PANEL_OVERLAP }, COVER_PAD)
                )
            : null
        }
        onCover={road && !yard ? openMap : undefined}
        mapHref={road && !yard ? `/(tabs)/${stack}/road-map` : undefined}
      >
        {body}
      </DoneLessonPage>
    );
  }

  return (
    <FormSheet testID="done-lesson-sheet" title={longDay(lesson.startsAt)} subtitle={subtitle}>
      {hasRoad ? (
        <Pressable
          onPress={openMap}
          disabled={!road || yard}
          style={s.sheetMap}
          accessibilityRole="button"
          accessibilityLabel="Apri la mappa del percorso"
          testID="done-lesson-map"
        >
          {map(MAP_H)}
        </Pressable>
      ) : null}
      {body}
    </FormSheet>
  );
}

/**
 * La pagina della guida fatta (tavola 90): la mappa è la copertina elastica
 * (§3.6) dietro lo scroll e si tocca per aprire la mappa grande; il foglio
 * bianco ci sale sopra con il titolo 26/600 a sinistra. Indietro = tondo
 * bianco 40 in alto a sinistra sulla copertina (come la pagina di un annuncio
 * di Airbnb), tondo grigio dove non c'è copertina.
 */
function DoneLessonPage({
  title,
  lead,
  cover,
  onCover,
  mapHref,
  children,
}: {
  title: string;
  lead: string;
  cover: ((height: number, insetTop: number) => React.ReactNode) | null;
  onCover?: () => void;
  /** iOS: la mappa grande si apre con il secondo zoom dalla copertina (`Link.AppleZoom`). */
  mapHref?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const barOverlap = useTabBarOverlap();
  const [viewH, setViewH] = useState(0);
  const stretch = useStretchyCover({ base: ab(COVER_H), viewportHeight: viewH || 800, bottomInset: barOverlap });
  // Senza percorso nessuna copertina: la pagina parte dal titolo, sotto l'indietro.
  const coverH = cover ? stretch.coverHeight : 0;
  // Uscita la copertina, in cima compare la fascia bianca (come la pagina di un
  // annuncio di Airbnb): il testo non passa più sotto l'ora e il tondo indietro.
  const barH = insets.top + ab(52);
  // Header nativo (Tiziano 13/12/2026, principio): a scroll 0 c'è solo il tondo
  // indietro; fascia, titolo piccolo e filo entrano insieme, in dissolvenza
  // veloce, quando il titolo grande passa sotto la barra. Con la copertina:
  // quando la copertina è uscita; senza: quando il titolo grande (che parte
  // sotto l'indietro) arriva sotto il bordo della barra.
  const titleBottom = cover ? coverH - PANEL_OVERLAP + ab(28) + ab(32) : insets.top + ab(56) + ab(4) + ab(32);
  const fadeTo = Math.max(1, titleBottom - barH);
  const fadeFrom = Math.max(0, fadeTo - 20);
  const scrollY = stretch.scrollY;
  const barStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [fadeFrom, fadeTo], [0, 1], 'clamp'),
  }));
  return (
    <View style={s.root} onLayout={(e) => setViewH(Math.round(e.nativeEvent.layout.height))} testID="done-lesson-page">
      <StatusBar style="dark" />
      {cover ? (
        <StretchyCover style={stretch.coverStyle} testID="done-lesson-cover">
          {/* Fase 4: arrivo dello zoom dalla miniatura della lista (iOS 18+). */}
          {ZOOM ? (
            <Link.AppleZoomTarget>
              <View collapsable={false} style={{ height: coverH }}>
                {cover(coverH, Math.max(0, insets.top - 26))}
              </View>
            </Link.AppleZoomTarget>
          ) : (
            cover(coverH, Math.max(0, insets.top - 26))
          )}
        </StretchyCover>
      ) : null}
      <Animated.ScrollView
        style={StyleSheet.absoluteFill}
        onScroll={stretch.onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: barOverlap + ab(32) }}
      >
        {cover && ZOOM && mapHref ? (
          // Secondo zoom (tavola 91): la copertina si allarga nella mappa a tutto
          // schermo. La sorgente è lo spazio trasparente sopra la copertina, che ha
          // la sua stessa misura: UIKit parte da quel rettangolo.
          <Link href={mapHref as never} onPress={onCover ? () => onCover() : undefined} asChild>
            <Pressable accessibilityRole="button" accessibilityLabel="Apri la mappa del percorso" testID="done-lesson-map">
              <Link.AppleZoom>
                <View collapsable={false} style={{ marginBottom: COVER_OVERLAP - PANEL_OVERLAP }}>
                  <StretchySpacer style={stretch.spacerStyle} />
                  <View pointerEvents="none" style={s.expand}>
                    <Ionicons name="expand-outline" size={18} color={V2.ink} />
                  </View>
                </View>
              </Link.AppleZoom>
            </Pressable>
          </Link>
        ) : cover ? (
          <Pressable
            onPress={onCover}
            disabled={!onCover}
            accessibilityRole="button"
            accessibilityLabel="Apri la mappa del percorso"
            testID="done-lesson-map"
          >
            <View style={{ marginBottom: COVER_OVERLAP - PANEL_OVERLAP }}>
              <StretchySpacer style={stretch.spacerStyle} />
              {onCover ? (
                <View pointerEvents="none" style={s.expand}>
                  <Ionicons name="expand-outline" size={18} color={V2.ink} />
                </View>
              ) : null}
            </View>
          </Pressable>
        ) : (
          <View style={{ height: insets.top + ab(56) }} />
        )}
        <View style={[s.panel, cover ? s.panelOnCover : null]} onLayout={stretch.onPanelLayout}>
          <Text style={s.title} accessibilityRole="header">
            {title}
          </Text>
          <Text style={s.lead}>{lead}</Text>
          {children}
        </View>
      </Animated.ScrollView>
      <Animated.View pointerEvents="none" style={[s.bar, { height: barH }, barStyle]}>
        {/* Header nativo (§2.5): scorrendo, il titolo piccolo al centro accanto all'indietro. */}
        <Text style={[s.barTitle, { top: insets.top + 4 }]} numberOfLines={1}>
          {title}
        </Text>
      </Animated.View>
      <IconButton
        icon="chevron-back"
        label="Indietro"
        onImage={!!cover}
        onPress={() => router.back()}
        style={[s.back, { top: insets.top + 4 }]}
        testID="page-back"
      />
    </View>
  );
}

/**
 * Fase 4 (tavola 91) — la copertina durante lo zoom. La mappa viva (MapLibre)
 * non si anima né si fotografa bene: sotto c'è sempre il tracciato disegnato,
 * lo stesso della miniatura della lista, ingrandito. All'arrivo la mappa
 * compare sopra in dissolvenza (dopo 200 ms); appena parte il ritorno sfuma
 * (150 ms), così a richiudersi nella miniatura è un'immagine ferma.
 */
function CoverRoute({
  road,
  under,
  group,
  height,
  top,
}: {
  road: RoadDetail;
  under?: Array<[number, number]>;
  group: boolean;
  height: number;
  top: number;
}) {
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  // Una sola camera per il disegno e per la mappa (stessi margini di prima:
  // barra in alto, pannello che copre il fondo, COVER_PAD ai lati).
  const camera = useMemo(() => {
    const pts = [
      ...road.track.map(([latitude, longitude]) => ({ latitude, longitude })),
      ...(under ?? []).map(([latitude, longitude]) => ({ latitude, longitude })),
      ...road.markers.map((m) => ({ latitude: m.lat, longitude: m.lng })),
    ];
    return coverCamera(pts, width, height, {
      top: top + COVER_PAD + 26,
      right: COVER_PAD,
      bottom: PANEL_OVERLAP + COVER_PAD,
      left: COVER_PAD,
    });
  }, [road.track, road.markers, under, width, height, top]);
  // La mappa entra solo quando la transizione è finita E le tessere sono
  // disegnate: prima si vede il disegno, identico, quindi nessuno stacco.
  const [arrived, setArrived] = useState(false);
  const [rendered, setRendered] = useState(false);
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setArrived(true), 700);
    const nav = navigation as unknown as {
      addListener: (e: string, cb: (ev: { data?: { closing?: boolean } }) => void) => () => void;
    };
    const offs = [
      nav.addListener('transitionEnd', (ev) => {
        if (!ev.data?.closing) {
          clearTimeout(t);
          setArrived(true);
        }
      }),
      nav.addListener('transitionStart', (ev) => {
        if (ev.data?.closing) setClosing(true);
      }),
      nav.addListener('beforeRemove', () => setClosing(true)),
    ];
    return () => {
      clearTimeout(t);
      offs.forEach((off) => off());
    };
  }, [navigation]);
  const live = useSharedValue(0);
  const show = arrived && rendered && !closing;
  useEffect(() => {
    live.value = show
      ? withTiming(1, { duration: 320, reduceMotion: ReduceMotion.Never })
      : withTiming(0, { duration: closing ? 120 : 0, reduceMotion: ReduceMotion.Never });
  }, [show, closing, live]);
  const liveStyle = useAnimatedStyle(() => ({ opacity: live.value }));
  if (!camera) return <View style={{ height, backgroundColor: ROUTE_PAPER }} />;
  return (
    <View style={{ height }}>
      <RouteCoverArt
        camera={camera}
        width={width}
        height={height}
        track={road.track}
        markers={road.markers}
        stops={road.stops}
        segments={group ? road.segments : undefined}
        ghost={false}
        under={under}
      />
      <Animated.View style={[StyleSheet.absoluteFill, liveStyle]} pointerEvents="none">
        <RoadRouteMap
          track={road.track}
          markers={road.markers}
          stops={road.stops}
          segments={group ? road.segments : undefined}
          ghost={false}
          under={under}
          camera={{ center: camera.center, zoom: camera.zoom }}
          onRendered={() => setRendered(true)}
          style={{ height }}
        />
      </Animated.View>
    </View>
  );
}

/** «3 su 5 bene»: il riassunto accanto al titolo del pagellino. */
const evalShort = (items: Array<{ score: number; scaleMax: number }>) => {
  const n = items.filter((e) => scoreWord(e.score, e.scaleMax) === 'Bene').length;
  return `${n} su ${items.length} bene`;
};

function Stat({ value, label, first }: { value: string; label: string; first?: boolean }) {
  return (
    <View style={[s.stat, !first && s.statRule]}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  back: { position: 'absolute', left: ab(16) },
  expand: {
    position: 'absolute',
    right: ab(16),
    bottom: ab(12),
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: V2.bg,
    alignItems: 'center',
    justifyContent: 'center',
    ...V2_SHADOW.float,
  },
  barTitle: { ...V2_TYPE.subhead, position: 'absolute', left: ab(72), right: ab(72), height: 40, lineHeight: 40, textAlign: 'center' },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: V2.bg, borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: V2.line },
  panel: { backgroundColor: V2.bg, paddingHorizontal: V2_GUTTER, paddingTop: ab(4) },
  panelOnCover: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: ab(28) },
  title: { ...V2_TYPE.title, fontSize: ab(26), lineHeight: ab(32), letterSpacing: -0.4 },
  lead: { ...V2_TYPE.callout, marginTop: ab(4) },
  sheetMap: { marginHorizontal: -V2_GUTTER, marginTop: ab(4), overflow: 'hidden' },
  groupRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: ab(20) },
  groupTx: { ...V2_TYPE.sectionTitle },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  turns: { paddingTop: ab(16) },
  // Tavola 90: i numeri in una fila piatta fra due fili, niente card.
  stats: {
    flexDirection: 'row',
    marginTop: ab(22),
    paddingVertical: ab(16),
    borderTopWidth: StyleSheet.hairlineWidth * 2,
    borderBottomWidth: StyleSheet.hairlineWidth * 2,
    borderColor: V2.line,
    justifyContent: 'space-between',
  },
  stat: { flex: 1 },
  statRule: { borderLeftWidth: StyleSheet.hairlineWidth * 2, borderLeftColor: V2.line, paddingLeft: ab(16) },
  statValue: { ...V2_TYPE.headline },
  statLabel: { ...V2_TYPE.meta, marginTop: 2 },
  statusLine: { ...V2_TYPE.body, color: V2.ink2, marginTop: ab(16) },
  statusDanger: { color: V2.danger },
  firstRows: { marginTop: ab(8) },
  rows: { marginTop: 0 },
  note: { ...V2_TYPE.body, marginTop: ab(6) },
});
