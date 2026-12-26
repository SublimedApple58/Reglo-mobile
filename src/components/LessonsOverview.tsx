import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { InteractionManager, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion, useAnimatedStyle } from 'react-native-reanimated';
import { selectionAsync } from '../utils/haptics';
import { Cascade, CascadeItem, EmptyState, FilterPills, FormSheet, ListRow, ListSection, SkListSection } from './v2';
import { afterFirstFrame, layerOpacity, useFilterMotion, type FilterMotion } from './v2/Capsules';
import { useAppointments } from '../hooks/queries/useAppointments';
import { useStudentPhase } from '../hooks/useStudentPhase';
import {
  ALL_LESSON_PATHS,
  currentPath,
  lessonsPathFilterId,
  pathForDate,
  pathLabel,
} from '../utils/licensePaths';
import { formatDay, formatLessonDuration, formatTime } from '../utils/date';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../theme/v2';
import type { AutoscuolaAppointmentWithRelations } from '../types/regloApi';
import { pathNoun } from '../utils/license';
import { isAwaitingOutcome, isPastLesson } from '../utils/studentLessons';
import { examLabelForType, isAnyExam } from '../utils/examKind';

/**
 * Vista "Le tue guide" dell'allievo: quattro filtri — Tutte, Future,
 * Svolte, Non svolte.
 *
 * **Non svolte a parte** (24/12/2026, stesso criterio del web): «Tutte» e il
 * totale contano SOLO le guide svolte e quelle in programma; le annullate
 * dall'allievo e le assenze stanno insieme in «Non svolte» (filtro e
 * conteggio unici, decisione di Tiziano), mai sommate alle altre.
 *
 * Riusata da due punti d'accesso:
 *  - home sheet `all-lessons` → riceve `seededUpcoming` + `onOpenDetail` (card tappabili).
 *  - Profilo route `more/le-tue-guide` → autonoma (card non tappabili).
 *
 * **Perché una query sola e non una per filtro (REG-510).** Prima le guide
 * passate non si vedevano da nessuna parte: "Programmate" partiva da adesso e
 * "Annullate" filtrava per stato, così chi importava lo storico dal vecchio
 * gestionale non lo ritrovava in app. Servendo tutto con una richiesta sola
 * (poche decine di righe per un allievo) il cambio filtro diventa **istantaneo**
 * — ed è la condizione per poterlo animare davvero: con le query pigre di prima
 * ogni transizione sarebbe stata interrotta dalla comparsa di uno spinner.
 *
 * v2 (piano 004 fase 2): `FormSheet` v2 (X nel tondo grigio, titolo centrato),
 * filtri come pill di filtro (`FilterPills`, in una riga che scorre se non ci
 * sta, es. iPhone SE), le quattro liste SEMPRE montate una sopra l'altra e al
 * tocco la dissolvenza incrociata guidata sul thread della UI (`FilterMotion`,
 * ~200 ms; niente liste rimontate con key), mesi come titoli di sezione e guide come
 * righe col filo (`ListRow`): niente glifi colorati né etichette di stato a
 * destra; lo stato sta nella riga grigia, solo in «Tutte» (negli altri filtri
 * lo dice già il filtro). Caricamento = ossa della forma delle righe.
 */
type Props = {
  studentId: string | null;
  /** Programmate seedate dalla home: dipinte subito, mentre arriva lo storico. */
  seededUpcoming?: AutoscuolaAppointmentWithRelations[];
  /** Se presente, le card programmate sono tappabili e aprono il dettaglio. */
  onOpenDetail?: (lesson: AutoscuolaAppointmentWithRelations) => void;
};

type Tab = 'all' | 'upcoming' | 'done' | 'missed';

const TABS: Array<{ value: Tab; label: string }> = [
  { value: 'all', label: 'Tutte' },
  { value: 'upcoming', label: 'Future' },
  { value: 'done', label: 'Svolte' },
  // Annullate dall'allievo + assenze: «Annullate» non va, un'assenza non è un annullamento.
  { value: 'missed', label: 'Non svolte' },
];
const TAB_KEYS = TABS.map((t) => t.value);

const UPCOMING_STATUSES = ['scheduled', 'confirmed', 'checked_in', 'pending_review'];

/** Quanto indietro si guarda: un percorso patente non supera i 3 anni. */
const HISTORY_MONTHS_BACK = 36;
/** Tetto di sicurezza. Un allievo non arriva a 400 guide nemmeno lontanamente. */
const HISTORY_LIMIT = 400;

/** Riferimento stabile: `?? []` inline creerebbe un array nuovo a ogni render. */
const EMPTY: AutoscuolaAppointmentWithRelations[] = [];


const monthLabel = (iso: string) => {
  const s = new Date(iso).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

// In programma finché non è finita (una guida in corso non sparisce).
const isUpcoming = (l: AutoscuolaAppointmentWithRelations, now: number) =>
  UPCOMING_STATUSES.includes((l.status ?? '').toLowerCase()) &&
  (l.endsAt ? new Date(l.endsAt).getTime() : new Date(l.startsAt).getTime() + 3_600_000) > now;

// Svolta: completata, oppure finita e in attesa dell'esito dell'istruttore
// (prima spariva da tutte le liste finché l'esito non arrivava).
const isDone = (l: AutoscuolaAppointmentWithRelations) => {
  const s = (l.status ?? '').toLowerCase();
  if (s === 'completed') return true;
  return isAwaitingOutcome(l) || (s === 'checked_in' && isPastLesson(l));
};

const isNoShow = (l: AutoscuolaAppointmentWithRelations) =>
  (l.status ?? '').toLowerCase() === 'no_show';

/**
 * Solo gli annullamenti decisi dall'allievo. Restano fuori le rimozioni
 * amministrative (`record_cleanup`) e gli annullamenti organizzativi della
 * scuola: era già così prima di REG-510 e non è una decisione da cambiare qui.
 */
const isCancelledByStudent = (l: AutoscuolaAppointmentWithRelations) =>
  l.cancellationKind === 'manual_cancel';

/** Raggruppa per mese mantenendo l'ordine della lista in ingresso. */
function groupByMonth(list: AutoscuolaAppointmentWithRelations[]) {
  const out: { month: string; items: AutoscuolaAppointmentWithRelations[] }[] = [];
  for (const l of list) {
    const m = monthLabel(l.startsAt);
    let sec = out[out.length - 1];
    if (!sec || sec.month !== m) {
      sec = { month: m, items: [] };
      out.push(sec);
    }
    sec.items.push(l);
  }
  return out;
}

/** Testi del percorso che cambiano restando al loro posto: dissolvenza corta. */
const PATH_DISSOLVE = FadeIn.duration(160).reduceMotion(ReduceMotion.Never);

const byRecent = (a: AutoscuolaAppointmentWithRelations, b: AutoscuolaAppointmentWithRelations) =>
  new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime();

export function LessonsOverview({ studentId, seededUpcoming, onOpenDetail }: Props) {
  const [tab, setTab] = useState<Tab>('upcoming');
  /**
   * REG-458 — quale percorso sta guardando. `null` = non ha scelto, vale il
   * default (il percorso in corso); `ALL_LESSON_PATHS` = ha chiesto di
   * vedere tutto. Con un percorso solo non se ne accorge nessuno.
   */
  const [pathChoice, setPathChoice] = useState<string | null>(null);
  const { licensePaths } = useStudentPhase();

  // ── Storico completo, una richiesta sola ──
  const historyParams = useMemo(() => {
    if (!studentId) return null;
    const from = new Date();
    from.setMonth(from.getMonth() - HISTORY_MONTHS_BACK);
    from.setHours(0, 0, 0, 0);
    const to = new Date();
    to.setDate(to.getDate() + 84);
    to.setHours(23, 59, 59, 999);
    return {
      studentId,
      from: from.toISOString(),
      to: to.toISOString(),
      limit: HISTORY_LIMIT,
      light: true,
    };
  }, [studentId]);
  const historyQuery = useAppointments(historyParams);

  // Stabili di proposito: ricalcolarli a ogni render invaliderebbe tutti i
  // useMemo qui sotto, e la lista si rigenererebbe a ogni tocco.
  const everything = historyQuery.data ?? EMPTY;
  const now = useMemo(() => Date.now(), [historyQuery.data]);

  // ── Percorso patente ──
  // Le guide del percorso precedente non spariscono, ma di default non si
  // mescolano a quelle nuove: chi ha preso la A2 e ha appena iniziato la B
  // non deve ritrovarsi l'esame della A2 in cima a "Le tue guide".
  const activePathId = lessonsPathFilterId(licensePaths, pathChoice);
  const shownPath = useMemo(
    () => licensePaths.find((path) => path.id === activePathId) ?? null,
    [licensePaths, activePathId],
  );
  const thisPath = useMemo(() => currentPath(licensePaths), [licensePaths]);
  // La riga del percorso esiste solo con più di un percorso.
  const showPathRow = licensePaths.length > 1;
  const all = useMemo(
    () =>
      activePathId
        ? everything.filter(
            (lesson) => pathForDate(licensePaths, lesson.startsAt)?.id === activePathId,
          )
        : everything,
    [everything, licensePaths, activePathId],
  );
  const hiddenByPath = everything.length - all.length;

  // Finché lo storico non è arrivato, le programmate seedate dalla home
  // evitano lo sfarfallio: la lista è già piena al primo frame.
  const upcoming = useMemo(() => {
    const seeded = activePathId
      ? (seededUpcoming ?? []).filter(
          (l) => pathForDate(licensePaths, l.startsAt)?.id === activePathId,
        )
      : (seededUpcoming ?? []);
    const source = historyQuery.data ? all.filter((l) => isUpcoming(l, now)) : seeded;
    return [...source].sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
  }, [historyQuery.data, all, seededUpcoming, now, activePathId, licensePaths]);

  const doneList = useMemo(() => all.filter(isDone).sort(byRecent), [all]);
  const missedList = useMemo(
    () => all.filter((l) => isCancelledByStudent(l) || isNoShow(l)).sort(byRecent),
    [all],
  );

  // "Tutte" = solo le guide svolte e quelle in programma, dalla più recente.
  // Annullate e assenze NON ci entrano: stanno in «Non svolte» (24/12/2026).
  const allList = useMemo(
    () => all.filter((l) => isUpcoming(l, now) || isDone(l)).sort(byRecent),
    [all, now],
  );

  const sectionsByTab = useMemo<Record<Tab, ReturnType<typeof groupByMonth>>>(
    () => ({
      all: groupByMonth(allList),
      upcoming: groupByMonth(upcoming),
      done: groupByMonth(doneList),
      missed: groupByMonth(missedList),
    }),
    [allList, upcoming, doneList, missedList],
  );

  const counts: Record<Tab, number> = {
    all: allList.length,
    upcoming: upcoming.length,
    done: doneList.length,
    missed: missedList.length,
  };

  const subtitles: Record<Tab, string> = {
    all: `${counts.all} ${counts.all === 1 ? 'guida' : 'guide'} in totale`,
    upcoming: `${counts.upcoming} ${counts.upcoming === 1 ? 'guida' : 'guide'} in programma`,
    done: `${counts.done} ${counts.done === 1 ? 'guida svolta' : 'guide svolte'}`,
    missed: `${counts.missed} ${counts.missed === 1 ? 'guida non svolta' : 'guide non svolte'}`,
  };

  const loading = historyQuery.isLoading && !historyQuery.data;

  // ── Cambio di filtro: le quattro liste restano montate, una sopra l'altra ──
  // Il tocco avvia sul thread della UI la dissolvenza (`motion`); React riceve la pill scelta solo a
  // dissolvenza finita (`commit="end"`), per i tocchi e l'altezza. Al primo disegno si monta solo la
  // lista scelta; le altre a interazioni finite (o dopo il primo fotogramma, se si tocca prima).
  const motion = useFilterMotion(TAB_KEYS.indexOf(tab));
  const [allMounted, setAllMounted] = useState(false);
  useEffect(() => {
    const h = InteractionManager.runAfterInteractions(() => setAllMounted(true));
    return () => h.cancel();
  }, []);
  const mountAll = useCallback(() => afterFirstFrame(() => setAllMounted(true)), []);

  return (
    <FormSheet title="Le tue guide" testID="lessons-overview">
      {/* Le quattro righe di conteggio una sopra l'altra: al tocco si incrociano in dissolvenza con le liste. */}
      <View style={[s.subtitleBox, { height: SUBTITLE_LINE }]}>
        {TABS.map((t2, i) => (
          <FadeLayer key={t2.value} motion={motion} index={i} active={t2.value === tab} style={StyleSheet.absoluteFill}>
            <Animated.Text style={s.subtitle} numberOfLines={1}>
              {subtitles[t2.value]}
            </Animated.Text>
          </FadeLayer>
        ))}
      </View>

      {showPathRow ? (
        <Pressable
          style={({ pressed }) => [s.pathRow, pressed && s.pressed]}
          onPress={() => {
            selectionAsync().catch(() => {});
            setPathChoice(shownPath ? ALL_LESSON_PATHS : (thisPath?.id ?? ALL_LESSON_PATHS));
          }}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Animated.Text key={shownPath ? 'one' : 'all'} entering={PATH_DISSOLVE} style={s.pathText} numberOfLines={1}>
            {shownPath
              ? `Guide della ${shownPath.licenseCategory ? pathNoun(shownPath.licenseCategory) : `patente ${pathLabel(shownPath)}`}`
              : 'Tutte le guide, anche dei percorsi precedenti'}
          </Animated.Text>
          <Animated.Text key={shownPath ? `see-${hiddenByPath}` : 'only'} entering={PATH_DISSOLVE} style={s.pathAction}>
            {shownPath ? (hiddenByPath > 0 ? `Vedi tutte (${hiddenByPath} prima)` : 'Vedi tutte') : `Solo la ${pathLabel(thisPath)}`}
          </Animated.Text>
        </Pressable>
      ) : null}

      {/* Pill di filtro (§2.5bis): se non stanno nella larghezza del foglio (schermi stretti), la riga scorre da bordo a bordo. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.filters}
        contentContainerStyle={s.filtersRow}
      >
        <FilterPills<Tab>
          options={TABS}
          value={tab}
          onChange={setTab}
          onPick={mountAll}
          motion={motion}
          commit="end"
          align="inline"
          testID="lessons-tab"
        />
      </ScrollView>

      {/* Skeleton (piano 013): il mese e le righe con la loro forma finché lo storico non c'è (stesso sistema
          di tutte le schermate: `Cascade` regista, ossi nel flusso al posto delle righe). */}
      <Cascade fast={!loading} pending={loading}>
        <CascadeItem index={0} bones={<SkListSection rows={[2, 2, 2, 2]} icon={false} flush top={ab(28)} />}>
          {loading ? null : (
            <LessonLayers
              tab={tab}
              motion={motion}
              allMounted={allMounted}
              sectionsByTab={sectionsByTab}
              hiddenByPath={hiddenByPath}
              onOpenDetail={onOpenDetail}
            />
          )}
        </CascadeItem>
      </Cascade>
    </FormSheet>
  );
}

const SUBTITLE_LINE = V2_TYPE.callout.lineHeight ?? 22;

/** Uno strato del cambio di filtro: opacità dal `motion` condiviso, tocchi solo su quello scelto. */
function FadeLayer({
  motion,
  index,
  active,
  style,
  onLayout,
  children,
}: {
  motion: FilterMotion;
  index: number;
  active: boolean;
  style?: React.ComponentProps<typeof Animated.View>['style'];
  onLayout?: React.ComponentProps<typeof Animated.View>['onLayout'];
  children: React.ReactNode;
}) {
  const fade = useAnimatedStyle(() => {
    // Letti qui nel corpo, così lo stile segue la dissolvenza (CLAUDE.md, 18/12/2026).
    const a = motion.from.value;
    const b = motion.to.value;
    const k = motion.t.value;
    return { opacity: layerOpacity(a, b, k, index) };
  });
  return (
    <Animated.View style={[style, fade]} pointerEvents={active ? 'auto' : 'none'} onLayout={onLayout}>
      {children}
    </Animated.View>
  );
}

/**
 * Le quattro liste, sempre montate, una sopra l'altra (assolute nello stesso riquadro). Il riquadro prende
 * l'altezza della lista scelta, aggiornata a dissolvenza finita: nessun salto mentre si vede il cambio.
 */
const LessonLayers = React.memo(function LessonLayers({
  tab,
  motion,
  allMounted,
  sectionsByTab,
  hiddenByPath,
  onOpenDetail,
}: {
  tab: Tab;
  motion: FilterMotion;
  allMounted: boolean;
  sectionsByTab: Record<Tab, ReturnType<typeof groupByMonth>>;
  hiddenByPath: number;
  onOpenDetail?: (lesson: AutoscuolaAppointmentWithRelations) => void;
}) {
  const [heights, setHeights] = useState<Partial<Record<Tab, number>>>({});
  const measure = useCallback(
    (key: Tab) => (e: { nativeEvent: { layout: { height: number } } }) => {
      const h = e.nativeEvent.layout.height;
      setHeights((prev) => (prev[key] === h ? prev : { ...prev, [key]: h }));
    },
    [],
  );
  return (
    <View style={{ height: heights[tab] }}>
      {TABS.map((t2, i) => {
        const key = t2.value;
        if (!allMounted && key !== tab) return null;
        const sections = sectionsByTab[key];
        return (
          <FadeLayer key={key} motion={motion} index={i} active={key === tab} style={s.layer} onLayout={measure(key)}>
            {sections.length === 0 ? (
              <LessonsEmpty tab={key} hiddenByPath={hiddenByPath} />
            ) : (
              sections.map((section) => (
                <ListSection key={section.month} flush title={section.month} style={s.month}>
                  {section.items.map((lesson) => (
                    <LessonRow key={lesson.id} lesson={lesson} showState={key === 'missed'} onOpenDetail={onOpenDetail} />
                  ))}
                </ListSection>
              ))
            )}
          </FadeLayer>
        );
      })}
    </View>
  );
});

/* ─────────────────────────────────── riga ───────────────────────────────── */

/** Lo stato della guida in una parola. */
function lessonState(lesson: AutoscuolaAppointmentWithRelations): string {
  const exam = examLabelForType(lesson.type);
  if (exam) return exam;
  if (isNoShow(lesson)) return 'Assente';
  if (isCancelledByStudent(lesson)) return 'Annullata';
  if (isDone(lesson)) return 'Svolta';
  return 'In programma';
}

/** "gio 24 set" → "Gio 24 set". */
const capitalize = (v: string) => v.charAt(0).toUpperCase() + v.slice(1);

function LessonRow({
  lesson,
  showState,
  onOpenDetail,
}: {
  lesson: AutoscuolaAppointmentWithRelations;
  showState: boolean;
  onOpenDetail?: (lesson: AutoscuolaAppointmentWithRelations) => void;
}) {
  const detail = (() => {
    const who = lesson.instructor?.name ?? 'Da assegnare';
    if (isCancelledByStudent(lesson)) {
      const cancelledAt = lesson.cancelledAt ? new Date(lesson.cancelledAt) : null;
      const cutoff = lesson.penaltyCutoffAt ? new Date(lesson.penaltyCutoffAt) : null;
      const late = !!cancelledAt && !!cutoff && cancelledAt.getTime() > cutoff.getTime();
      if (late && lesson.lateCancellationAction === 'charged') return 'Annullata tardi · Addebitata';
      if (late && lesson.lateCancellationAction === 'dismissed') return 'Annullata tardi · Non addebitata';
      if (late) return 'Annullata tardi';
      return who;
    }
    if (isAnyExam(lesson.type)) return lesson.location?.name ?? null;
    // REG-705e: il luogo prima di chi guida, quando la guida ne ha uno.
    return lesson.location?.name ? `${lesson.location.name} · ${who}` : who;
  })();
  const state = lessonState(lesson);
  // In «Non svolte» lo stato («Annullata» / «Assente») apre la riga grigia: lì ci sono due casi. Negli altri
  // filtri lo dice il filtro (l'esame resta detto). «Annullata tardi …» lo dice già da sé.
  const saysItself = !!detail && detail.startsWith('Annullata');
  const subtitle = [(showState && !saysItself) || isAnyExam(lesson.type) ? state : null, detail]
    .filter((x, i, arr) => x && arr.indexOf(x) === i)
    .join(' · ');
  const title = [capitalize(formatDay(lesson.startsAt)), formatTime(lesson.startsAt), formatLessonDuration(lesson.startsAt, lesson.endsAt)]
    .filter(Boolean)
    .join(' · ');
  return (
    <ListRow
      label={title}
      subtitle={subtitle}
      onPress={onOpenDetail ? () => onOpenDetail(lesson) : undefined}
      testID={`lessons-row-${lesson.id}`}
    />
  );
}

/* ────────────────────────────────── vuoti ───────────────────────────────── */

const EMPTY_COPY: Record<Tab, { title: string; text?: string }> = {
  all: { title: 'Nessuna guida', text: 'Le guide che prenoti compariranno qui.' },
  upcoming: { title: 'Nessuna guida in programma', text: 'Quando prenoti una guida la trovi qui.' },
  done: { title: 'Nessuna guida svolta', text: 'Qui trovi le guide che hai già fatto.' },
  missed: { title: 'Nessuna guida non svolta', text: 'Qui trovi le guide che annulli e quelle a cui non ti presenti.' },
};

function LessonsEmpty({ tab, hiddenByPath }: { tab: Tab; hiddenByPath: number }) {
  const copy = EMPTY_COPY[tab];
  // REG-458 — "Nessuna guida" a chi ne ha, solo su un percorso precedente,
  // sarebbe una bugia: qui gli diciamo dove sono finite.
  const text =
    hiddenByPath > 0
      ? `${hiddenByPath === 1 ? 'Ne hai 1' : `Ne hai ${hiddenByPath}`} nei percorsi precedenti: le trovi con «Vedi tutte».`
      : copy.text;
  return <EmptyState title={copy.title} text={text} style={s.empty} />;
}

const s = StyleSheet.create({
  subtitle: { ...V2_TYPE.callout, textAlign: 'center' },
  subtitleBox: { marginTop: -ab(4) },
  pathRow: { flexDirection: 'row', alignItems: 'center', gap: ab(12), marginTop: ab(20) },
  pressed: { opacity: 0.55 },
  pathText: { ...V2_TYPE.meta, flex: 1, color: V2.ink },
  pathAction: { ...V2_TYPE.buttonSmall, textDecorationLine: 'underline' },
  // Da bordo a bordo del foglio (gutter 24), col margine dentro la riga che scorre.
  filters: { marginTop: ab(20), marginHorizontal: -V2_GUTTER, flexGrow: 0 },
  filtersRow: { paddingHorizontal: V2_GUTTER },
  layer: { position: 'absolute', top: 0, left: 0, right: 0 },
  month: { marginTop: ab(28) },
  empty: { paddingTop: ab(48) },
});
