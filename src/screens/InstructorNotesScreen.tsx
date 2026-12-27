import React, { startTransition, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ActionSheetIOS, Alert, InteractionManager, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useBroadcastAudience, useStudentsBootstrap } from '../hooks/queries/useOwnerStudents';
import Animated, {
  Easing,
  ReduceMotion,
  SharedValue,
  makeMutable,
  runOnJS,
  runOnUI,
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
import { EmptyMoment, Face, FilterMenuPill, FilterPills, GrowIn, IconButton, RowCard, type FilterMenuOption } from '../components/v2';
import { afterFirstFrame, FILTER_PILL, layerOpacity, useFilterMotion, type FilterMotion } from '../components/v2/Capsules';

/** Cambio di fase coi dati già in memoria: la lista sfuma via e rientra, ~230 ms in tutto, niente skeleton. */
// Stessa durata della chiusura del menu Reglo (150 ms): lo scambio delle righe cade a schermo fermo.
const PHASE_IN = { duration: 140, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never } as const;
import { V2, V2_GUTTER, V2_TYPE } from '../theme/v2';
import { inPhase, studentsFilterStore, type StudentsPhaseFilter } from '../stores/studentsFilterStore';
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
  // Titolare: tardive da decidere (precaricate: il menu «…» le conta e la pagina si apre piena).
  const lateCount = useStudentsBootstrap(owner).data?.late.length ?? 0;
  useBroadcastAudience(owner);
  const openOwnerMenu = useCallback(() => {
    const items = [
      { label: lateCount ? `Cancellazioni tardive (${lateCount})` : 'Cancellazioni tardive', route: '/(tabs)/notes/late-cancellations' },
      { label: 'Invia comunicato', route: '/(tabs)/notes/broadcast' },
    ];
    const run = (i: number) => {
      const it = items[i];
      if (it) router.push(it.route as never);
    };
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: [...items.map((it) => it.label), 'Annulla'], cancelButtonIndex: items.length },
        run,
      );
    } else {
      Alert.alert('Allievi', undefined, [
        ...items.map((it, i) => ({ text: it.label, onPress: () => run(i) })),
        { text: 'Annulla', style: 'cancel' as const },
      ]);
    }
  }, [lateCount, router]);
  // Istruttore (non titolare): solo chi è nella fase guide, niente patentati, solo teoria o in attesa (piano 018
  // fase 5b, Tiziano 17/12/2026). Senza fase (cache vecchia) l'allievo resta finché non arriva il dato.
  const allStudents = data?.students ?? EMPTY;
  /*
   * Titolare e istruttore-titolare (variante A «come Messaggi di Airbnb», Tiziano 18/12/2026): la fase si sceglie
   * dalla pill «In guida ⌄» col menu nativo e parte da «In guida»; la scelta vive in `studentsFilterStore`, così
   * tornando sulla sezione resta com'era. La ricerca guarda tutti (un patentato si trova anche su «In guida»).
   */
  const phase = useSyncExternalStore(studentsFilterStore.subscribe, studentsFilterStore.getPhase);
  const searchPool = useMemo(
    () => (owner ? allStudents : allStudents.filter((st) => !st.phase || st.phase === 'PRATICA')),
    [owner, allStudents],
  );
  /*
   * Cambio di fase e di «I miei / Tutti» (Tiziano 18/12/2026): i dati di ogni filtro sono GIÀ in memoria (tutte le
   * fasi arrivano con `useStudentsTab`, cache persistita, già divise in `byPhase`), quindi niente skeleton e
   * niente cascata: lo skeleton c'è solo alla prima apertura senza dati. «I miei / Tutti»: due liste sempre
   * montate in dissolvenza incrociata (`layerOpacity`). Fase: vedi `onPhasePickNow` più sotto.
   */
  const shownPhase = phase;
  // Tutte le fasi già pronte (una passata sola sui dati in cache): il cambio non filtra niente.
  const byPhase = useMemo(() => {
    const out = new Map<StudentsPhaseFilter, StudentEntry[]>();
    for (const o of PHASE_OPTIONS) out.set(o.value, allStudents.filter((st) => inPhase(st.phase, o.value)));
    return out;
  }, [allStudents]);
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
  // Primo disegno leggero (skeleton), righe al fotogramma dopo: solo all'apertura (i filtri non svuotano la lista).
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

  // Proposta 2 (Tiziano 18/12/2026): istruttore-titolare = pill «I miei» «Tutti» e accanto la tendina della fase
  // (menu Reglo); titolare puro = solo la tendina della fase. Istruttore: pill «I miei · Tutti» in modalità
  // autonoma, come prima.
  const ownerToggle = owner && !!instructorId;
  const useClusters = ownerToggle || (!owner && autonomousMode && !!instructorId);
  const students = owner ? byPhase.get(shownPhase) ?? EMPTY : searchPool;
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
  /*
   * Fase (Tiziano 18/12/2026): UNA lista per «I miei» e una per «Tutti», niente liste per fase né montaggi in
   * sottofondo. Al TOCCO sulla voce del menu (`onPickNow`) le righe sfumano via sul thread della UI (150 ms, quanto
   * la chiusura del menu; titolo e pill fermi). Lo store arriva a menu chiuso, a righe già trasparenti: UN solo
   * ridisegno (etichetta della pill + lista visibile, misurati 6-25 ms) e le righe nuove rientrano (140 ms)
   * dall'effetto di layout di quel disegno.
   */
  const phaseFade = useSharedValue(1);
  /*
   * Stato vuoto (Tiziano 18/12/2026): SEMPRE montato, uno strato per fase e per lista, sopra le righe alla sua quota
   * (niente salti di altezza). Al tocco sulla voce si sa già se la fase scelta è vuota: lo strato giusto entra in
   * dissolvenza MENTRE le righe escono (incrocio sul thread della UI), senza montaggi né decodifiche.
   */
  const emptyO = useMemo(
    () => ({ mine: PHASE_KEYS.map(() => makeMutable(0)), all: PHASE_KEYS.map(() => makeMutable(0)) }),
    [],
  );
  const emptyFlags = useMemo(() => {
    const flags = (seg: Segment) =>
      PHASE_KEYS.map((k) => {
        const pool = owner ? byPhase.get(k) ?? EMPTY : searchPool;
        return seg === 'mine' ? !pool.some((st) => st.assignedInstructorId === instructorId) : pool.length === 0;
      });
    return { mine: flags('mine'), all: flags('all') };
  }, [owner, byPhase, searchPool, instructorId]);
  /*
   * UN solo passaggio al thread della UI per tutti gli strati (e, al tocco, per l'uscita delle righe): dieci
   * scritture separate dal thread JS erano dieci passaggi. `fadeTo` = fase da passare allo store a righe trasparenti.
   */
  const aimEmpty = useCallback(
    (k: number, animate: boolean, fadeTo?: StudentsPhaseFilter) => {
      const om = emptyO.mine;
      const oa = emptyO.all;
      const fm = emptyFlags.mine;
      const fa = emptyFlags.all;
      const commit = studentsFilterStore.setPhase;
      runOnUI(() => {
        'worklet';
        // Config scritte qui dentro: le costanti di modulo lette da una worklet possono arrivare undefined.
        const cfg = { duration: 160, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never };
        for (let i = 0; i < om.length; i++) {
          const tm = i === k && fm[i] ? 1 : 0;
          const ta = i === k && fa[i] ? 1 : 0;
          om[i].value = animate ? withTiming(tm, cfg) : tm;
          oa[i].value = animate ? withTiming(ta, cfg) : ta;
        }
        if (fadeTo !== undefined) {
          phaseFade.value = withTiming(
            0,
            { duration: 110, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never },
            (done) => {
              if (done) runOnJS(commit)(fadeTo);
            },
          );
        }
      })();
    },
    [emptyO, emptyFlags, phaseFade],
  );
  const shownIdx = owner ? Math.max(0, PHASE_KEYS.indexOf(shownPhase)) : 0;
  const emptyAimed = useRef(false);
  React.useLayoutEffect(() => {
    aimEmpty(shownIdx, emptyAimed.current);
    emptyAimed.current = true;
  }, [aimEmpty, shownIdx]);
  /*
   * Al tocco: le righe escono (110 ms) e, appena trasparenti, la fase passa allo store: le righe sono riusate per
   * posizione (`keyOf`), quindi il ridisegno cambia solo testi e cade mentre il menu finisce di sfumare (misurati
   * ~45 ms fra uscita e rientro, prima ~115). Se la fase nuova mostra le STESSE righe (es. «Tutte le fasi» e «In
   * guida» coi soli allievi in guida) niente uscita e rientro: cambia solo la pill.
   */
  const segmentRef = useRef(segment);
  segmentRef.current = segment;
  const onPhasePickNow = useCallback(
    (v: StudentsPhaseFilter) => {
      const visible = (p: StudentsPhaseFilter) => {
        const list = byPhase.get(p) ?? EMPTY;
        return useClusters && segmentRef.current === 'mine'
          ? list.filter((st) => st.assignedInstructorId === instructorId)
          : list;
      };
      const a = visible(studentsFilterStore.getPhase());
      const b = visible(v);
      const same = a.length === b.length && a.every((st, i) => st.id === b[i].id);
      aimEmpty(Math.max(0, PHASE_KEYS.indexOf(v)), true, same ? undefined : v);
    },
    [aimEmpty, byPhase, useClusters, instructorId],
  );
  /*
   * La lista dell'altra pill (non si vede) segue la fase a dissolvenza FINITA: durante il cambio si ridisegna solo
   * la lista visibile. Stessi array di `byPhase`, quindi a pill cambiata i memo non ridisegnano niente.
   */
  const [idlePhase, setIdlePhase] = useState(phase);
  const syncIdle = useCallback((p: StudentsPhaseFilter) => startTransition(() => setIdlePhase(p)), []);
  const firstShown = useRef(true);
  React.useLayoutEffect(() => {
    if (firstShown.current) {
      firstShown.current = false;
      return;
    }
    phaseFade.value = withTiming(1, PHASE_IN, (done) => {
      if (done) runOnJS(syncIdle)(shownPhase);
    });
  }, [shownPhase, phaseFade, syncIdle]);
  const idleStudents = owner ? byPhase.get(idlePhase) ?? EMPTY : searchPool;
  const phaseFadeStyle = useAnimatedStyle(() => ({ opacity: phaseFade.value }));
  // «I miei / Tutti»: «Tutti» è già montata (a interazioni finite dopo l'apertura); se il tocco arriva prima, si
  // monta dopo il primo fotogramma, non urgente.
  const mountAll = useCallback(() => afterFirstFrame(() => setAllMounted(true)), []);
  const pillsRest = useSharedValue(0);
  // Ricerca (piano 021 fase 4): 0 chiusa → 1 aperta, animato dalla barra sul thread UI. Titolo grande e posto
  // delle pill si chiudono su questo valore (la lista sale con loro) e lo strato delle pill sfuma: niente aspetta
  // un disegno di React, che arriva (`searching`) a movimento finito. Prima le pill sparivano di colpo.
  const searchP = useSharedValue(0);
  const showPills = useClusters || owner;
  // Aprendo escono nel primo terzo; chiudendo rientrano solo alla fine, quando la lista è scesa.
  const pillsFadeStyle = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, searchP.value / 0.3) }));
  const pillsSlot = useMemo(
    () =>
      showPills ? (
        <View
          style={owner ? s.ownerPillsSlot : s.pillsSlot}
          onLayout={(e) => {
            pillsRest.value = e.nativeEvent.layout.y;
          }}
        />
      ) : null,
    [showPills, pillsRest, owner],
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
    rowFade: phaseFadeStyle,
    instructorId,
    owner,
    loading: rowsPending,
    searching,
    searchP,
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
          lensLabel: 'Cerca un allievo',
          lensTestID: 'students-search-open',
          progress: searchP,
        }}
        actions={
          <>
            {autonomousMode ? (
              <IconButton
                icon="options-outline"
                onPress={() => router.push('/(tabs)/notes/cluster-settings' as never)}
                label="Il mio gruppo"
                testID="students-settings"
              />
            ) : null}
            {/* Piano titolare/001 fase 3: il titolare aggiunge gli allievi anche dall'app. */}
            {/* Titolare: le cose degli allievi che sul web stanno fuori dalle Impostazioni (cancellazioni tardive,
                comunicato) in un menu nativo; il numero delle tardive da decidere sta nella voce. */}
            {owner ? <IconButton icon="ellipsis-horizontal" onPress={openOwnerMenu} label="Altre azioni" testID="students-more" /> : null}
            {owner ? (
              <IconButton icon="add" onPress={() => router.push('/(tabs)/notes/student-add' as never)} label="Nuovo allievo" testID="students-add" />
            ) : null}
          </>
        }
      />
      <View style={s.stage} collapsable={false}>
        {/* Le liste nella loro cascata: skeleton ed entrata SOLO alla prima apertura senza dati. I filtri non la
            rifanno (dati già in memoria): dissolvenza e basta. Titolo, pill e tondi restano fermi. */}
        <Cascade fast={!loading} pending={rowsPending}>
        {useClusters ? (
          (allMounted || segment === 'all' ? (['mine', 'all'] as const) : (['mine'] as const)).map((seg) => (
            <StudentsList
              key={seg}
              {...common}
              {...(seg === segment ? null : { students: idleStudents, phase: owner ? idlePhase : null })}
              seg={seg}
              emptyO={emptyO[seg]}
              index={seg === 'all' ? 1 : 0}
              active={seg === segment}
              motion={motion}
              y={ys[seg === 'all' ? 1 : 0]}
              pills={pillsSlot}
            />
          ))
        ) : (
          <StudentsList {...common} seg={null} emptyO={emptyO.all} index={0} active motion={motion} y={ys[0]} pills={pillsSlot} />
        )}
        </Cascade>
        {showPills && owner ? (
          // Una riga sola, come Messaggi di Airbnb («Host · Non letti · Fase del viaggio ⌄»).
          <Animated.View style={[s.pillsLayer, pillsStyle, pillsFadeStyle]} pointerEvents={searching ? 'none' : 'box-none'}>
            <View style={s.ownerRow}>
              {ownerToggle ? (
                // Proposta 2 (Tiziano 18/12/2026): «I miei» «Tutti» affiancate come le pill di Airbnb Messaggi,
                // con misure, colori e transizione misurati sul video di Tiziano (`FilterPills`).
                <FilterPills<Segment>
                  options={OWNER_SCOPE_OPTIONS}
                  value={segment}
                  onChange={setSegment}
                  onPick={mountAll}
                  onPickUI={onPickUI}
                  motion={motion}
                  commit="end"
                  align="inline"
                  testID="students-scope"
                />
              ) : null}
              <FilterMenuPill<StudentsPhaseFilter>
                options={PHASE_OPTIONS}
                value={phase}
                onChange={studentsFilterStore.setPhase}
                onPickNow={onPhasePickNow}
                pickerTitle="Fase"
                pickerPath="/(tabs)/notes/select-options"
                menu="reglo"
                testID="students-phase"
              />
            </View>
          </Animated.View>
        ) : showPills ? (
          <Animated.View style={[s.pillsLayer, pillsStyle, pillsFadeStyle]} pointerEvents={searching ? 'none' : 'box-none'}>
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
/** Istr.-titolare: le due pill della proposta 2 (senza conteggio, come Airbnb Messaggi). */
const OWNER_SCOPE_OPTIONS: Array<{ value: Segment; label: string }> = [
  { value: 'mine', label: 'I miei' },
  { value: 'all', label: 'Tutti' },
];


/** Le voci del menu della fase (anteprima A): «Tutte le fasi», linea, poi le fasi; sulla pill la parola corta. */
const PHASE_OPTIONS: Array<FilterMenuOption<StudentsPhaseFilter>> = [
  { value: 'ALL', label: 'Tutte le fasi', separatedAfter: true },
  { value: 'PRATICA', label: 'In guida' },
  { value: 'TEORIA', label: 'In teoria' },
  { value: 'PATENTATO', label: 'Patentati' },
  { value: 'AWAITING', label: 'In attesa' },
];
/** Stato vuoto di una fase senza nessuno («Nessun allievo in guida»). */
const PHASE_EMPTY: Record<StudentsPhaseFilter, string> = {
  ALL: '',
  PRATICA: 'in guida',
  TEORIA: 'in teoria',
  PATENTATO: 'patentato',
  AWAITING: 'in attesa',
};
const PHASE_KEYS = PHASE_OPTIONS.map((o) => o.value);
/** `paddingTop` delle liste: serve anche a mettere le pill alla quota del loro posto. */
const LIST_TOP = 4;

type Item = { key: string; st: StudentEntry };
const fullName = (st: StudentEntry) => `${st.firstName} ${st.lastName}`;
const byName = (a: StudentEntry, b: StudentEntry) => fullName(a).localeCompare(fullName(b), 'it');

/**
 * Una delle due liste («I miei» o «Tutti»; `seg` null = senza modalità autonoma). Sempre montata: calcola da sé
 * le sezioni e l'esame in evidenza. La sua opacità la governa il cambio di pill (`motion`, `filterLayer`).
 */
const StudentsListBody = React.memo(function StudentsListBody({
  seg,
  emptyO,
  index,
  motion,
  y,
  scrollY,
  rowFade,
  pills,
  students,
  searchPool,
  phase,
  instructorId,
  owner,
  loading,
  searching,
  searchP,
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
  /** Opacità degli strati dello stato vuoto, uno per fase (`PHASE_KEYS`; senza fasi solo il primo). */
  emptyO: SharedValue<number>[];
  index: number;
  motion: FilterMotion;
  y: SharedValue<number>;
  scrollY: SharedValue<number>;
  /** Opacità delle righe al cambio di fase (thread della UI); titolo e pill restano fermi. */
  rowFade: React.ComponentProps<typeof Animated.View>['style'];
  pills: React.ReactNode;
  /** Gli allievi della fase scelta (titolare) o della fase guide (istruttore). */
  students: StudentEntry[];
  /** Dove cerca la ricerca: per il titolare tutti, a prescindere dalla fase. */
  searchPool: StudentEntry[];
  /** Fase scelta nei «Filtri» (titolare e istr.-titolare); `null` = niente filtro (istruttore). */
  phase: StudentsPhaseFilter | null;
  instructorId: string | null | undefined;
  owner: boolean;
  loading: boolean;
  searching: boolean;
  /** Ricerca 0 → 1 (thread UI): chiude titolo grande e posto delle pill. */
  searchP: SharedValue<number>;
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
  const headH = useSharedValue(0);
  const headStyle = useAnimatedStyle(() => {
    // Sempre un'altezza numerica una volta misurata: un `undefined` in uno stile animato non toglie il valore già
    // applicato (l'altezza restava 0 dopo la chiusura).
    const p = searchP.value;
    if (!headH.value) return {};
    return { height: headH.value * (1 - p), opacity: 1 - Math.min(1, p / 0.6) };
  });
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
        icon={VITA_ART.esameGuida}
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
          <Animated.View style={rowFade}>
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
    [info, steps, exams, withOf, instructorId, onOpen, rowFade],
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
  // I testi di ogni strato (uno per fase): si scrivono una volta, non al tocco.
  const emptyTexts = useMemo(
    () =>
      (phase ? PHASE_KEYS : [null]).map((p) => {
        if (p && p !== 'ALL' && scopeHasAnyone) {
          return { title: `Nessun allievo ${PHASE_EMPTY[p]}`, line: 'Prova un’altra fase.' };
        }
        if (seg === 'mine' && owner) {
          return { title: 'Nessun allievo tuo', line: 'Tocca «Tutti» per vedere tutti gli allievi della tua autoscuola.' };
        }
        if (owner) return { title: 'Ancora nessun allievo', line: 'Quando iscrivi un allievo alla tua autoscuola, lo trovi qui.' };
        return { title: 'Ancora nessun allievo', line: 'Quando l’autoscuola ti assegna un allievo, lo trovi qui.' };
      }),
    // `phase` conta solo come «c'è il filtro di fase o no».
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [!!phase, scopeHasAnyone, seg, owner],
  );

  const header = (
    <View>
      {/* In ricerca titolo grande e posto delle pill si chiudono insieme sul valore della barra (thread UI), la
          lista sale con loro. Contenitore senza ombra: se ne anima solo l'altezza. */}
      <Animated.View style={[s.headClip, headStyle]}>
        <View
          onLayout={(e) => {
            if (e.nativeEvent.layout.height > 0) headH.value = e.nativeEvent.layout.height;
          }}
        >
          <View style={s.large}>
            <Text style={s.largeTitle} accessibilityRole="header">
              Allievi
            </Text>
          </View>
          {pills}
        </View>
      </Animated.View>

      <CascadeItem index={1}>
        <GrowIn show={examShown}>{examCard}</GrowIn>
      </CascadeItem>

      {/* Stato vuoto: strati sempre montati a altezza zero (sopra le righe, alla quota di sempre), opacità sul
          thread della UI (`emptyO`). Spenti in ricerca e sotto lo skeleton. */}
      <View style={[s.emptyAnchor, loading || query ? s.hidden : null]} pointerEvents="none">
        {emptyTexts.map((t, k) => (
          <EmptyLayer key={k} o={emptyO[k]} title={t.title} line={t.line} />
        ))}
      </View>
      {!loading && studentCount === 0 && query ? (
        // Nessun risultato: solo testo, come la ricerca di Airbnb (un'icona 3D lì non dice niente).
        <View style={s.noResults}>
          <Text style={s.noResultsTitle}>Nessun risultato</Text>
          <Text style={s.noResultsLine}>{`Nessun allievo si chiama «${rawQuery.trim()}».`}</Text>
        </View>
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
  const { from, to, t } = motion;  // I valori condivisi letti QUI nel corpo (non solo dentro `filterLayer`): così lo stile li segue fotogramma per
  // fotogramma sul thread della UI e la lista entra in dissolvenza insieme alla pill, dal tocco.
  const layerStyle = useAnimatedStyle(() => ({ opacity: layerOpacity(from.value, to.value, t.value, index) }));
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

/** Uno strato dello stato vuoto: sempre montato, opacità dal valore condiviso. */
const EmptyLayer = React.memo(function EmptyLayer({ o, title, line }: { o: SharedValue<number>; title: string; line: string }) {
  const fade = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View style={[s.emptyLayer, fade]}>
      <EmptyMoment art={PERSONE} artW={EMPTY_ART} artH={EMPTY_ART} title={title} line={line} style={s.empty} />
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
/*
 * Chiave per POSIZIONE (Tiziano 18/12/2026, fluidità del cambio fase): cambiando fase le righe già montate si
 * riusano e cambiano solo i testi, invece di smontare e montare le viste native (era il costo del cambio).
 */
const keyOf = (_it: Item, i: number) => `r${i}`;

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
  headClip: { overflow: 'hidden' },
  largeTitle: { ...V2_TYPE.largeTitle },
  stage: { flex: 1 },
  // Fondo pieno: la lista sopra, piena, copre quella sotto.
  layer: { backgroundColor: V2.bg },
  pillsSlot: { marginTop: 16, height: 40 },
  pillsLayer: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 5 },
  // Titolare e istr.-titolare: «I miei» e la pill della fase sulla stessa riga, al margine del titolo.
  ownerRow: { flexDirection: 'row', alignItems: 'center', gap: FILTER_PILL.gap, paddingHorizontal: V2_GUTTER },
  // Anteprima A: 20 di aria fra le pill e la prima riga (misurato sul confronto anteprima | app, 18/12/2026).
  ownerPillsSlot: { marginTop: 16, height: 40, marginBottom: 20 },
  examCard: { marginTop: 20 },
  // Il titolo di sezione sta 28 sotto il testo della riga prima (14 li mette già la riga).
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 76, paddingVertical: 14 },
  rowPressed: { opacity: 0.55 },
  rowTexts: { flex: 1, minWidth: 0 },
  rowName: { ...V2_TYPE.body },
  rowSub: { ...V2_TYPE.meta, marginTop: 2 },
  rowDue: { color: V2.ink },
  empty: { marginTop: 72 },
  emptyAnchor: { height: 0, overflow: 'visible' },
  emptyLayer: { position: 'absolute', top: 0, left: 0, right: 0 },
  hidden: { opacity: 0 },
  noResults: { alignItems: 'center', marginTop: 96, paddingHorizontal: 24 },
  noResultsTitle: { fontFamily: V2_FONT.semibold, fontSize: 18, lineHeight: 23, letterSpacing: -0.2, color: V2.ink, textAlign: 'center' },
  noResultsLine: { ...V2_TYPE.meta, lineHeight: 20, textAlign: 'center', marginTop: 8 },
});
