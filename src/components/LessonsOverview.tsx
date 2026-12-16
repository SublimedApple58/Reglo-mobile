import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { selectionAsync } from '../utils/haptics';
import { Cascade, CascadeItem, EmptyState, FormSheet, ListRow, ListSection, Segmented, SkListSection, SwapText } from './v2';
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
import { V2, V2_TYPE, ab } from '../theme/v2';
import type { AutoscuolaAppointmentWithRelations } from '../types/regloApi';
import { pathNoun } from '../utils/license';
import { isAwaitingOutcome, isPastLesson } from '../utils/studentLessons';

/**
 * Vista "Le tue guide" dell'allievo: quattro filtri — Tutte, Future,
 * Svolte, Annullate.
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
 * filtri nel `Segmented` trascinabile, mesi come titoli di sezione e guide come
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

type Tab = 'all' | 'upcoming' | 'done' | 'cancelled';

const TABS: Array<{ key: Tab; label: string }> = [
  { key: 'all', label: 'Tutte' },
  { key: 'upcoming', label: 'Future' },
  { key: 'done', label: 'Svolte' },
  { key: 'cancelled', label: 'Annullate' },
];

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

/** Testi che cambiano restando al loro posto, e la lista al cambio filtro: dissolvenza corta. */
const PATH_DISSOLVE = FadeIn.duration(160).reduceMotion(ReduceMotion.Never);
const LIST_IN = FadeIn.duration(220).reduceMotion(ReduceMotion.Never);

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

  const doneSections = useMemo(
    () => groupByMonth(
      all.filter(isDone).sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime()),
    ),
    [all],
  );

  const cancelledSections = useMemo(
    () => groupByMonth(
      all.filter(isCancelledByStudent).sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime()),
    ),
    [all],
  );

  // "Tutte" = tutto ciò che l'allievo può vedere, dalla più recente.
  const allSections = useMemo(
    () => groupByMonth(
      all
        .filter((l) => isUpcoming(l, now) || isDone(l) || isNoShow(l) || isCancelledByStudent(l))
        .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime()),
    ),
    [all, now],
  );

  const counts = {
    all: allSections.reduce((acc, s2) => acc + s2.items.length, 0),
    upcoming: upcoming.length,
    done: doneSections.reduce((acc, s2) => acc + s2.items.length, 0),
    cancelled: cancelledSections.reduce((acc, s2) => acc + s2.items.length, 0),
  };


  const sections =
    tab === 'upcoming'
      ? groupByMonth(upcoming)
      : tab === 'all'
        ? allSections
        : tab === 'done'
          ? doneSections
          : cancelledSections;

  const subtitle = (() => {
    if (tab === 'upcoming') return `${counts.upcoming} ${counts.upcoming === 1 ? 'guida' : 'guide'} in programma`;
    if (tab === 'done') return `${counts.done} ${counts.done === 1 ? 'guida svolta' : 'guide svolte'}`;
    if (tab === 'cancelled') return 'Le guide che hai annullato';
    return `${counts.all} ${counts.all === 1 ? 'guida' : 'guide'} in totale`;
  })();

  const loading = historyQuery.isLoading && !historyQuery.data;
  // Il primo disegno entra con la `Cascade` (subito, anche nel foglio che sale); la dissolvenza `entering`
  // resta solo per i cambi di filtro o percorso: nel foglio partiva a fine salita (650 ms, misurato 16/12).
  const listKey = `${tab}:${activePathId ?? 'all'}`;
  const [firstKey] = useState(listKey);

  return (
    <FormSheet title="Le tue guide" testID="lessons-overview">
      {/* Al cambio di pill la riga cambia sul posto: il vecchio sale e svanisce, il nuovo arriva da sotto (220 ms). */}
      <SwapText style={s.subtitle} containerStyle={s.subtitleBox}>
        {subtitle}
      </SwapText>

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

      <View style={s.filters}>
        <Segmented<Tab> options={TABS.map((x) => ({ value: x.key, label: x.label, testID: `lessons-tab-${x.key}` }))} value={tab} onChange={setTab} />
      </View>

      {/* Skeleton (piano 013): il mese e le righe con la loro forma finché lo storico non c'è (stesso sistema
          di tutte le schermate: `Cascade` regista, ossi nel flusso al posto delle righe). */}
      <Cascade fast={!loading} pending={loading}>
        <CascadeItem index={0} bones={<SkListSection rows={[2, 2, 2, 2]} icon={false} flush top={ab(28)} />}>
          {loading ? null : sections.length === 0 ? (
            <Animated.View key={`empty-${tab}`} entering={listKey === firstKey ? undefined : LIST_IN}>
              <LessonsEmpty tab={tab} hiddenByPath={hiddenByPath} />
            </Animated.View>
          ) : (
            // La chiave è il filtro (e il percorso): cambiandolo la lista entra in dissolvenza.
            <Animated.View key={listKey} entering={listKey === firstKey ? undefined : LIST_IN}>
              {sections.map((section) => (
                <ListSection key={section.month} flush title={section.month} style={s.month}>
                  {section.items.map((lesson) => (
                    <LessonRow key={lesson.id} lesson={lesson} showState={tab === 'all'} onOpenDetail={onOpenDetail} />
                  ))}
                </ListSection>
              ))}
            </Animated.View>
          )}
        </CascadeItem>
      </Cascade>
    </FormSheet>
  );
}

/* ─────────────────────────────────── riga ───────────────────────────────── */

/** Lo stato della guida in una parola. */
function lessonState(lesson: AutoscuolaAppointmentWithRelations): string {
  if (lesson.type === 'esame') return 'Esame';
  if (isNoShow(lesson)) return 'Non presentato';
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
    if (lesson.type === 'esame') return lesson.location?.name ?? null;
    // REG-705e: il luogo prima di chi guida, quando la guida ne ha uno.
    return lesson.location?.name ? `${lesson.location.name} · ${who}` : who;
  })();
  const state = lessonState(lesson);
  // In «Tutte» lo stato apre la riga grigia; negli altri filtri lo dice il filtro (l'esame resta detto).
  const subtitle = [showState || lesson.type === 'esame' ? state : null, detail]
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
  cancelled: { title: 'Nessuna guida annullata', text: 'Le guide che annulli compariranno qui.' },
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
  filters: { marginTop: ab(20) },
  month: { marginTop: ab(28) },
  empty: { paddingTop: ab(48) },
});
