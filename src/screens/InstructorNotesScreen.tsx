import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, InteractionManager, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Animated, {
  Easing,
  ReduceMotion,
  SharedValue,
  makeMutable,
  useAnimatedScrollHandler,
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
import { EmptyState, Face, FilterPills, IconButton, RowCard } from '../components/v2';
import { filterLayer, useFilterMotion, type FilterMotion } from '../components/v2/Capsules';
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
 * con una riga umana, ricerca sempre visibile, «I miei · Tutti» come pill di
 * filtro (`FilterPills`, solo in modalità autonoma; Tiziano 16/12/2026), l'esame più vicino in evidenza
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
  // dell'Agenda), così le pill ci sono già sopra lo skeleton e la lista non
  // salta giù quando arrivano i dati.
  const instrSettings = useInstructorSettings();
  const autonomousMode = data?.autonomousMode ?? (instructorId ? instrSettings.data?.autonomousMode : false) ?? false;
  /*
   * Entrata nella sezione (Tiziano 16/12/2026, «la lista ci mette un attimo»): misurato ~300 ms di Agenda
   * ferma dopo il tocco (React montava le due liste, ~14 righe l'una) e poi un vuoto sotto le pill. Ora il
   * primo disegno è leggero: titolo, pill e lo skeleton con la forma delle righe; le righe vere arrivano al
   * fotogramma dopo e lo skeleton sfuma (200 ms, `useReveal`). La lista «Tutti» si monta solo a interazioni
   * finite (o al primo tocco su «Tutti»). I dati sono quelli in cache (`useStudentsTab`, cache persistita).
   */
  const [rowsReady, setRowsReady] = useState(false);
  const [allMounted, setAllMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setRowsReady(true));
    return () => cancelAnimationFrame(id);
  }, []);
  useEffect(() => {
    if (!rowsReady) return;
    const h = InteractionManager.runAfterInteractions(() => setAllMounted(true));
    return () => h.cancel();
  }, [rowsReady]);
  // Le righe (anche da cache) entrano solo quando la sezione è a fuoco (`Cascade`): fino ad allora c'era un
  // vuoto di ~200 ms sotto le pill. Lo skeleton copre proprio quell'attesa e sfuma mentre le righe entrano.
  const focused = useIsFocused();
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (focused) setSeen(true);
  }, [focused]);
  const rowsPending = loading || !rowsReady;
  const showSkeleton = rowsPending || !seen;
  const reveal = useReveal(showSkeleton);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null);
  const [segment, setSegment] = useState<Segment>('mine');
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const { scrollY } = useLargeTitleScroll();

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
    () => students.filter((st) => st.assignedInstructorId === instructorId).length,
    [students, instructorId],
  );

  const navigateToStudent = useCallback(
    (student: StudentEntry) => {
      router.push({
        pathname: '/(tabs)/notes/[studentId]',
        params: { studentId: student.id, name: `${student.firstName} ${student.lastName}` },
      } as never);
    },
    [router],
  );

  /*
   * «I miei · Tutti» = pill di FILTRO (Tiziano 16/12/2026, come Prendi · Cedi e
   * Fatte · In programma): `FilterPills`, niente cursore né trascinamento. Le due
   * liste sono SEMPRE montate, una sopra l'altra in ordine fisso («Tutti» sopra,
   * fondo pieno), ognuna col suo scroll e le sue righe. Il tocco è un gesto sul
   * thread della UI che fa partire UN valore condiviso (`motion`, `FilterMotion`):
   * da lui il colore delle pill e l'opacità delle liste. Nessun setState durante la
   * dissolvenza: `segment` (chi prende i tocchi) arriva a dissolvenza finita.
   */
  const motion = useFilterMotion(segment === 'all' ? 1 : 0);
  const ys = useMemo(() => [makeMutable(0), makeMutable(0)] as const, []);
  // Sul thread della UI, nello stesso fotogramma del tocco: la barra in alto segue lo scroll della lista che arriva.
  const onPickUI = useCallback(
    (i: number) => {
      'worklet';
      scrollY.value = ys[i].value;
    },
    [scrollY, ys],
  );
  // Le pill sono UNE sole, sopra le due liste: scorrono col titolo della lista che si vede (durante il cambio
  // da quella vecchia a quella nuova), così non c'è mai una pill doppia a metà dissolvenza. Nelle liste c'è
  // solo il loro posto (`pillsSlot`), che ne misura la quota.
  // Tocco su «Tutti» prima che la lista sia montata (entrata appena fatta): la si monta subito.
  const mountAll = useCallback(() => setAllMounted(true), []);
  const pillsRest = useSharedValue(0);
  const showPills = useClusters && !searching;
  const pillsSlot = useMemo(
    () =>
      showPills ? (
        <View
          style={s.pillsSlot}
          onLayout={(e) => {
            pillsRest.value = e.nativeEvent.layout.y;
          }}
        />
      ) : null,
    [showPills, pillsRest],
  );
  const pillsStyle = useAnimatedStyle(() => {
    const from = ys[motion.from.value].value;
    const scroll = from + (ys[motion.to.value].value - from) * motion.t.value;
    return { transform: [{ translateY: LIST_TOP + pillsRest.value - scroll }] };
  });

  const common = {
    students,
    instructorId,
    loading: rowsPending,
    searching,
    query: searchQuery.trim().toLowerCase(),
    rawQuery: searchQuery,
    info: data?.info ?? NO_INFO,
    steps: data?.steps ?? NO_STEPS,
    exams: data?.exams ?? NO_DATES,
    remaining: data?.remaining ?? NO_MINUTES,
    weekIds: data?.weekIds,
    reveal,
    refreshing,
    onRefresh: handleRefresh,
    onOpen: navigateToStudent,
    scrollY,
  };

  return (
    <Cascade fast={!loading} pending={showSkeleton}>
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
      <View style={s.stage} collapsable={false}>
        {useClusters ? (
          (allMounted || segment === 'all' ? (['mine', 'all'] as const) : (['mine'] as const)).map((seg) => (
            <StudentsList
              key={seg}
              {...common}
              seg={seg}
              index={seg === 'all' ? 1 : 0}
              active={seg === segment}
              motion={motion}
              y={ys[seg === 'all' ? 1 : 0]}
              pills={pillsSlot}
            />
          ))
        ) : (
          <StudentsList {...common} seg={null} index={0} active motion={motion} y={ys[0]} pills={null} />
        )}
        {showPills ? (
          <Animated.View style={[s.pillsLayer, pillsStyle]} pointerEvents="box-none">
            <FilterPills<Segment>
              options={[
                { value: 'mine', label: mineCount ? `I miei · ${mineCount}` : 'I miei' },
                { value: 'all', label: 'Tutti' },
              ]}
              value={segment}
              onChange={setSegment}
              onPick={mountAll}
              onPickUI={onPickUI}
              motion={motion}
              commit="end"
              align="left"
              testID="students"
            />
          </Animated.View>
        ) : null}
      </View>
    </View>
    </Cascade>
  );
};

type Segment = 'mine' | 'all';
/** `paddingTop` delle liste: serve anche a mettere le pill alla quota del loro posto. */
const LIST_TOP = 4;

/**
 * Una delle due liste («I miei» o «Tutti»; `seg` null = senza modalità
 * autonoma, tutti). Sempre montata: calcola da sé chi mostra, i volti della
 * settimana e l'esame in evidenza. La sua opacità la governa il cambio di pill
 * (`motion`, `filterLayer`): in ordine fisso, quella sopra entra o esce.
 */
const StudentsListBody = React.memo(function StudentsListBody({
  seg,
  index,
  motion,
  y,
  scrollY,
  pills,
  students,
  instructorId,
  loading,
  searching,
  query,
  rawQuery,
  info,
  steps,
  exams,
  remaining,
  weekIds: weekIdList,
  reveal,
  refreshing,
  onRefresh,
  onOpen,
}: {
  seg: Segment | null;
  index: number;
  motion: FilterMotion;
  y: SharedValue<number>;
  scrollY: SharedValue<number>;
  pills: React.ReactNode;
  students: StudentEntry[];
  instructorId: string | null | undefined;
  loading: boolean;
  searching: boolean;
  query: string;
  rawQuery: string;
  info: Record<string, StudentInfo>;
  steps: Record<string, StudentStep>;
  exams: Record<string, string>;
  remaining: Record<string, number>;
  weekIds: string[] | undefined;
  reveal: ReturnType<typeof useReveal>;
  refreshing: boolean;
  onRefresh: () => void;
  onOpen: (st: StudentEntry) => void;
}) {
  const visibleStudents = useMemo(
    () => (seg !== 'mine' ? students : students.filter((st) => st.assignedInstructorId === instructorId)),
    [seg, students, instructorId],
  );
  const shown = useMemo(
    () => (query ? students.filter((st) => `${st.firstName} ${st.lastName}`.toLowerCase().includes(query)) : visibleStudents),
    [query, students, visibleStudents],
  );

  // Chi ha una guida mia (non annullata) da lunedì a domenica: calcolato col caricamento (`useStudentsTab`).
  const weekIds = useMemo(() => new Set(weekIdList ?? []), [weekIdList]);
  /** Chi guida con me questa settimana (fra gli allievi in lista): i volti in cima. */
  const weekFaces = useMemo(() => visibleStudents.filter((st) => weekIds.has(st.id)), [visibleStudents, weekIds]);
  const weekVisible = useMemo(() => new Set(weekFaces.map((st) => st.id)), [weekFaces]);
  // Il prossimo esame fra gli allievi visibili: la card in evidenza.
  const nextExam = useMemo(() => {
    let best: { student: StudentEntry; iso: string } | null = null;
    for (const st of visibleStudents) {
      const iso = exams[st.id];
      if (iso && (!best || new Date(iso) < new Date(best.iso))) best = { student: st, iso };
    }
    return best;
  }, [visibleStudents, exams]);

  const facesStrip =
    // Nel primo disegno anche lei (con i dati in cache): così lo skeleton parte già al posto delle righe.
    // La sua presenza (e quanti volti) viene dalla cache: lo skeleton ne ripete l'impalcatura nello stesso posto,
    // titolo di sezione + volti tondi col nome sotto, così la dissolvenza non sposta niente (Tiziano 16/12/2026).
    weekFaces.length > 0 && !query && !searching ? (
      <View style={s.faces}>
        <CascadeItem index={0}>
          <Text style={s.facesTitle}>Guidano con te questa settimana</Text>
          <WeekFaces all={weekFaces} visible={weekVisible} onOpen={onOpen} />
        </CascadeItem>
        {reveal.skeleton ? (
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, reveal.bones]}>
            <SkeletonPulse>
              <View style={s.skFacesTitle}>
                <Bone w={232} h={16} r={6} />
              </View>
              <View style={s.skFacesRow}>
                {weekFaces.slice(0, 5).map((st) => (
                  <View key={st.id} style={s.face}>
                    <Bone w={58} h={58} r={29} />
                    <Bone w={40} h={11} r={5} style={s.skFaceName} />
                  </View>
                ))}
              </View>
            </SkeletonPulse>
          </Animated.View>
        ) : null}
      </View>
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
          onPress={() => onOpen(nextExam.student)}
          style={s.examCard}
          testID={seg === 'all' ? undefined : 'students-next-exam'}
        />
      </CascadeItem>
    );
  })();

  // Righe montate UNA volta sola (fluidità 29/10, Tiziano): la lista ha sempre
  // tutti gli allievi; la ricerca nasconde le righe che non c'entrano, senza
  // smontarle né rimontare la lista.
  const order = useMemo(() => {
    const pos = new Map<string, number>();
    shown.forEach((st, i) => pos.set(st.id, i));
    return pos;
  }, [shown]);
  const onRowBase = useCallback(() => undefined, []);
  const rows = seg === 'mine' && !query ? visibleStudents : students;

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
          onOpen={onOpen}
          onBase={onRowBase}
        />
        </CascadeItem>
      );
    },
    [order, shown.length, info, steps, exams, reveal.progress, onOpen, onRowBase],
  );

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      y.value = e.contentOffset.y;
      // La barra in alto segue solo la lista che si vede.
      if (motion.to.value === index) scrollY.value = e.contentOffset.y;
    },
  });
  const header = (
    <View>
      {searching ? null : (
        <View style={s.large}>
          <Text style={s.largeTitle} accessibilityRole="header">
            Allievi
          </Text>
        </View>
      )}
      {pills}

      {facesStrip}

      {examCard}

      {loading ? (
        <View style={s.listGap} />
      ) : shown.length === 0 ? (
        <EmptyState
          icon={VITA_ART.volante}
          title={query ? 'Nessun risultato' : 'Ancora nessun allievo'}
          text={query ? `Nessun allievo si chiama «${rawQuery.trim()}».` : 'Quando l’autoscuola ti assegna un allievo, lo trovi qui.'}
        />
      ) : (
        <View style={s.listGap} />
      )}
      {/* Skeleton v2 con la forma delle righe, nello stesso posto della lista:
          all'arrivo dei dati le righe entrano sopra mentre lui sfuma (200 ms). */}
      {reveal.skeleton ? (
        // Senza righe ancora (primo disegno) sta nel flusso, al loro posto: assoluto e con la lista vuota finiva
        // fuori dal contenuto e non si vedeva. Quando le righe arrivano passa sopra di loro, stessa quota, e sfuma.
        <Animated.View pointerEvents="none" style={[loading ? null : s.backdrop, reveal.bones]}>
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
    <Animated.FlatList
      data={loading ? EMPTY : rows}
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
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={V2.ink3} colors={[V2.ink]} />}
    />
  );
});

/**
 * Lo strato di una lista: opacità dal cambio di pill (`motion`, thread
 * della UI); `active` (stato React, arriva a dissolvenza finita) decide solo chi
 * prende i tocchi. Il corpo è in memo a parte: cambiare `active` non ridisegna la lista.
 */
type StudentsListProps = React.ComponentProps<typeof StudentsListBody> & { active: boolean };
const StudentsList = React.memo(function StudentsList({ active, ...body }: StudentsListProps) {
  const { index, motion } = body;
  // Ordine fisso («Tutti» sopra), fondo pieno: quella sotto resta piena, quella sopra entra o esce (`filterLayer`).
  const layerStyle = useAnimatedStyle(() => ({ opacity: filterLayer(motion, index) }));
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, s.layer, layerStyle]}
      pointerEvents={active ? 'auto' : 'none'}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
    >
      <StudentsListBody {...body} />
    </Animated.View>
  );
});

const EMPTY: StudentEntry[] = [];
const NO_INFO: Record<string, StudentInfo> = {};
const NO_STEPS: Record<string, StudentStep> = {};
const NO_DATES: Record<string, string> = {};
const NO_MINUTES: Record<string, number> = {};
/** Larghezze dei nomi nello skeleton: non tutte uguali, come i nomi veri. */
const SKELETON_ROWS = ['48%', '56%', '40%', '52%', '44%', '58%'] as const;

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
 * persone — righe semplici senza card, volto 48 piatto, nome 16 regolare,
 * riga grigia 14 («da pagare» in nero, sempre regolare, quando c'è da fare), filo `#EBEBEB`
 * dal testo in poi, chevron. Margine 24, titolo grande 32.
 */
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  content: { paddingHorizontal: V2_GUTTER, paddingTop: LIST_TOP, paddingBottom: 130 },
  large: { paddingTop: 2 },
  largeTitle: { ...V2_TYPE.largeTitle },
  stage: { flex: 1 },
  // Fondo pieno: la lista sopra, piena, copre quella sotto.
  layer: { backgroundColor: V2.bg },
  // Pill di filtro sotto il titolo grande, come Passaguida e Guide (alte 40): il posto nella lista e le pill vere sopra.
  pillsSlot: { marginTop: 16, height: 40 },
  pillsLayer: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 5 },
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
  rowName: { ...V2_TYPE.body },
  rowSub: { ...V2_TYPE.meta, flexShrink: 1, marginTop: 2 },
  rowDue: { color: V2.ink },
  faces: { marginTop: 28 },
  facesTitle: { ...V2_TYPE.sectionTitle },
  facesScroll: { marginHorizontal: -V2_GUTTER },
  facesRow: { gap: 16, paddingHorizontal: V2_GUTTER, paddingTop: 14, paddingBottom: 4 },
  face: { alignItems: 'center', width: 64 },
  faceName: { ...V2_TYPE.footnote, color: V2.ink, marginTop: 8 },
  skList: {},
  // Stesse quote della striscia vera: riga del titolo 24 (osso 16 al centro), volti 58 a 14 sotto, nome 19 a 8.
  skFacesTitle: { height: 24, justifyContent: 'center' },
  skFacesRow: { flexDirection: 'row', gap: 16, paddingTop: 14, paddingBottom: 4 },
  skFaceName: { marginTop: 12 },
  skRow: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 76 },
  skText: { flex: 1, gap: 8 },
});
