import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { InteractionManager, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import Animated, {
  SharedValue,
  makeMutable,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { ToastNotice, ToastTone } from '../components/ToastNotice';
import { Cascade, CascadeItem } from '../components/v2/reveal';
import { SkRow, SkRows, SkSectionTitle } from '../components/v2/Skeleton';
import { ClayNavBar, useLargeTitleScroll } from '../components/ClayLargeTitle';
import { EmptyMoment, Face, FilterPills, GrowIn, IconButton, RowCard } from '../components/v2';
import { filterLayer, useFilterMotion, type FilterMotion } from '../components/v2/Capsules';
import { V2, V2_GUTTER, V2_TYPE } from '../theme/v2';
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
import { formatDrivingTime, formatTime } from '../utils/date';

/** Icona 3D delle persone (l'unica, design-system §1.6): stato vuoto della lista. */
const PERSONE = require('../../assets/icons3d-ai/persone.png');
const EMPTY_ART = 132;

const monthsShort = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const daysShort = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
/**
 * «N da pagare» in nero solo da qui in su (Tiziano, 28/10): sotto è grigio
 * normale come il resto della riga, così la lista non è tutta nera.
 */
const DUE_STRONG_FROM = 3;
const dayMonth = (iso: string) => `${new Date(iso).getDate()} ${monthsShort[new Date(iso).getMonth()]}`;
/** Prossima guida in alto a destra, come l'ora di un messaggio: «ven 18 · 15:00» entro la settimana, poi «9 gen · 15:00». */
function whenLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = (d.getTime() - today.getTime()) / 86400000;
  const day = days < 7 ? `${daysShort[d.getDay()]} ${d.getDate()}` : dayMonth(iso);
  return `${day} · ${formatTime(iso)}`;
}

type With = { id: string; name: string };

/**
 * Tab «Allievi» (piano 018 fase 5, anteprime approvate da Tiziano il 17/12/2026): pattern Messaggi di Airbnb
 * per TUTTI i ruoli staff. Titolo grande, tondi grigi in alto, «I miei · Tutti» come pill di filtro (solo in
 * modalità autonoma), l'esame più vicino in evidenza, poi le righe: prima sezione «Guidano (con te) questa
 * settimana», poi «Gli altri». Righe senza frecce e senza fili; in alto a destra la prossima guida; «Con Marco»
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
  const students = data?.students ?? EMPTY;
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

  // Testi dello stato vuoto per ruolo (Tiziano 17/12/2026): il titolare È l'autoscuola.
  const owner = isOwner(autoscuolaRole);

  const common = {
    students,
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
    weekIds: data?.weekIds,
    weekAllIds: data?.weekAllIds,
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

type Item = { kind: 'head'; key: string; title: string } | { kind: 'st'; key: string; st: StudentEntry };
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
  weekIds,
  weekAllIds,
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
  students: StudentEntry[];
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
  weekIds: string[] | undefined;
  weekAllIds: string[] | undefined;
  withOf: Record<string, With>;
  refreshing: boolean;
  onRefresh: () => void;
  onOpen: (st: StudentEntry) => void;
}) {
  const visibleStudents = useMemo(
    () => (seg !== 'mine' ? students : students.filter((st) => st.assignedInstructorId === instructorId)),
    [seg, students, instructorId],
  );
  // «Con te» quando la lista è la propria (I miei, o istruttore senza modalità autonoma); in «Tutti» e per il
  // titolare puro chi guida questa settimana con chiunque.
  const mineView = !!instructorId && seg !== 'all';
  const weekSet = useMemo(
    () => new Set((mineView ? weekIds : weekAllIds ?? weekIds) ?? []),
    [mineView, weekIds, weekAllIds],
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
   * Le righe: senza ricerca, prima «Guidano (con te) questa settimana», poi «Gli altri» (piano 018 fase 5, la
   * striscia di volti che ripeteva gli stessi allievi è diventata questa sezione). In ricerca: in ordine
   * alfabetico, senza sezioni (chi cerca vuole un nome).
   */
  const items = useMemo<Item[]>(() => {
    if (query) {
      return students
        .filter((st) => fullName(st).toLowerCase().includes(query))
        .sort(byName)
        .map((st) => ({ kind: 'st', key: st.id, st }));
    }
    if (searching) return [...visibleStudents].sort(byName).map((st) => ({ kind: 'st', key: st.id, st }));
    const week = visibleStudents.filter((st) => weekSet.has(st.id));
    if (!week.length) return visibleStudents.map((st) => ({ kind: 'st', key: st.id, st }));
    const others = visibleStudents.filter((st) => !weekSet.has(st.id));
    return [
      { kind: 'head', key: 'h-week', title: mineView ? 'Guidano con te questa settimana' : 'Guidano questa settimana' },
      ...week.map((st): Item => ({ kind: 'st', key: st.id, st })),
      ...(others.length
        ? [{ kind: 'head', key: 'h-others', title: 'Gli altri' } as Item, ...others.map((st): Item => ({ kind: 'st', key: st.id, st }))]
        : []),
    ];
  }, [query, searching, students, visibleStudents, weekSet, mineView]);
  const studentCount = useMemo(() => items.filter((it) => it.kind === 'st').length, [items]);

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
    ({ item, index: i }: { item: Item; index: number }) =>
      item.kind === 'head' ? (
        <CascadeItem index={2 + i} bones={<SkSectionTitle w={item.key === 'h-week' ? 240 : 90} style={[s.sectionBones, i === 0 && s.sectionFirst]} />}>
          <Text style={[s.section, i === 0 && s.sectionFirst]} accessibilityRole="header">
            {item.title}
          </Text>
        </CascadeItem>
      ) : (
        <CascadeItem index={2 + i} bones={<SkRow i={i} />}>
          <StudentRow
            st={item.st}
            info={info[item.st.id]}
            step={steps[item.st.id]}
            exam={exams[item.st.id]}
            withName={withOf[item.st.id] && withOf[item.st.id].id !== instructorId ? withOf[item.st.id].name : null}
            onOpen={onOpen}
          />
        </CascadeItem>
      ),
    [info, steps, exams, withOf, instructorId, onOpen],
  );

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      y.value = e.contentOffset.y;
      // La barra in alto segue solo la lista che si vede.
      if (motion.to.value === index) scrollY.value = e.contentOffset.y;
    },
  });

  // Stato vuoto (Tiziano 17/12/2026, variante A): persone 3D, titolo, una riga giusta per chi guarda; senza CTA.
  const empty = (() => {
    if (query) return null;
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
          <CascadeItem index={2} bones={<SkSectionTitle w={240} style={[s.sectionBones, s.sectionFirst]} />} />
          <CascadeItem index={3} bones={<SkRows n={6} />} />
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
 * Riga allievo (pattern Messaggi di Airbnb, piano 018 fase 5): volto 48, nome 16/400, a destra la prossima
 * guida 13 grigia come l'ora di un messaggio, sotto la riga grigia 14. Niente freccia e niente filo: si tocca
 * per intero. In memo: si ridisegna solo se cambia lei.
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
        <View style={s.rowTop}>
          <Text style={s.rowName} numberOfLines={1}>
            {name}
          </Text>
          {step?.next ? <Text style={s.rowWhen}>{whenLabel(step.next)}</Text> : null}
        </View>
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
  pillsLayer: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 5 },
  examCard: { marginTop: 20 },
  // Il titolo di sezione sta 28 sotto il testo della riga prima (14 li mette già la riga).
  section: { ...V2_TYPE.sectionTitle, marginTop: 14, marginBottom: 4 },
  sectionFirst: { marginTop: 24 },
  sectionBones: { marginTop: 14, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 76, paddingVertical: 14 },
  rowPressed: { opacity: 0.55 },
  rowTexts: { flex: 1, minWidth: 0 },
  rowTop: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  rowName: { ...V2_TYPE.body, flex: 1, minWidth: 0 },
  rowWhen: { ...V2_TYPE.footnote, fontVariant: ['tabular-nums'] },
  rowSub: { ...V2_TYPE.meta, marginTop: 2 },
  rowDue: { color: V2.ink },
  empty: { marginTop: 72 },
  noResults: { alignItems: 'center', marginTop: 96, paddingHorizontal: 24 },
  noResultsTitle: { fontFamily: V2_FONT.semibold, fontSize: 18, lineHeight: 23, letterSpacing: -0.2, color: V2.ink, textAlign: 'center' },
  noResultsLine: { ...V2_TYPE.meta, lineHeight: 20, textAlign: 'center', marginTop: 8 },
});
