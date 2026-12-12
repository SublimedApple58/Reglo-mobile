import React, { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { ToastNotice, ToastTone } from '../components/ToastNotice';
import { Bone, SkeletonPulse } from '../components/v2/Skeleton';
import { FadeInView, useReveal } from '../components/v2/reveal';
import { ClayLargeTitle, ClayNavBar, useLargeTitleScroll } from '../components/ClayLargeTitle';
import {
  Avatar,
  ClayEmpty,
  ClayIconButton,
  ClayListRow,
  ClaySegmented,
  ClaySurface,
} from '../components/clay';
import { CLAY } from '../theme/clay';
import { CLAY_RADIUS } from '../theme/spacing';
import { VITA_ART } from '../theme/vitaArt';
import { useSession } from '../context/SessionContext';
import {
  StudentsTabInfo as StudentInfo,
  StudentsTabStep as StudentStep,
  StudentsTabStudent as StudentEntry,
  useStudentsTab,
} from '../hooks/queries/useStudentsTab';
import { useInstructorSettings } from '../hooks/queries/useInstructorSettings';
import {
  REQUIRED_DRIVING_MINUTES,
  drivingHoursRemainingLabel,
  formatDrivingHours,
} from '../utils/mandatoryLessons';
import { formatDay, formatDrivingTime, formatTime } from '../utils/date';
import { selectionAsync } from '../utils/haptics';

const monthsShort = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const H_PAD = 20;
/**
 * «N da pagare» in nero 600 solo da qui in su (Tiziano, 28/10): sotto è grigio
 * normale come il resto della riga, così la lista non è tutta nera.
 */
const DUE_STRONG_FROM = 3;
const dayMonth = (iso: string) => `${new Date(iso).getDate()} ${monthsShort[new Date(iso).getMonth()]}`;

/**
 * Tab «Allievi» — REG-639 «vita ovunque» (anteprima approvata 28/10): titolo
 * con una riga umana, ricerca clay sempre visibile, «I miei / Tutti» come
 * segmentato clay (solo in modalità autonoma), l'esame più vicino in evidenza
 * con l'oggetto 3D, poi una lista sola con i volti. Il dettaglio è un form
 * sheet (`notes/[studentId]`). Niente pallini, chip né pillole.
 */
export const InstructorNotesScreen = () => {
  const router = useRouter();
  const { instructorId } = useSession();
  // Fase 4 «zero spinner»: dati dalla cache persistita, aggiornati in
  // silenzio; lo skeleton solo alla primissima apertura (`isPending`).
  const tab = useStudentsTab();
  const data = tab.data;
  const loading = tab.isPending;
  const students = data?.students ?? EMPTY;
  // «I miei / Tutti» e il filtro dipendono dalla modalità autonoma: la si
  // prende subito dalla cache delle impostazioni istruttore (la stessa
  // dell'Agenda), così il segmentato c'è già sopra lo skeleton e la lista non
  // salta giù quando arrivano i dati.
  const instrSettings = useInstructorSettings();
  const autonomousMode = data?.autonomousMode ?? (instructorId ? instrSettings.data?.autonomousMode : false) ?? false;
  const info = data?.info ?? NO_INFO;
  const steps = data?.steps ?? NO_STEPS;
  const exams = data?.exams ?? NO_DATES;
  const remaining = data?.remaining ?? NO_MINUTES;
  const reveal = useReveal(loading);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null);
  const [segment, setSegment] = useState<'mine' | 'all'>('mine');
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const { scrollY, onScroll } = useLargeTitleScroll();
  // «I miei / Tutti» (fluidità 29/10): il cursore scorre da solo sul thread
  // UI (parte al tocco dentro `ClaySegmented`); la lista cambia DOPO, a
  // cursore arrivato, come aggiornamento non urgente. Le righe sono già tutte
  // montate: cambia solo cosa si vede.
  const segTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (segTimer.current) clearTimeout(segTimer.current);
  }, []);
  const changeSegment = useCallback((v: 'mine' | 'all') => {
    if (segTimer.current) clearTimeout(segTimer.current);
    segTimer.current = setTimeout(() => startTransition(() => setSegment(v)), SEGMENT_SETTLE_MS);
  }, []);

  // Primo caricamento fallito senza niente in cache: lo si dice.
  const failedEmpty = tab.isError && !data;
  useEffect(() => {
    if (failedEmpty) setToast({ text: 'Errore nel caricamento', tone: 'danger' });
  }, [failedEmpty]);

  const { refetch } = tab;
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    const r = await refetch();
    if (r.isError) setToast({ text: 'Errore nel caricamento', tone: 'danger' });
    setRefreshing(false);
  }, [refetch]);

  const useClusters = autonomousMode && !!instructorId;
  const mineCount = useMemo(
    () => students.filter((s) => s.assignedInstructorId === instructorId).length,
    [students, instructorId],
  );
  const visibleStudents = useMemo(() => {
    if (!useClusters || segment === 'all') return students;
    return students.filter((s) => s.assignedInstructorId === instructorId);
  }, [useClusters, segment, students, instructorId]);

  const navigateToStudent = useCallback(
    (student: StudentEntry) => {
      router.push({
        pathname: '/(tabs)/notes/[studentId]',
        params: { studentId: student.id, name: `${student.firstName} ${student.lastName}` },
      } as never);
    },
    [router],
  );

  const query = searchQuery.trim().toLowerCase();
  const shown = useMemo(
    () => (query ? students.filter((st) => `${st.firstName} ${st.lastName}`.toLowerCase().includes(query)) : visibleStudents),
    [query, students, visibleStudents],
  );

  // Chi ha una guida mia (non annullata) da lunedì a domenica: calcolato col
  // caricamento (`useStudentsTab`), non a ogni «I miei / Tutti».
  const weekIds = useMemo(() => new Set(data?.weekIds ?? []), [data?.weekIds]);
  /** Chi guida con me questa settimana (fra gli allievi in lista): i volti in cima. */
  const weekFaces = useMemo(() => visibleStudents.filter((st) => weekIds.has(st.id)), [visibleStudents, weekIds]);
  // I volti di entrambe le liste, montati una volta: il filtro li nasconde.
  const weekFacesAll = useMemo(() => students.filter((st) => weekIds.has(st.id)), [students, weekIds]);
  const weekVisible = useMemo(() => new Set(weekFaces.map((st) => st.id)), [weekFaces]);
  // «3 guidano con te questa settimana»: solo fra gli allievi in lista
  // («5 allievi · 6 guidano con te» non torna).
  const drivingThisWeek = weekFaces.length;

  // Il prossimo esame fra gli allievi visibili: la card in evidenza.
  const nextExam = useMemo(() => {
    let best: { student: StudentEntry; iso: string } | null = null;
    for (const st of visibleStudents) {
      const iso = exams[st.id];
      if (iso && (!best || new Date(iso) < new Date(best.iso))) best = { student: st, iso };
    }
    return best;
  }, [visibleStudents, exams]);

  const lead = loading
    ? ' '
    : [
        `${visibleStudents.length} ${visibleStudents.length === 1 ? 'allievo' : 'allievi'}`,
        drivingThisWeek > 0
          ? `${drivingThisWeek} ${drivingThisWeek === 1 ? 'guida' : 'guidano'} con te questa settimana`
          : null,
      ].filter(Boolean).join(' · ');



  const facesStrip =
    weekFaces.length > 0 && !query && !searching && !loading ? (
      <FadeInView style={s.faces}>
        <Text style={s.facesTitle}>Guidano con te questa settimana</Text>
        <WeekFaces all={weekFacesAll} visible={weekVisible} onOpen={navigateToStudent} />
      </FadeInView>
    ) : null;

  const examCard = (() => {
    if (!nextExam || query || searching) return null;
    const missing = remaining[nextExam.student.id] ?? REQUIRED_DRIVING_MINUTES;
    return (
      <FadeInView>
        <ClaySurface
          radius={26}
          onPress={() => navigateToStudent(nextExam.student)}
          style={s.examCard}
          testID="students-next-exam"
          accessibilityLabel={`${nextExam.student.firstName} all'esame il ${dayMonth(nextExam.iso)}`}
        >
          <Image source={VITA_ART.esame} style={s.examArt} />
          <View style={s.examMain}>
            <Text style={s.examTitle} numberOfLines={1}>
              {nextExam.student.firstName} all’esame il {dayMonth(nextExam.iso)}
            </Text>
            <Text style={s.examSub} numberOfLines={1}>
              {missing === 0 ? 'Obbligo guide completato' : `${drivingHoursRemainingLabel(missing)} all’obbligo`}
            </Text>
          </View>
        </ClaySurface>
      </FadeInView>
    );
  })();

  // Righe montate UNA volta sola (fluidità 29/10, Tiziano): la lista ha
  // sempre tutti gli allievi; «I miei / Tutti» e la ricerca nascondono le
  // righe che non c'entrano, senza smontarle né rimontare la lista.
  const shownIds = useMemo(() => new Set(shown.map((st) => st.id)), [shown]);
  const order = useMemo(() => {
    const pos = new Map<string, number>();
    shown.forEach((st, i) => pos.set(st.id, i));
    return pos;
  }, [shown]);
  const [rowBase, setRowBase] = useState(0);
  const onRowBase = useCallback((h: number) => setRowBase((prev) => (prev ? prev : h)), []);
  const listShown = !loading && shown.length > 0;
  // La superficie clay dietro le righe (prima `ClayList`): altezza dalle righe
  // visibili, così ombra e bianco seguono la lista nello stesso commit.
  const backdropH = listShown && rowBase ? shown.length * rowBase + LIST_INSET * 2 : 0;

  const renderItem = useCallback(
    ({ item }: { item: StudentEntry }) => {
      const i = order.get(item.id);
      const hidden = i === undefined;
      return (
        <StudentRow
          st={item}
          hidden={hidden}
          first={i === 0}
          last={i === shown.length - 1}
          info={info[item.id]}
          step={steps[item.id]}
          exam={exams[item.id]}
          reveal={reveal.progress}
          onOpen={navigateToStudent}
          onBase={onRowBase}
        />
      );
    },
    [order, shown.length, info, steps, exams, reveal.progress, navigateToStudent, onRowBase],
  );

  const header = (
    <View>
      {searching ? null : <ClayLargeTitle title="Allievi" subtitle={lead} />}
      {useClusters && !searching ? (
        <ClaySegmented
          options={[
            { value: 'mine', label: mineCount ? `I miei · ${mineCount}` : 'I miei', testID: 'students-mine' },
            { value: 'all', label: 'Tutti', testID: 'students-all' },
          ]}
          value={segment}
          onChange={changeSegment}
          style={s.segmented}
        />
      ) : null}

      {facesStrip}

      {examCard}

      {loading ? (
        <View style={s.listGap} />
      ) : shown.length === 0 ? (
        <ClayEmpty
          icon={VITA_ART.volante}
          title={query ? 'Nessun risultato' : 'Ancora nessun allievo'}
          text={query ? `Nessun allievo si chiama «${searchQuery.trim()}».` : 'Quando l’autoscuola ti assegna un allievo, lo trovi qui.'}
        />
      ) : (
        <View style={s.listGap} />
      )}
      {backdropH ? (
        <Animated.View pointerEvents="none" style={[s.backdrop, { height: backdropH }, reveal.content]}>
          <ClaySurface padded={false} style={s.backdropFill} />
        </Animated.View>
      ) : null}
      {/* Skeleton v2 con la forma delle righe, nello stesso posto della lista:
          all'arrivo dei dati le righe entrano sopra mentre lui sfuma (200 ms). */}
      {reveal.skeleton ? (
        <Animated.View pointerEvents="none" style={[s.backdrop, reveal.bones]}>
          <ClaySurface padded={false} style={s.skList}>
            <SkeletonPulse>
              {SKELETON_ROWS.map((w, i) => (
                <View key={i} style={s.skRow}>
                  <Bone w={46} h={46} r={23} />
                  <View style={s.skText}>
                    <Bone w={w} h={15} r={6} />
                    <Bone w="62%" h={12} r={6} />
                  </View>
                </View>
              ))}
            </SkeletonPulse>
          </ClaySurface>
        </Animated.View>
      ) : null}
    </View>
  );

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <ToastNotice message={toast?.text ?? null} tone={toast?.tone} onHide={() => setToast(null)} />
      <ClayNavBar
        title="Allievi"
        scrollY={scrollY}
        search={{
          active: searching,
          onActiveChange: setSearching,
          value: searchQuery,
          onChangeText: setSearchQuery,
          placeholder: 'Cerca un allievo',
          testID: 'students-search',
        }}
        actions={
          <>
            <ClayIconButton
              icon={<Ionicons name="search" size={19} color={CLAY.ink} />}
              onPress={() => setSearching(true)}
              accessibilityLabel="Cerca un allievo"
              testID="students-search-open"
            />
            {autonomousMode ? (
              <ClayIconButton
                icon={<Ionicons name="options-outline" size={20} color={CLAY.ink} />}
                onPress={() => router.push('/(tabs)/notes/cluster-settings' as never)}
                accessibilityLabel="Il mio gruppo"
                testID="students-settings"
              />
            ) : null}
          </>
        }
      />
      <Animated.FlatList
        data={loading ? EMPTY : students}
        keyExtractor={keyOf}
        renderItem={renderItem}
        ListHeaderComponent={header}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={14}
        windowSize={9}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={CLAY.ink} colors={[CLAY.ink]} />}
      />
    </View>
  );
};

const EMPTY: StudentEntry[] = [];
const NO_INFO: Record<string, StudentInfo> = {};
const NO_STEPS: Record<string, StudentStep> = {};
const NO_DATES: Record<string, string> = {};
const NO_MINUTES: Record<string, number> = {};
/** Larghezze dei nomi nello skeleton: non tutte uguali, come i nomi veri. */
const SKELETON_ROWS = ['48%', '56%', '40%', '52%', '44%', '58%'] as const;
/**
 * Il cursore del segmentato arriva in 200 ms (`SEGMENT_TIMING`); a 150 ms è
 * quasi fermo e il cambio della lista (solo visibilità di righe già montate)
 * è leggero: parte lì, così fra tocco e lista nuova non c'è un vuoto.
 */
const SEGMENT_SETTLE_MS = 150;

/** Volti della settimana: tutti montati, quelli fuori filtro nascosti. */
const WeekFaces = React.memo(function WeekFaces({
  all,
  visible,
  onOpen,
}: {
  all: StudentEntry[];
  visible: Set<string>;
  onOpen: (st: StudentEntry) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.facesRow} style={s.facesScroll}>
      {all.map((st) => (
        <WeekFace key={st.id} st={st} hidden={!visible.has(st.id)} onOpen={onOpen} />
      ))}
    </ScrollView>
  );
});

const WeekFace = React.memo(function WeekFace({
  st,
  hidden,
  onOpen,
}: {
  st: StudentEntry;
  hidden: boolean;
  onOpen: (st: StudentEntry) => void;
}) {
  return (
    <Pressable
      onPress={() => {
        void selectionAsync().catch(() => {});
        onOpen(st);
      }}
      style={({ pressed }) => [s.face, hidden && s.rowHidden, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={`${st.firstName} ${st.lastName}`}
      testID={`students-face-${st.id}`}
    >
      <Avatar userId={st.id} name={`${st.firstName} ${st.lastName}`} size={58} />
      <Text style={s.faceName} numberOfLines={1}>{st.firstName}</Text>
    </Pressable>
  );
});
const keyOf = (st: StudentEntry) => st.id;
/** Respiro sopra la prima e sotto l'ultima riga (lo stesso di `ClayList`). */
const LIST_INSET = 4;


function rowSubtitle(info: StudentInfo | undefined, step: StudentStep | undefined, exam: string | undefined) {
  // Obbligo in ore a mezz'ore: «2,5/6 h».
  const done = info?.doneMinutes ?? 0;
  const required = info?.requiredMinutes ?? REQUIRED_DRIVING_MINUTES;
  // Il prossimo passo prima del contatore: la prossima guida e il da
  // riscuotere (in nero solo da DUE_STRONG_FROM in su). Il contatore delle guide resta solo se non c'è altro.
  const when = exam
    ? `Esame il ${dayMonth(exam)}`
    : step?.next
      ? `Prossima ${formatDay(step.next)} · ${formatTime(step.next)}`
      : null;
  const due = step?.unpaid
    ? step.byTime
      ? `${formatDrivingTime(step.unpaidMinutes)} da pagare`
      : `${step.unpaid} da pagare`
    : null;
  if (when || due) {
    return (
      <Text style={s.rowSub} numberOfLines={1}>
        {when}
        {when && due ? ' · ' : null}
        {due ? <Text style={(step?.unpaid ?? 0) >= DUE_STRONG_FROM ? s.rowDue : null}>{due}</Text> : null}
      </Text>
    );
  }
  return !info || info.total === 0
    ? 'Nessuna guida ancora'
    : done >= required
      ? `${formatDrivingHours(required)}/${formatDrivingHours(required)} h · obbligo completato`
      : `${formatDrivingHours(done)}/${formatDrivingHours(required)} h di guida`;
}

/**
 * Riga allievo in memo: si ridisegna solo se cambia lei (posizione, dati,
 * visibilità). Nascosta = `display: none`, resta montata; quando torna
 * visibile entra in dissolvenza (200 ms, thread UI).
 */
const StudentRow = React.memo(function StudentRow({
  st,
  hidden,
  first,
  last,
  info,
  step,
  exam,
  reveal,
  onOpen,
  onBase,
}: {
  st: StudentEntry;
  hidden: boolean;
  first: boolean;
  last: boolean;
  info: StudentInfo | undefined;
  step: StudentStep | undefined;
  exam: string | undefined;
  /** 0 → 1 all'arrivo dei dati (`useReveal`): la riga entra in dissolvenza. */
  reveal: SharedValue<number>;
  onOpen: (st: StudentEntry) => void;
  onBase: (h: number) => void;
}) {
  const opacity = useSharedValue(1);
  const wasHidden = useRef(hidden);
  useEffect(() => {
    if (wasHidden.current && !hidden) {
      // Da una trasparenza parziale: la lista non sembra mai vuota.
      opacity.value = 0.35;
      opacity.value = withTiming(1, { duration: 180, easing: Easing.bezier(0.25, 0.1, 0.25, 1), reduceMotion: ReduceMotion.Never });
    }
    wasHidden.current = hidden;
  }, [hidden, opacity]);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value * reveal.value }));
  const name = `${st.firstName} ${st.lastName}`;
  return (
    <Animated.View
      style={[first && s.rowFirst, last && s.rowLast, hidden && s.rowHidden, fade]}
      onLayout={
        hidden
          ? undefined
          : (e) => onBase(e.nativeEvent.layout.height - (first ? LIST_INSET : 0) - (last ? LIST_INSET : 0))
      }
    >
      <ClayListRow
        leading={<Avatar userId={st.id} name={name} size={46} />}
        title={name}
        subtitle={rowSubtitle(info, step, exam)}
        onPress={() => onOpen(st)}
        divider={!first}
        first={first}
        last={last}
        testID={`student-row-${st.id}`}
      />
    </Animated.View>
  );
});

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: CLAY.bg },
  content: { paddingHorizontal: H_PAD, paddingTop: 4, paddingBottom: 130 },
  segmented: { marginTop: 18 },
  examCard: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 16, paddingVertical: 14, paddingHorizontal: 18 },
  examArt: { width: 54, height: 54 },
  examMain: { flex: 1, minWidth: 0 },
  examTitle: { fontSize: 17, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.3 },
  examSub: { fontSize: 14.5, color: CLAY.ink3, marginTop: 2 },
  list: { marginTop: 16 },
  listGap: { height: 16 },
  // Superficie clay dietro le righe: parte dove finisce l'intestazione.
  backdrop: { position: 'absolute', top: '100%', left: 0, right: 0 },
  backdropFill: { flex: 1 },
  rowFirst: { borderTopLeftRadius: CLAY_RADIUS.card, borderTopRightRadius: CLAY_RADIUS.card, overflow: 'hidden' },
  rowLast: { borderBottomLeftRadius: CLAY_RADIUS.card, borderBottomRightRadius: CLAY_RADIUS.card, overflow: 'hidden' },
  rowHidden: { display: 'none' },
  rowSub: { flexShrink: 1, fontSize: 13.5, color: CLAY.ink3 },
  rowDue: { color: CLAY.ink, fontWeight: '600' },
  faces: { marginTop: 20 },
  facesTitle: { fontSize: 17, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.3, paddingHorizontal: 2 },
  // Le ombre dei volti escono dallo scroll orizzontale: margine compensato (§0.4).
  facesScroll: { marginHorizontal: -H_PAD },
  facesRow: { gap: 16, paddingHorizontal: H_PAD, paddingTop: 12, paddingBottom: 6 },
  face: { alignItems: 'center', width: 64 },
  faceName: { fontSize: 13.5, fontWeight: '500', color: CLAY.ink, marginTop: 7 },
  skList: { paddingVertical: LIST_INSET },
  skRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingHorizontal: 18 },
  skText: { flex: 1, gap: 8 },
});
