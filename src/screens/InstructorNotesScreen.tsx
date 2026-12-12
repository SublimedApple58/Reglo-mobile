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
import { Cascade, CascadeItem, useReveal } from '../components/v2/reveal';
import { ClayNavBar, useLargeTitleScroll } from '../components/ClayLargeTitle';
import { ClayEmpty } from '../components/clay';
import { Face, IconButton, RowCard, Segmented } from '../components/v2';
import { V2, V2_GUTTER, V2_TYPE } from '../theme/v2';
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
      <CascadeItem index={0} style={s.faces}>
        <Text style={s.facesTitle}>Guidano con te questa settimana</Text>
        <WeekFaces all={weekFacesAll} visible={weekVisible} onOpen={navigateToStudent} />
      </CascadeItem>
    ) : null;

  const examCard = (() => {
    if (!nextExam || query || searching) return null;
    const missing = remaining[nextExam.student.id] ?? REQUIRED_DRIVING_MINUTES;
    return (
      <CascadeItem index={1}>
        <RowCard
          icon={VITA_ART.esame}
          title={`${nextExam.student.firstName} all’esame il ${dayMonth(nextExam.iso)}`}
          subtitle={missing === 0 ? 'Obbligo guide completato' : `${drivingHoursRemainingLabel(missing)} all’obbligo`}
          onPress={() => navigateToStudent(nextExam.student)}
          style={s.examCard}
          testID="students-next-exam"
        />
      </CascadeItem>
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

  const renderItem = useCallback(
    ({ item }: { item: StudentEntry }) => {
      const i = order.get(item.id);
      const hidden = i === undefined;
      return (
        <CascadeItem index={2 + (i ?? 0)}>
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
        </CascadeItem>
      );
    },
    [order, shown.length, info, steps, exams, reveal.progress, navigateToStudent, onRowBase],
  );

  const header = (
    <View>
      {searching ? null : (
        <View style={s.large}>
          <Text style={s.largeTitle} accessibilityRole="header">
            Allievi
          </Text>
          {lead ? <Text style={s.lead}>{lead}</Text> : null}
        </View>
      )}
      {useClusters && !searching ? (
        <View style={s.segmented}>
        <Segmented
          options={[
            { value: 'mine', label: mineCount ? `I miei · ${mineCount}` : 'I miei', testID: 'students-mine' },
            { value: 'all', label: 'Tutti', testID: 'students-all' },
          ]}
          value={segment}
          onChange={changeSegment}
        />
        </View>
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
      {/* Skeleton v2 con la forma delle righe, nello stesso posto della lista:
          all'arrivo dei dati le righe entrano sopra mentre lui sfuma (200 ms). */}
      {reveal.skeleton ? (
        <Animated.View pointerEvents="none" style={[s.backdrop, reveal.bones]}>
          <View style={s.skList}>
            <SkeletonPulse>
              {SKELETON_ROWS.map((w, i) => (
                <View key={i} style={s.skRow}>
                  <Bone w={48} h={48} r={24} />
                  <View style={s.skText}>
                    <Bone w={w} h={15} r={6} />
                    <Bone w="62%" h={12} r={6} />
                  </View>
                </View>
              ))}
            </SkeletonPulse>
          </View>
        </Animated.View>
      ) : null}
    </View>
  );

  return (
    <Cascade fast={!loading} pending={loading}>
    <View style={s.root}>
      <StatusBar style="dark" />
      <ToastNotice message={toast?.text ?? null} tone={toast?.tone} onHide={() => setToast(null)} />
      <ClayNavBar
        title="Allievi"
        scrollY={scrollY}
        look="v2"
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
            <IconButton icon="search" onPress={() => setSearching(true)} label="Cerca un allievo" testID="students-search-open" />
            {autonomousMode ? (
              <IconButton
                icon="options-outline"
                onPress={() => router.push('/(tabs)/notes/cluster-settings' as never)}
                label="Il mio gruppo"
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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={V2.ink3} colors={[V2.ink]} />}
      />
    </View>
    </Cascade>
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
      <Face userId={st.id} name={`${st.firstName} ${st.lastName}`} size={58} />
      <Text style={s.faceName} numberOfLines={1}>{st.firstName}</Text>
    </Pressable>
  );
});
const keyOf = (st: StudentEntry) => st.id;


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
  // L'entrata dei dati è la cascata (`CascadeItem` attorno alla riga); qui solo
  // la dissolvenza quando una riga nascosta torna visibile.
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const name = `${st.firstName} ${st.lastName}`;
  const sub = rowSubtitle(info, step, exam);
  return (
    <Animated.View
      style={[hidden && s.rowHidden, fade]}
      onLayout={
        hidden
          ? undefined
          : (e) => onBase(e.nativeEvent.layout.height)
      }
    >
      <Pressable
        onPress={() => onOpen(st)}
        style={({ pressed }) => [s.row, pressed && s.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel={name}
        testID={`student-row-${st.id}`}
      >
        <Face userId={st.id} name={name} size={48} />
        <View style={[s.rowText, !first && s.rowLine]}>
          <View style={s.rowTexts}>
            <Text style={s.rowName} numberOfLines={1}>
              {name}
            </Text>
            {typeof sub === 'string' ? (
              <Text style={s.rowSub} numberOfLines={1}>
                {sub}
              </Text>
            ) : (
              sub
            )}
          </View>
          <Ionicons name="chevron-forward" size={18} color={V2.ink} />
        </View>
      </Pressable>
    </Animated.View>
  );
});

/*
 * Design system v2 (fase 6): pattern «Messaggi» di Airbnb per una lista di
 * persone — righe semplici senza card, volto 48 piatto, nome 17 semibold,
 * riga grigia 15 («da pagare» in nero quando c'è da fare), filo `#EBEBEB`
 * dal testo in poi, chevron. Margine 24, titolo grande 32.
 */
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  content: { paddingHorizontal: V2_GUTTER, paddingTop: 4, paddingBottom: 130 },
  large: { paddingTop: 2 },
  largeTitle: { ...V2_TYPE.largeTitle },
  lead: { ...V2_TYPE.callout, marginTop: 2 },
  segmented: { marginTop: 20 },
  examCard: { marginTop: 20 },
  listGap: { height: 12 },
  // Lo skeleton sta dove finisce l'intestazione, al posto delle righe.
  backdrop: { position: 'absolute', top: '100%', left: 0, right: 0 },
  rowHidden: { display: 'none' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  rowPressed: { opacity: 0.55 },
  rowText: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 76, paddingVertical: 14 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: V2.line },
  rowTexts: { flex: 1, minWidth: 0 },
  rowName: { ...V2_TYPE.subhead, fontSize: 17 },
  rowSub: { ...V2_TYPE.callout, flexShrink: 1, marginTop: 2 },
  rowDue: { color: V2.ink, fontFamily: V2_TYPE.bodyStrong.fontFamily },
  faces: { marginTop: 28 },
  facesTitle: { ...V2_TYPE.headline },
  facesScroll: { marginHorizontal: -V2_GUTTER },
  facesRow: { gap: 16, paddingHorizontal: V2_GUTTER, paddingTop: 14, paddingBottom: 4 },
  face: { alignItems: 'center', width: 64 },
  faceName: { ...V2_TYPE.caption, marginTop: 8 },
  skList: {},
  skRow: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 76 },
  skText: { flex: 1, gap: 8 },
});
