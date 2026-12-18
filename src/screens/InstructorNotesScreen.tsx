import React, { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { InteractionManager, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import Animated, {
  SharedValue,
  Easing,
  ReduceMotion,
  makeMutable,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { ToastNotice, ToastTone } from '../components/ToastNotice';
import { Cascade, CascadeItem } from '../components/v2/reveal';
import { SkRow, SkRows } from '../components/v2/Skeleton';
import { ClayNavBar, useLargeTitleScroll } from '../components/ClayLargeTitle';
import { EmptyMoment, Face, FilterPills, GrowIn, IconButton, RowCard } from '../components/v2';
import { filterLayer, useFilterMotion, type FilterFace, type FilterMotion } from '../components/v2/Capsules';
import { V2, V2_GUTTER, V2_TYPE } from '../theme/v2';
import {
  DEFAULT_PHASE_FILTER,
  inPhase,
  studentsFilterStore,
  type StudentsPhaseFilter,
} from '../stores/studentsFilterStore';
import { V2_FONT } from '../theme/fonts';
import { VITA_ART } from '../theme/vitaArt';
import { useSession } from '../context/SessionContext';
import { isOwner } from '../utils/roles';
import {
  StudentsTabInfo as StudentInfo,
  StudentsTabStep as StudentStep,
  StudentsTabStudent as StudentEntry,
  useStudentsTab,
} from '../hooks/queries/useStudentsTab';
import { useInstructorSettings } from '../hooks/queries/useInstructorSettings';
import { REQUIRED_DRIVING_MINUTES, drivingHoursRemainingLabel } from '../utils/mandatoryLessons';
import { formatDrivingTime } from '../utils/date';

/** Icona 3D delle persone (l'unica, design-system §1.6): stato vuoto della lista. */
const PERSONE = require('../../assets/icons3d-ai/persone.png');
const EMPTY_ART = 132;

const monthsShort = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
/**
 * «N da pagare» in nero solo da qui in su (Tiziano, 28/10): sotto è grigio
 * normale come il resto della riga, così la lista non è tutta nera.
 */
const DUE_STRONG_FROM = 3;
const dayMonth = (iso: string) => `${new Date(iso).getDate()} ${monthsShort[new Date(iso).getMonth()]}`;

type With = { id: string; name: string };

/**
 * Tab «Allievi» (piano 018 fase 5, anteprime approvate da Tiziano il 17/12/2026): pattern Messaggi di Airbnb
 * per TUTTI i ruoli staff. Titolo grande, tondi grigi in alto, «I miei · Tutti» come pill di filtro (solo in
 * modalità autonoma), l'esame più vicino in evidenza, poi UNA lista in ordine alfabetico (fase 5b; l'istruttore
 * vede solo chi è in fase guide). Righe senza frecce, fili né data a destra; «Con Marco»
 * quando l'allievo guida con un altro istruttore (per il titolare sempre). Il dettaglio è un form sheet
 * (`notes/[studentId]`). Niente pallini, chip né pillole.
 */
export const InstructorNotesScreen = () => {
  const router = useRouter();
  const { instructorId, autoscuolaRole } = useSession();
  // Fase 4 «zero spinner»: dati dalla cache persistita, aggiornati in
  // silenzio; lo skeleton solo alla primissima apertura (`isPending`).
  const tab = useStudentsTab();
  const data = tab.data;
  const loading = tab.isPending;
  // Testi dello stato vuoto e filtro per ruolo (Tiziano 17/12/2026): il titolare È l'autoscuola.
  const owner = isOwner(autoscuolaRole);
  // Istruttore (non titolare): solo chi è nella fase guide, niente patentati, solo teoria o in attesa (piano 018
  // fase 5b, Tiziano 17/12/2026). Senza fase (cache vecchia) l'allievo resta finché non arriva il dato.
  const allStudents = data?.students ?? EMPTY;
  /*
   * Titolare e istruttore-titolare (variante B, Tiziano 18/12/2026): la fase si sceglie nel foglio «Filtri» e parte
   * da «In guida»; la scelta vive in `studentsFilterStore`, così tornando sulla sezione resta com'era. La ricerca
   * guarda tutti (un patentato si trova anche col filtro su «In guida»).
   */
  const phase = useSyncExternalStore(studentsFilterStore.subscribe, studentsFilterStore.getPhase);
  const searchPool = useMemo(
    () => (owner ? allStudents : allStudents.filter((st) => !st.phase || st.phase === 'PRATICA')),
    [owner, allStudents],
  );
  /*
   * Cambio di fase: la lista resta montata; righe e riga che le conta si abbassano in 80 ms, cambiano, risalgono
   * in 120 ms (titolo, schede e tondi restano fermi). `shownPhase` è la fase delle righe a schermo.
   */
  const [shownPhase, setShownPhase] = useState(phase);
  const rowsFade = useSharedValue(1);
  useEffect(() => {
    if (phase === shownPhase) return;
    // Mai a zero (mai un fotogramma vuoto mentre le righe nuove si disegnano): si abbassano, cambiano, risalgono.
    rowsFade.value = withTiming(PHASE_DIP, PHASE_OUT, (done) => {
      if (done) runOnJS(setShownPhase)(phase);
    });
  }, [phase, shownPhase, rowsFade]);
  useEffect(() => {
    rowsFade.value = withTiming(1, PHASE_IN);
  }, [shownPhase, rowsFade]);
  const rowsFadeStyle = useAnimatedStyle(() => ({ opacity: rowsFade.value }));
  const students = useMemo(
    () => (owner ? allStudents.filter((st) => inPhase(st.phase, shownPhase)) : searchPool),
    [owner, allStudents, shownPhase, searchPool],
  );
  // «I miei / Tutti» e il filtro dipendono dalla modalità autonoma: la si
  // prende subito dalla cache delle impostazioni istruttore (la stessa
  // dell'Agenda), così le pill ci sono già sopra lo skeleton e la lista non
  // salta giù quando arrivano i dati.
  const instrSettings = useInstructorSettings();
  const autonomousMode = data?.autonomousMode ?? (instructorId ? instrSettings.data?.autonomousMode : false) ?? false;
  /*
   * Entrata nella sezione (Tiziano 16/12/2026, «la lista ci mette un attimo»): il primo disegno è leggero
   * (titolo, pill e lo skeleton con la forma delle righe); le righe vere arrivano al fotogramma dopo e lo
   * skeleton sfuma (200 ms). La lista «Tutti» si monta solo a interazioni finite (o al primo tocco su «Tutti»).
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
  const rowsPending = loading || !rowsReady;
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

  // Istruttore-titolare: «I miei · Tutti» come schede coi volti, identiche a «La mia · Tutti» dell'Agenda (variante
  // B). Titolare puro: niente schede. Istruttore: pill «I miei · Tutti» in modalità autonoma, come prima.
  const ownerTabs = owner && !!instructorId;
  const useClusters = ownerTabs || (!owner && autonomousMode && !!instructorId);
  const mineCount = useMemo(
    () => students.filter((st) => st.assignedInstructorId === instructorId).length,
    [students, instructorId],
  );
  // I volti delle schede: il proprio per «I miei», i primi tre della scuola (ordine dell'Agenda) per «Tutti».
  const instructors = data?.instructors;
  const tabFaces = useMemo(() => {
    const toFace = (i: { id: string; name: string; userId: string | null }): FilterFace => ({ key: i.id, userId: i.userId, name: i.name });
    const me = instructors?.find((i) => i.id === instructorId);
    return { mine: me ? [toFace(me)] : [], all: (instructors ?? []).slice(0, 3).map(toFace) };
  }, [instructors, instructorId]);

  // Il tondo dei filtri apre il foglio «Filtri» coi numeri per fase della scheda che si vede.
  const openFilters = useCallback(() => {
    const scope = ownerTabs && segment === 'mine' ? allStudents.filter((st) => st.assignedInstructorId === instructorId) : allStudents;
    const counts: Record<StudentsPhaseFilter, number> = { ALL: scope.length, AWAITING: 0, TEORIA: 0, PRATICA: 0, PATENTATO: 0 };
    for (const st of scope) counts[st.phase ?? 'PRATICA'] += 1;
    studentsFilterStore.setSeed({ counts });
    router.push('/(tabs)/notes/filters' as never);
  }, [ownerTabs, segment, allStudents, instructorId, router]);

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
   * «I miei · Tutti» = pill di FILTRO (Tiziano 16/12/2026): `FilterPills`, niente cursore né trascinamento.
   * Le due liste sono SEMPRE montate, una sopra l'altra in ordine fisso («Tutti» sopra, fondo pieno), ognuna
   * col suo scroll. Il tocco fa partire UN valore condiviso (`motion`) sul thread della UI: da lui il colore
   * delle pill e l'opacità delle liste; `segment` (chi prende i tocchi) arriva a dissolvenza finita.
   */
  const motion = useFilterMotion(segment === 'all' ? 1 : 0);
  const ys = useMemo(() => [makeMutable(0), makeMutable(0)] as const, []);
  const onPickUI = useCallback(
    (i: number) => {
      'worklet';
      scrollY.value = ys[i].value;
    },
    [scrollY, ys],
  );
  const mountAll = useCallback(() => setAllMounted(true), []);
  const pillsRest = useSharedValue(0);
  const showPills = useClusters && !searching;
  const pillsSlot = useMemo(
    () =>
      showPills ? (
        <View
          style={ownerTabs ? s.tabsSlot : s.pillsSlot}
          onLayout={(e) => {
            pillsRest.value = e.nativeEvent.layout.y;
          }}
        />
      ) : null,
    [showPills, pillsRest, ownerTabs],
  );
  const pillsStyle = useAnimatedStyle(() => {
    const from = ys[motion.from.value].value;
    const scroll = from + (ys[motion.to.value].value - from) * motion.t.value;
    return { transform: [{ translateY: LIST_TOP + pillsRest.value - scroll }] };
  });

  const common = {
    students,
    searchPool,
    phase: owner ? shownPhase : null,
    rowsFadeStyle,
    instructorId,
    owner,
    loading: rowsPending,
    searching,
    query: searchQuery.trim().toLowerCase(),
    rawQuery: searchQuery,
    info: data?.info ?? NO_INFO,
    steps: data?.steps ?? NO_STEPS,
    exams: data?.exams ?? NO_DATES,
    remaining: data?.remaining ?? NO_MINUTES,
    withOf: data?.withOf ?? NO_WITH,
    refreshing,
    onRefresh: handleRefresh,
    onOpen: navigateToStudent,
    scrollY,
  };

  return (
    <Cascade fast={!loading} pending={rowsPending}>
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
            {owner ? (
              // Puntino solo quando la fase non è quella di partenza («In guida»).
              <View>
                <IconButton
                  icon="options-outline"
                  onPress={openFilters}
                  label={phase === DEFAULT_PHASE_FILTER ? 'Filtri' : 'Filtri, fase cambiata'}
                  testID="students-filters"
                />
                {phase !== DEFAULT_PHASE_FILTER ? <View style={s.filterDot} pointerEvents="none" /> : null}
              </View>
            ) : null}
            {autonomousMode ? (
              // Accanto al tondo dei filtri (titolare in modalità autonoma) il gruppo prende il glifo delle persone.
              <IconButton
                icon={owner ? 'people-outline' : 'options-outline'}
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
        {showPills && ownerTabs ? (
          <Animated.View style={[s.pillsLayer, pillsStyle]} pointerEvents="box-none">
            <FilterPills<Segment>
              look="tabs"
              options={[
                { value: 'mine', label: 'I miei', faces: tabFaces.mine },
                { value: 'all', label: 'Tutti', faces: tabFaces.all },
              ]}
              value={segment}
              onChange={setSegment}
              onPick={mountAll}
              onPickUI={onPickUI}
              motion={motion}
              commit="end"
              testID="students"
            />
            <View style={s.tabsLine} />
          </Animated.View>
        ) : showPills ? (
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

/** Cambio di fase: le righe scendono a 0,3, cambiano e risalgono (insieme 200 ms). */
const PHASE_DIP = 0.3;
const PHASE_OUT = { duration: 80, easing: Easing.in(Easing.quad), reduceMotion: ReduceMotion.Never } as const;
const PHASE_IN = { duration: 120, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never } as const;

/** Le parole della fase: riga che conta («12 allievi in guida») e stato vuoto («Nessun allievo in guida»). */
const PHASE_WORDS: Record<StudentsPhaseFilter, { one: string; many: string; empty: string }> = {
  ALL: { one: 'allievo', many: 'allievi', empty: '' },
  PRATICA: { one: 'allievo in guida', many: 'allievi in guida', empty: 'in guida' },
  TEORIA: { one: 'allievo in teoria', many: 'allievi in teoria', empty: 'in teoria' },
  PATENTATO: { one: 'patentato', many: 'patentati', empty: 'patentato' },
  AWAITING: { one: 'allievo in attesa', many: 'allievi in attesa', empty: 'in attesa' },
};
const phaseCountLabel = (n: number, phase: StudentsPhaseFilter) =>
  `${n} ${n === 1 ? PHASE_WORDS[phase].one : PHASE_WORDS[phase].many}`;
/** `paddingTop` delle liste: serve anche a mettere le pill alla quota del loro posto. */
const LIST_TOP = 4;
/** Altezza delle schede coi volti di `FilterPills look="tabs"`. */
const TABS_H = 38 + 5 + 15 + 9;

type Item = { key: string; st: StudentEntry };
const fullName = (st: StudentEntry) => `${st.firstName} ${st.lastName}`;
const byName = (a: StudentEntry, b: StudentEntry) => fullName(a).localeCompare(fullName(b), 'it');

/**
 * Una delle due liste («I miei» o «Tutti»; `seg` null = senza modalità autonoma). Sempre montata: calcola da sé
 * le sezioni e l'esame in evidenza. La sua opacità la governa il cambio di pill (`motion`, `filterLayer`).
 */
const StudentsListBody = React.memo(function StudentsListBody({
  seg,
  index,
  motion,
  y,
  scrollY,
  pills,
  students,
  searchPool,
  phase,
  rowsFadeStyle,
  instructorId,
  owner,
  loading,
  searching,
  query,
  rawQuery,
  info,
  steps,
  exams,
  remaining,
  withOf,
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
  /** Gli allievi della fase scelta (titolare) o della fase guide (istruttore). */
  students: StudentEntry[];
  /** Dove cerca la ricerca: per il titolare tutti, a prescindere dalla fase. */
  searchPool: StudentEntry[];
  /** Fase scelta nei «Filtri» (titolare e istr.-titolare); `null` = niente filtro (istruttore). */
  phase: StudentsPhaseFilter | null;
  rowsFadeStyle: React.ComponentProps<typeof Animated.View>['style'];
  instructorId: string | null | undefined;
  owner: boolean;
  loading: boolean;
  searching: boolean;
  query: string;
  rawQuery: string;
  info: Record<string, StudentInfo>;
  steps: Record<string, StudentStep>;
  exams: Record<string, string>;
  remaining: Record<string, number>;
  withOf: Record<string, With>;
  refreshing: boolean;
  onRefresh: () => void;
  onOpen: (st: StudentEntry) => void;
}) {
  const visibleStudents = useMemo(
    () => (seg !== 'mine' ? students : students.filter((st) => st.assignedInstructorId === instructorId)),
    [seg, students, instructorId],
  );

  // Il prossimo esame fra gli allievi visibili: la card in evidenza.
  const nextExam = useMemo(() => {
    let best: { student: StudentEntry; iso: string } | null = null;
    for (const st of visibleStudents) {
      const iso = exams[st.id];
      if (iso && (!best || new Date(iso) < new Date(best.iso))) best = { student: st, iso };
    }
    return best;
  }, [visibleStudents, exams]);

  /*
   * Una lista sola (piano 018 fase 5b, Tiziano 17/12/2026: via «Guidano (con te) questa settimana» e «Gli
   * altri») in ordine alfabetico, come i contatti: tolta l'ora della prossima guida dalla riga (Tiziano
   * 17/12/2026), un ordine per prossima guida non si leggerebbe più. In ricerca: i nomi che corrispondono.
   */
  const items = useMemo<Item[]>(() => {
    const pool = query ? searchPool.filter((st) => fullName(st).toLowerCase().includes(query)) : visibleStudents;
    return [...pool].sort(byName).map((st) => ({ key: st.id, st }));
  }, [query, searchPool, visibleStudents]);
  const studentCount = items.length;

  // Card condizionale (Tiziano 16/12/2026): niente skeleton. Con la cache c'è già al primo disegno; se arriva
  // dopo (o torna dopo una ricerca) il contenitore cresce in 250 ms e la card entra in dissolvenza (`GrowIn`).
  const examShown = !!nextExam && !query && !searching;
  const examCard = (() => {
    if (!nextExam) return null;
    const missing = remaining[nextExam.student.id] ?? REQUIRED_DRIVING_MINUTES;
    const who = withOf[nextExam.student.id];
    const base = missing === 0 ? 'Obbligo guide completato' : `${drivingHoursRemainingLabel(missing)} all’obbligo`;
    return (
      <RowCard
        icon={VITA_ART.esame}
        title={`${nextExam.student.firstName} all’esame il ${dayMonth(nextExam.iso)}`}
        subtitle={who && who.id !== instructorId ? `${base} · con ${who.name}` : base}
        onPress={() => onOpen(nextExam.student)}
        style={s.examCard}
        testID={seg === 'all' ? undefined : 'students-next-exam'}
      />
    );
  })();

  const renderItem = useCallback(
    ({ item, index: i }: { item: Item; index: number }) => (
        <CascadeItem index={2 + i} bones={<SkRow i={i} />}>
          <Animated.View style={rowsFadeStyle}>
            <StudentRow
              st={item.st}
              info={info[item.st.id]}
              step={steps[item.st.id]}
              exam={exams[item.st.id]}
              withName={withOf[item.st.id] && withOf[item.st.id].id !== instructorId ? withOf[item.st.id].name : null}
              onOpen={onOpen}
            />
          </Animated.View>
        </CascadeItem>
      ),
    [info, steps, exams, withOf, instructorId, onOpen, rowsFadeStyle],
  );

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      y.value = e.contentOffset.y;
      // La barra in alto segue solo la lista che si vede.
      if (motion.to.value === index) scrollY.value = e.contentOffset.y;
    },
  });

  // Stato vuoto (Tiziano 17/12/2026, variante A): persone 3D, titolo, una riga giusta per chi guarda; senza CTA.
  // C'è qualcuno nella scheda, fase a parte? Se sì e la fase scelta è vuota, lo stato vuoto parla della fase.
  const scopeHasAnyone = useMemo(
    () => (seg === 'mine' ? searchPool.some((st) => st.assignedInstructorId === instructorId) : searchPool.length > 0),
    [seg, searchPool, instructorId],
  );
  const empty = (() => {
    if (query) return null;
    if (phase && phase !== 'ALL' && scopeHasAnyone) {
      return { title: `Nessun allievo ${PHASE_WORDS[phase].empty}`, line: 'Prova a cambiare la fase nei filtri.' };
    }
    if (seg === 'mine' && owner) {
      return { title: 'Nessun allievo tuo', line: 'Gli allievi della tua autoscuola sono in «Tutti».' };
    }
    if (owner) return { title: 'Ancora nessun allievo', line: 'Quando iscrivi un allievo alla tua autoscuola, lo trovi qui.' };
    return { title: 'Ancora nessun allievo', line: 'Quando l’autoscuola ti assegna un allievo, lo trovi qui.' };
  })();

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
      {/* Cosa si vede, come «Oltre 1.000 alloggi» di Airbnb: posto fisso, il testo cambia in dissolvenza con le righe. */}
      {phase && !searching ? (
        <Animated.View style={[s.countLine, rowsFadeStyle]}>
          <Text style={s.countText} numberOfLines={1}>
            {loading || studentCount === 0 ? ' ' : phaseCountLabel(studentCount, phase)}
          </Text>
        </Animated.View>
      ) : null}

      <CascadeItem index={1}>
        <GrowIn show={examShown}>{examCard}</GrowIn>
      </CascadeItem>

      {loading ? null : studentCount === 0 ? (
        query ? (
          // Nessun risultato: solo testo, come la ricerca di Airbnb (un'icona 3D lì non dice niente).
          <View style={s.noResults}>
            <Text style={s.noResultsTitle}>Nessun risultato</Text>
            <Text style={s.noResultsLine}>{`Nessun allievo si chiama «${rawQuery.trim()}».`}</Text>
          </View>
        ) : empty ? (
          <EmptyMoment art={PERSONE} artW={EMPTY_ART} artH={EMPTY_ART} title={empty.title} line={empty.line} style={s.empty} />
        ) : null
      ) : null}
      {loading ? (
        <>
          <CascadeItem index={2} bones={<SkRows n={6} />} />
        </>
      ) : null}
    </View>
  );

  return (
    <Animated.FlatList
      data={loading ? NO_ITEMS : items}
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
 * Lo strato di una lista: opacità dal cambio di pill (`motion`, thread della UI); `active` (stato React, arriva a
 * dissolvenza finita) decide solo chi prende i tocchi. Il corpo è in memo a parte.
 */
type StudentsListProps = React.ComponentProps<typeof StudentsListBody> & { active: boolean };
const StudentsList = React.memo(function StudentsList({ active, ...body }: StudentsListProps) {
  const { index, motion } = body;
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
const NO_ITEMS: Item[] = [];
const NO_INFO: Record<string, StudentInfo> = {};
const NO_STEPS: Record<string, StudentStep> = {};
const NO_DATES: Record<string, string> = {};
const NO_MINUTES: Record<string, number> = {};
const NO_WITH: Record<string, With> = {};
const keyOf = (it: Item) => it.key;

/** Seconda riga: «Con Marco» · esame · da pagare; se non c'è altro, le ore di guida. */
function rowSubtitle(
  info: StudentInfo | undefined,
  step: StudentStep | undefined,
  exam: string | undefined,
  withName: string | null,
): React.ReactNode {
  const due = step?.unpaid
    ? step.byTime
      ? `${formatDrivingTime(step.unpaidMinutes)} da pagare`
      : `${step.unpaid} da pagare`
    : null;
  const parts: string[] = [];
  if (withName) parts.push(`Con ${withName}`);
  if (exam) parts.push(`Esame il ${dayMonth(exam)}`);
  if (!exam && !due) {
    const done = info?.doneMinutes ?? 0;
    const required = info?.requiredMinutes ?? REQUIRED_DRIVING_MINUTES;
    parts.push(
      !info || info.total === 0
        ? 'Nessuna guida ancora'
        : done === 0
          ? 'Nessuna guida fatta'
          : done >= required
          ? 'Obbligo guide completato'
          : `${formatDrivingTime(done)} su ${formatDrivingTime(required)} di guida`,
    );
  }
  const lead = parts.join(' · ');
  if (!due) return lead;
  return (
    <>
      {lead}
      {lead ? ' · ' : null}
      <Text style={(step?.unpaid ?? 0) >= DUE_STRONG_FROM ? s.rowDue : null}>{due}</Text>
    </>
  );
}

/**
 * Riga allievo (pattern Messaggi di Airbnb, piano 018 fase 5): volto 48, nome 16/400, sotto la riga grigia 14.
 * Niente data a destra (Tiziano 17/12/2026: «ven 18 · 10:00» tolta da tutte le righe), niente freccia né filo:
 * si tocca per intero. In memo: si ridisegna solo se cambia lei.
 */
const StudentRow = React.memo(function StudentRow({
  st,
  info,
  step,
  exam,
  withName,
  onOpen,
}: {
  st: StudentEntry;
  info: StudentInfo | undefined;
  step: StudentStep | undefined;
  exam: string | undefined;
  withName: string | null;
  onOpen: (st: StudentEntry) => void;
}) {
  const name = fullName(st);
  return (
    <Pressable
      onPress={() => onOpen(st)}
      style={({ pressed }) => [s.row, pressed && s.rowPressed]}
      accessibilityRole="button"
      accessibilityLabel={name}
      testID={`student-row-${st.id}`}
    >
      <Face userId={st.id} name={name} size={48} />
      <View style={s.rowTexts}>
        <Text style={s.rowName} numberOfLines={1}>
          {name}
        </Text>
        <Text style={s.rowSub} numberOfLines={1}>
          {rowSubtitle(info, step, exam, withName)}
        </Text>
      </View>
    </Pressable>
  );
});

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  content: { paddingHorizontal: V2_GUTTER, paddingTop: LIST_TOP, paddingBottom: 130 },
  large: { paddingTop: 2 },
  largeTitle: { ...V2_TYPE.largeTitle },
  stage: { flex: 1 },
  // Fondo pieno: la lista sopra, piena, copre quella sotto.
  layer: { backgroundColor: V2.bg },
  pillsSlot: { marginTop: 16, height: 40 },
  // Schede coi volti (istr.-titolare): 38 volti + 5 + 15 etichetta + 9 sotto (come l'Agenda), poi il filo.
  tabsSlot: { marginTop: 14, height: TABS_H + StyleSheet.hairlineWidth },
  tabsLine: { height: StyleSheet.hairlineWidth, backgroundColor: V2.line },
  pillsLayer: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 5 },
  // Puntino del tondo dei filtri (Airbnb Esplora): nero con l'anello bianco, in alto a destra.
  filterDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: V2.ink,
    borderWidth: 1.5,
    borderColor: V2.bg,
  },
  countLine: { marginTop: 16, alignItems: 'center' },
  countText: { ...V2_TYPE.rowTitle, textAlign: 'center' },
  examCard: { marginTop: 20 },
  // Il titolo di sezione sta 28 sotto il testo della riga prima (14 li mette già la riga).
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 76, paddingVertical: 14 },
  rowPressed: { opacity: 0.55 },
  rowTexts: { flex: 1, minWidth: 0 },
  rowName: { ...V2_TYPE.body },
  rowSub: { ...V2_TYPE.meta, marginTop: 2 },
  rowDue: { color: V2.ink },
  empty: { marginTop: 72 },
  noResults: { alignItems: 'center', marginTop: 96, paddingHorizontal: 24 },
  noResultsTitle: { fontFamily: V2_FONT.semibold, fontSize: 18, lineHeight: 23, letterSpacing: -0.2, color: V2.ink, textAlign: 'center' },
  noResultsLine: { ...V2_TYPE.meta, lineHeight: 20, textAlign: 'center', marginTop: 8 },
});
