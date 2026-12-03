import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useDoneAccessory } from '../../../src/components/KeyboardDoneAccessory';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useSegments } from 'expo-router';

import { lessonDetailsStore, lessonPagellinoStore, type LessonDetailsStore } from '../../../src/stores/lessonDetailsStore';
import { studentSheetHref, studentSheetStack } from '../../../src/utils/studentSheetRoute';
import { Icon3D } from '../../../src/components/clay/Icon3D';
import { VITA_ART } from '../../../src/theme/vitaArt';
import { formatDay, formatTime } from '../../../src/utils/date';
import { StarRating } from '../../../src/components/StarRating';
import { LESSON_TYPE_OPTIONS, resolveInitialLessonTypes } from '../../../src/utils/lessonTypes';
import {
  EVALUATION_NOT_APPLICABLE_LABEL,
  starSizeForScale,
  evaluationLevelDate,
} from '../../../src/utils/evaluationSheet';
import { regloApi } from '../../../src/services/regloApi';
import { cachedRoadEvaluation } from '../../../src/road/offlineLesson';
import { roadQueue } from '../../../src/road/queue';
import type { EvaluationItem } from '../../../src/types/regloApi';
import { isMotoLicenseCategory } from '../../../src/utils/license';
import { FormSheet } from '../../../src/components/SheetScaffold';
import { GroupWhoRow } from '../../../src/components/road/GroupParts';
import { useEvaluationAutosave } from '../../../src/hooks/useEvaluationAutosave';
import { ClayButton, ClayField, ClayList, ClayListRow, ClaySection } from '../../../src/components/clay';
import { PresenceSwitch, type PresenceValue } from '../../../src/components/PresenceSwitch';
import { RouteThumb } from '../../../src/components/road/RoadTabParts';
import { formatKm } from '../../../src/road/format';
import {
  canToggleLessonPayment,
  isCompanyManualMode,
  isLessonUnpaid,
  isPenaltyPaid,
} from '../../../src/utils/lessonPayments';
import { PAYMENT_EVENT_LABEL, formatPaymentEventWhen, lastEventMatchesState } from '../../../src/utils/paymentHistory';
import type { PaymentHistoryEvent } from '../../../src/types/regloApi';
import { CLAY, CLAY_SHADOW } from '../../../src/theme/clay';
import { SOFT_LAYOUT } from '../../../src/utils/motion';
import { SHEET_NIGHT, SHEET_NIGHT_SHADOW, useSheetNight } from '../../../src/theme/night';

/**
 * Transizione di posizione condivisa da tutto il blocco pagellino: quando una
 * voce entra o esce, le altre card (e il bottone sotto) scivolano al loro posto
 * senza rimbalzo invece di saltarci.
 */
const LAYOUT = SOFT_LAYOUT;

/** Firma stabile di un pagellino, per confrontare "prima" e "dopo". */
const evalKeyOf = (
  rows: ReadonlyArray<{ itemId: string; score: number | null; notApplicable?: boolean }>,
): string =>
  rows
    .map((r) => `${r.itemId}:${r.notApplicable ? 'na' : r.score ?? ''}`)
    .sort()
    .join('|');

function outcomeFromStatus(status?: string | null): 'checked_in' | 'no_show' | null {
  const s = (status ?? '').toLowerCase();
  if (s === 'checked_in' || s === 'completed') return 'checked_in';
  if (s === 'no_show') return 'no_show';
  return null;
}

/** R2: il nome con cui chiamare l'allievo nel testo del pagellino. */
function firstNameOf(lesson: { student?: { firstName?: string | null; name?: string | null } | null } | null) {
  const st = lesson?.student;
  return st?.firstName?.trim() || st?.name?.trim().split(' ')[0] || "l'allievo";
}

/** R2: «Ultimo voto 4/5 · 3 nov», «Prima era 2/5 · 5 nov», «Mai valutata». */
function previousCaption(prev: { score: number; startsAt: string } | undefined, scaleMax: number, votedHere: boolean) {
  if (!prev) return votedHere ? 'Valutata in questa guida' : 'Mai valutata';
  const text = `${prev.score}/${scaleMax} · ${evaluationLevelDate(prev.startsAt)}`;
  return votedHere ? `Prima era ${text}` : `Ultimo voto ${text}`;
}

/**
 * REG-801: il contenuto si rimonta quando cambia la guida (pagellino per
 * allievo nei gruppi: un tocco su un altro volto ri-semina lo store). Così voti
 * e salvataggio automatico di un allievo non passano mai al successivo; quello
 * che si stava compilando parte da solo allo smontaggio (REG-727).
 */
export default function ManageLessonDetailsScreen() {
  return <LessonDetailsSheet store={lessonDetailsStore} />;
}

/**
 * REG-828: lo stesso foglio con lo store che gli si passa. `lesson-pagellino`
 * lo monta con `lessonPagellinoStore`, sopra il foglio «Guida» ancora aperto.
 */
export function LessonDetailsSheet({ store }: { store: LessonDetailsStore }) {
  const data = useSyncExternalStore(store.subscribe, store.get);
  // Clear on dismiss: il prossimo opener ri-seeda comunque prima del push.
  useEffect(() => {
    return () => {
      store.clear();
    };
  }, [store]);
  return <ManageLessonDetails key={data?.lesson?.id ?? 'none'} store={store} />;
}

function ManageLessonDetails({ store }: { store: LessonDetailsStore }) {
  const router = useRouter();
  const segments = useSegments();
  const data = useSyncExternalStore(store.subscribe, store.get);

  const lesson = data?.lesson ?? null;
  // Spinner/lock del salvataggio gestito in locale: questo foglio ha uno store
  // dedicato, non vede più il pendingAction live del flusso home.
  const [saving, setSaving] = useState(false);

  const [types, setTypes] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  // Pagellino (REG-443): voci dell'autoscuola + punteggio per voce. Caricato
  // all'apertura del foglio in una sola chiamata; resta vuoto (sezione
  // nascosta) per le autoscuole che non lo usano.
  const [evalItems, setEvalItems] = useState<EvaluationItem[]>([]);
  /** Road novembre R2: ultimo voto per voce dell'allievo nelle guide prima di questa. */
  const [previous, setPrevious] = useState<Record<string, { score: number; startsAt: string }>>({});
  const [scores, setScores] = useState<Record<string, number>>({});
  /** Voci che questa guida ha già salvato (tengono visibili le voci archiviate). */
  const [evalAdded, setEvalAdded] = useState<string[]>([]);
  /**
   * Voci salvate come "non valutabile" prima che quel concetto venisse tolto
   * dalla compilazione. Non se ne creano di nuove: restano leggibili e si
   * possono solo togliere, così salvando non si cancellano di nascosto.
   */
  const [legacyNa, setLegacyNa] = useState<Record<string, boolean>>({});
  /** Firma del pagellino come è stato caricato: serve a capire se è cambiato,
   *  compreso il caso "svuotato del tutto" (array vuoto, non `undefined`). */
  const [savedEvalKey, setSavedEvalKey] = useState('');
  /** true = questa guida ha già punteggi salvati: il pagellino resta visibile
   *  (in sola lettura se non è più modificabile) per la consultazione. */
  const [hasSavedScores, setHasSavedScores] = useState(false);
  /** Pagellino letto dal server: prima non si salva niente in automatico. */
  const [evalLoaded, setEvalLoaded] = useState(false);
  // Esito (Presente/Assente) — mostrato solo quando data.showEsito (storico
  // allievo): segnare effettuata sblocca la valutazione. Nel flusso home resta
  // nascosto (l'esito è nel foglio padre).
  const [esito, setEsito] = useState<'checked_in' | 'no_show' | null>(null);
  // REG-825: presenza e pagamento scrivono subito. Qui lo stato com'è sul BE
  // dopo l'ultima risposta (niente optimistic update): la guida del seed resta
  // quella dell'apertura.
  const [presenceBusy, setPresenceBusy] = useState<PresenceValue | null>(null);
  const [payBusy, setPayBusy] = useState(false);
  const [payLive, setPayLive] = useState<{ status: string | null; events: PaymentHistoryEvent[] } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  /** REG-828: il foglio «Pagellino» ha salvato → qui si rilegge il riepilogo. */
  const [evalReload, setEvalReload] = useState(0);
  // While the notes field is focused we collapse the sections above it so the
  // sheet shrinks enough to float fully above the keyboard on iOS (a tall
  // fitToContents form sheet can't lift far enough otherwise → notes stay
  // covered). They fade back on blur (incl. via the "Fatto" toolbar button).
  const [notesFocused, setNotesFocused] = useState(false);
  const { accessoryID, accessory } = useDoneAccessory();

  // Smooth height/opacity collapse of the sections above the notes. Kept mounted
  // and animated to height 0 (measured once while expanded) so the fitToContents
  // sheet compacts fluidly instead of snapping.
  const collapse = useSharedValue(0); // 0 = expanded, 1 = collapsed
  const collapsibleH = useSharedValue(0);
  useEffect(() => {
    collapse.value = withTiming(notesFocused ? 1 : 0, {
      duration: 300,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notesFocused]);
  const collapsibleStyle = useAnimatedStyle(() => {
    const h = collapsibleH.value;
    const p = collapse.value;
    return {
      opacity: 1 - p,
      height: h > 0 ? h * (1 - p) : undefined,
      transform: [{ translateY: -8 * p }],
    };
  });

  const fromRoad = !!data?.road;
  useEffect(() => {
    const id = lesson?.id;
    if (!id) return;
    let alive = true;
    (async () => {
      try {
        // REG-714: da Road senza rete si apre il pagellino letto all'ingresso,
        // con i voti ancora in coda sopra.
        const data = await regloApi
          .getAppointmentEvaluation(id)
          .catch((err) => (fromRoad ? cachedRoadEvaluation(id) : Promise.reject(err)));
        if (!alive || !data) return;
        const queued = fromRoad ? roadQueue.queuedLesson(id, 'evaluations')?.evaluations : undefined;
        const rows = queued ?? data.scores ?? [];
        // Pagellino SPENTO: non si aggiungono voci nuove (l'elenco si riduce a
        // quelle che questa guida ha già votato, quindi "Aggiungi voce" sparisce
        // da solo), ma i voti già dati restano leggibili e rimovibili. Stesso
        // patto del dialog web: spegnere vuol dire "non se ne danno di nuovi",
        // non "sparisce quello che c'è".
        const scoredIds = new Set(rows.map((sc) => sc.itemId));
        const items = (data.items ?? []).filter((it) => data.enabled || scoredIds.has(it.id));
        const saved = new Map(
          rows.filter((sc) => sc.score != null).map((sc) => [sc.itemId, sc.score as number]),
        );
        setEvalItems(items);
        // R2: l'ultimo voto per voce dell'allievo (oro tenue, non si salva).
        setPrevious(Object.fromEntries((data.previous ?? []).map((p) => [p.itemId, { score: p.score, startsAt: p.startsAt }])));
        setHasSavedScores(rows.length > 0);
        // Niente precompilazione: restano solo i voti davvero salvati.
        setScores(
          Object.fromEntries(
            items.filter((it) => saved.has(it.id)).map((it) => [it.id, saved.get(it.id)!]),
          ),
        );
        setLegacyNa(
          Object.fromEntries(rows.filter((sc) => sc.notApplicable).map((sc) => [sc.itemId, true])),
        );
        // Nel pagellino ci sono le voci che questa guida ha già salvato.
        setEvalAdded(rows.map((sc) => sc.itemId));
        setSavedEvalKey(
          evalKeyOf(
            rows.map((sc) => ({
              itemId: sc.itemId,
              score: sc.score ?? null,
              notApplicable: sc.notApplicable === true,
            })),
          ),
        );
        setEvalLoaded(true);
      } catch {
        // Il pagellino non deve impedire di salvare tipo/voto/note: se la
        // chiamata fallisce la sezione semplicemente non compare.
      }
    })();
    return () => {
      alive = false;
    };
  }, [lesson?.id, fromRoad, evalReload]);

  useEffect(() => {
    if (!lesson) return;
    setTypes(resolveInitialLessonTypes(lesson));
    setNotes(lesson.notes ?? '');
    setEsito(outcomeFromStatus(lesson.status));
  }, [lesson]);

  // REG-727: il pagellino si salva da solo mentre si compila (e alla chiusura
  // o in background). Righe e firma calcolate qui, prima del return anticipato
  // (regola degli hook); le stesse servono a Salva e a `dirty` più sotto.
  const evalRows = evalItems.filter((item) => !item.archived || evalAdded.includes(item.id));
  const nextEvalRows = evalRows
    .filter((item) => legacyNa[item.id] || scores[item.id] != null)
    .map((item) =>
      legacyNa[item.id]
        ? { itemId: item.id, score: null, notApplicable: true }
        : { itemId: item.id, score: scores[item.id]!, notApplicable: false },
    );
  const currentEvalKey = evalKeyOf(nextEvalRows);
  const evalPayload = nextEvalRows.map(({ itemId, score, notApplicable }) =>
    notApplicable ? { itemId, score: null, notApplicable: true } : { itemId, score },
  );
  // Il BE accetta voti solo su guide effettuate: da Road sì, altrove se
  // l'esito salvato è già «effettuata».
  const evalAutosave =
    !!lesson &&
    !!data?.isDetailsEditable &&
    evalLoaded &&
    !saving &&
    (fromRoad || esito === 'checked_in');
  const autosave = useEvaluationAutosave({
    appointmentId: lesson?.id ?? null,
    enabled: evalAutosave,
    fromRoad,
    currentKey: currentEvalKey,
    savedKey: savedEvalKey,
    payload: evalPayload,
    onSaved: (key) => {
      setSavedEvalKey(key);
      setHasSavedScores(true);
    },
    onClosedAfterSave: data?.onEvaluationAutosaved,
  });

  if (!data || !lesson) {
    return <View style={s.empty} />;
  }

  const { isDetailsEditable, onSaveDetails } = data;
  const editable = isDetailsEditable;
  // Durante il salvataggio (e mentre il foglio si chiude dopo un salvataggio
  // riuscito) si blocca SOLO l'input: l'aspetto resta quello modificabile, se no
  // stelline e testi passavano alla variante in sola lettura e il foglio «saltava».
  const locked = saving;
  // REG-638: aperto da Reglo Road = solo pagellino, CTA nera.
  const road = data.road ?? (data.pagellinoOnly ? { subtitle: data.pagellinoOnly.subtitle, showStayChip: false } : null);
  // Ricca 7: aperto da Road di notte il foglio è scuro (fuori da Road sempre false).
  const night = useSheetNight();
  const showEsito = data.showEsito === true && !road;
  // Il tipo cambierebbe il `type` dell'appuntamento: nascosto su esami/gruppi
  // (ne romperebbe la categoria). Nel flusso home questo foglio si apre solo per
  // guide individuali, quindi il gate è un no-op lì.
  const lessonTypeLc = (lesson.type ?? '').toLowerCase();
  // Le guide moto usano "Tipo guida moto" (birilli/strada) → il "Tipo guida"
  // generico (attività) è ridondante e va nascosto.
  const isMotoLesson =
    isMotoLicenseCategory(lesson.vehicle?.licenseCategory) ||
    isMotoLicenseCategory(lesson.student?.licenseCategory);
  /**
   * Tutte le voci del pagellino della scuola, subito, ognuna con le sue
   * stelline (QA Road 27/10): l'istruttore valuta solo quelle che vuole, le
   * altre restano «non valutate». Le voci archiviate compaiono solo se questa
   * guida le aveva già votate.
   */
  const ratedCount = evalRows.filter((item) => legacyNa[item.id] || scores[item.id] != null).length;
  const showTypes =
    !road &&
    lessonTypeLc !== 'group_lesson' && lessonTypeLc !== 'esame' && !lesson.groupLessonId && !isMotoLesson;


  const handleSave = async () => {
    if (!editable || locked) return;
    // Il pagellino in attesa parte con questa PATCH, non col timer.
    autosave.cancelPending();
    // Già tutto salvato (in automatico): il Salva chiude e basta.
    if (!dirty && currentEvalKey === savedEvalKey) {
      router.back();
      return;
    }
    const evalChangedPayload = currentEvalKey === savedEvalKey ? undefined : evalPayload;
    setSaving(true);
    let ok = false;
    try {
      ok = await onSaveDetails({
        lessonTypes: types,
        notes,
        // REG-825: la presenza si scrive da sé col selettore, non con «Salva».
        // Solo le voci in elenco e con un voto (più le vecchie "non
        // valutabili"). `undefined` quando il pagellino non è cambiato: così
        // l'array VUOTO resta un segnale valido, ed è come si svuota davvero.
        evaluations: evalChangedPayload,
      });
    } finally {
      // Riuscito: `saving` resta vero fino allo smontaggio. Se tornasse falso
      // qui, `dirty` (confronta con i valori caricati) ridiventerebbe vero mentre
      // il form sheet si chiude: il blocco nativo annullava la chiusura e
      // compariva «Vuoi uscire senza salvare?» su un pagellino già salvato.
      if (!ok) setSaving(false);
    }
    if (ok) router.back();
  };

  // Modifiche non salvate (tipo, note, esito, pagellino): chiudendo il foglio
  // col gesto o con la X compare la conferma. Durante il salvataggio no: dopo
  // `onSaveDetails` riuscito il foglio si chiude da sé.
  const typesKey = (list: string[]) => [...list].sort().join('|');
  const dirty =
    editable &&
    !locked &&
    (typesKey(types) !== typesKey(resolveInitialLessonTypes(lesson)) ||
      notes !== (lesson.notes ?? '') ||
      // Il pagellino che si salva da solo non chiede conferma: chiudendo parte.
      (!evalAutosave && currentEvalKey !== savedEvalKey));

  const toggleType = (value: string) => {
    if (!editable || locked) return;
    void Haptics.selectionAsync().catch(() => undefined);
    setTypes((prev) => {
      if (prev.includes(value)) {
        const next = prev.filter((t) => t !== value);
        return next.length ? next : [value];
      }
      return [...prev, value];
    });
  };

  // ── REG-825: foglio «Guida» ──────────────────────────────────────────────
  const guide = road ? null : data.guide ?? null;
  const nothingToSave = !dirty && currentEvalKey === savedEvalKey;
  const presence: PresenceValue | null = esito === 'checked_in' ? 'present' : esito === 'no_show' ? 'absent' : null;

  const pickPresence = async (next: PresenceValue) => {
    if (!editable || locked || presenceBusy || next === presence) return;
    const status = next === 'present' ? 'checked_in' : 'no_show';
    setPresenceBusy(next);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    try {
      await regloApi.updateAppointmentStatus(lesson.id, { status });
      setEsito(status);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      await guide?.onChanged?.();
    } catch (e) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      Alert.alert('Presenza non salvata', e instanceof Error ? e.message : 'Riprova tra un attimo.');
    } finally {
      setPresenceBusy(null);
    }
  };

  // Pagamento: stessi predicati del registro Pagamenti (`StudentPaymentsScreen`),
  // sulla guida com'è adesso (presenza appena segnata, pagamento appena scritto).
  const pay = guide?.payment ?? null;
  const liveLesson = {
    ...lesson,
    status: esito ?? lesson.status,
    manualPaymentStatus: payLive ? payLive.status : lesson.manualPaymentStatus,
  };
  const payEvents = payLive ? payLive.events : lesson.paymentHistory ?? [];
  const manualMode = isCompanyManualMode(pay?.settings ?? null);
  const covered = !!lesson.creditApplied;
  const unpaid = !!pay && isLessonUnpaid(liveLesson, manualMode);
  const paid = !!pay && !covered && liveLesson.manualPaymentStatus === 'paid' && (manualMode || isPenaltyPaid(liveLesson));
  const canPay = !!pay?.canManage && canToggleLessonPayment(liveLesson, pay?.settings ?? null);
  const showPayment = !!pay && (unpaid || paid || covered);
  const lastPay = payEvents[0] && lastEventMatchesState(payEvents[0], liveLesson) ? payEvents[0] : null;
  const lastPayWhen = lastPay ? formatPaymentEventWhen(lastPay.at) : null;

  const setPayment = async (next: 'paid' | 'unpaid') => {
    if (payBusy || locked) return;
    setPayBusy(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    try {
      const res = await regloApi.setManualPaymentStatus(lesson.id, next);
      setPayLive({
        status: res.manualPaymentStatus,
        events: res.paymentEvent ? [res.paymentEvent, ...payEvents] : payEvents,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      guide?.onPaymentWritten?.(res);
      await guide?.onChanged?.();
    } catch (e) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      Alert.alert('Non salvato', e instanceof Error ? e.message : 'Riprova tra un attimo.');
    } finally {
      setPayBusy(false);
    }
  };

  const hasPagellino = evalItems.length > 0 && (isDetailsEditable || hasSavedScores);

  // ── REG-828: una sola cosa protagonista ──────────────────────────────────
  // Da pagare → il pagamento (salvadanaio + CTA). Altrimenti, pagellino da
  // compilare → il pagellino (stella + CTA). Con tutto fatto restano due righe
  // calme. Il pagellino si compila in un foglio a parte (`lesson-pagellino`).
  const payTodo = showPayment && unpaid && canPay;
  const pagTodo = hasPagellino && editable && ratedCount === 0;
  const hero: 'pay' | 'pag' | null = payTodo ? 'pay' : pagTodo ? 'pag' : null;
  const ratedScores = evalRows.map((item) => scores[item.id]).filter((v): v is number => v != null);
  const scaleMax = Math.max(5, ...evalRows.map((item) => item.scaleMax ?? 5));
  const average = ratedScores.length ? ratedScores.reduce((a, b) => a + b, 0) / ratedScores.length : null;
  const voicesLabel = `${evalRows.length} ${evalRows.length === 1 ? 'voce' : 'voci'}`;

  const openPagellino = () => {
    if (locked) return;
    const refresh = () => {
      setEvalReload((v) => v + 1);
      data.onEvaluationAutosaved?.();
      void guide?.onChanged?.();
    };
    const day = formatDay(lesson.startsAt);
    lessonPagellinoStore.set({
      lesson: liveLesson,
      isDetailsEditable,
      pagellinoOnly: { subtitle: guide?.title ?? `${day.charAt(0).toUpperCase()}${day.slice(1)} · ${formatTime(lesson.startsAt)}` },
      onEvaluationAutosaved: refresh,
      // Da qui si salva SOLO il pagellino: tipo e nota restano quelli della guida.
      onSaveDetails: async (payload) => {
        const ok = await onSaveDetails({
          lessonTypes: resolveInitialLessonTypes(lesson),
          notes: lesson.notes ?? '',
          evaluations: payload.evaluations,
        });
        if (ok) refresh();
        return ok;
      },
    });
    router.push(studentSheetHref(studentSheetStack(segments), 'lesson-pagellino') as never);
  };

  const pagellinoRow = hasPagellino ? (
    <ClayListRow
      leading={<Icon3D source={VITA_ART.stella} size={44} />}
      title="Pagellino"
      subtitle={
        ratedCount === 0 ? (
          editable ? <Text style={s.rowTodo}>Da compilare</Text> : voicesLabel
        ) : (
          `${ratedCount} ${ratedCount === 1 ? 'voce valutata' : 'voci valutate'}`
        )
      }
      trailing={
        average != null ? (
          <View style={s.avg}>
            <View style={s.bars}>
              {ratedScores.slice(0, 6).map((v, i) => (
                <View key={i} style={s.bar}>
                  <View style={[s.barFill, { height: `${Math.round((v / scaleMax) * 100)}%` }]} />
                </View>
              ))}
            </View>
            <Text style={s.avgNum}>
              {average.toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
              <Text style={s.avgMax}>/{scaleMax}</Text>
            </Text>
          </View>
        ) : undefined
      }
      onPress={openPagellino}
      testID="guide-pagellino-row"
    />
  ) : null;

  const paymentRow = showPayment && hero !== 'pay' ? (
    <ClayListRow
        key="payment"
        title="Pagamento"
        subtitle={
          unpaid ? (
            <Text style={s.rowTodo} testID="guide-payment-state">Da pagare</Text>
          ) : covered ? (
            'A credito'
          ) : lastPayWhen ? (
            `Pagata il ${lastPayWhen.day}`
          ) : (
            'Pagata'
          )
        }
        chevron={false}
        trailing={
          !unpaid && !covered && canPay ? (
            // REG-828: bottone secondario del design system (non un testo):
            // si legge come comando ma resta sotto le CTA nere.
            <ClayButton
              title="Segna da pagare"
              variant="secondary"
              compact
              loading={payBusy}
              onPress={() => void setPayment('unpaid')}
              style={s.rowBtn}
              testID="guide-mark-unpaid"
            />
          ) : undefined
        }
        // Chi ha segnato e quando: un tocco sulla riga apre lo storico.
        onPress={payEvents.length > 0 ? () => setHistoryOpen((v) => !v) : undefined}
        testID="guide-payment"
      />
  ) : null;
  // Figlio a sé di ClayList (che mette lei i divisori fra le righe).
  const paymentHistory = paymentRow && historyOpen ? (
    <Animated.View key="payment-history" entering={FadeIn.duration(200).reduceMotion(ReduceMotion.Never)} style={s.history} testID="guide-payment-history">
          {payEvents.map((event) => {
            const when = formatPaymentEventWhen(event.at);
            return (
              <View key={event.id} style={s.historyRow}>
                <Text style={s.historyTitle}>{PAYMENT_EVENT_LABEL[event.kind]}</Text>
                <Text style={s.fieldSub}>
                  {[`${when.day} · ${when.time}`, event.actorName].filter(Boolean).join(' · ')}
                </Text>
              </View>
            );
          })}
        </Animated.View>
  ) : null;

  const roadRow = guide?.road ?? null;
  const exam = guide?.exam ?? null;

  /** Le voci del pagellino: le stesse card da Road e nel foglio «Guida». */
  const voices = (
    <>
              {evalRows.length > 0 ? (
                <View>
                  {evalRows.map((item) => {
                    const value = scores[item.id] ?? 0;
                    const isNa = legacyNa[item.id] === true;
                    return (
                      // entering/exiting + layout: aggiungere o togliere una voce
                      // non deve far saltare la lista — le altre card scorrono al
                      // loro posto invece di teletrasportarsi.
                      <Animated.View
                        key={item.id}
                        layout={LAYOUT}
                        entering={road ? FadeInDown.duration(240).easing(Easing.out(Easing.cubic)).reduceMotion(ReduceMotion.Never) : undefined}
                        exiting={FadeOut.duration(160).reduceMotion(ReduceMotion.Never)}
                        style={[s.voiceCard, night ? [n.card, SHEET_NIGHT_SHADOW.raise] : CLAY_SHADOW.raise]}
                      >
                        <View style={s.pagellinoItemTop}>
                          <Text
                            style={[s.pagellinoLabel, night && n.ink, (isNa || !scores[item.id]) && (night ? n.ink3 : s.pagellinoLabelOff)]}
                            numberOfLines={2}
                          >
                            {item.label}
                            {item.archived ? ' (non più in uso)' : ''}
                          </Text>
                          {/* Punteggio come testo semplice accanto al nome (niente
                              pillole): senza voto bastano le stelline vuote.
                              UN SOLO Text con figlio annidato, così "4" e "/5"
                              restano sulla stessa linea di base. */}
                          {isNa || !scores[item.id] ? null : (
                            <Animated.Text
                              key={scores[item.id]}
                              entering={FadeIn.duration(150).reduceMotion(ReduceMotion.Never)}
                              style={[s.scoreNum, night && n.ink]}
                            >
                              {scores[item.id]}
                              <Text style={[s.scoreMax, night && n.ink3]}>/{item.scaleMax}</Text>
                            </Animated.Text>
                          )}
                        </View>
                        {isNa ? (
                          <Text style={[s.pagellinoValue, night && n.ink3]}>{EVALUATION_NOT_APPLICABLE_LABEL}</Text>
                        ) : null}
                        {isNa && !editable ? null : (
                          <View style={s.pagellinoScaleRow}>
                            <StarRating
                              value={value}
                              ghost={previous[item.id]?.score ?? null}
                              total={item.scaleMax}
                              tone="gold"
                              size={starSizeForScale(item.scaleMax)}
                              onChange={
                                editable
                                  ? (next) => {
                                      if (locked) return;
                                      setScores((prev) => {
                                        const copy = { ...prev };
                                        // Ritoccare la stellina già scelta svuota il
                                        // voto: la voce torna «non valutata».
                                        if (!next) delete copy[item.id];
                                        else copy[item.id] = next;
                                        return copy;
                                      });
                                      if (legacyNa[item.id]) {
                                        setLegacyNa((prev) => {
                                          const copy = { ...prev };
                                          delete copy[item.id];
                                          return copy;
                                        });
                                      }
                                    }
                                  : undefined
                              }
                              readOnly={!editable}
                            />
                          </View>
                        )}
                        {/* R2: da dove viene l'oro tenue (solo se l'allievo ha già un livello). */}
                        {!isNa && Object.keys(previous).length > 0 ? (
                          <Text style={[s.levelCaption, night && n.ink3]} numberOfLines={1}>
                            {previousCaption(previous[item.id], item.scaleMax, !!scores[item.id])}
                          </Text>
                        ) : null}
                      </Animated.View>
                    );
                  })}
                </View>
              ) : null}

              {evalRows.length === 0 ? (
                <Animated.Text
                  layout={LAYOUT}
                  entering={FadeIn.duration(200).reduceMotion(ReduceMotion.Never)}
                  exiting={FadeOut.duration(120).reduceMotion(ReduceMotion.Never)}
                  style={[s.pagellinoEmpty, night && n.ink3]}
                >
                  Nessuna voce: questa guida non ha ancora un pagellino.
                </Animated.Text>
              ) : null}
    </>
  );

  return (
    // IL form sheet (FORM_SHEET + FormSheet, §13.2) sia da Road (solo
    // pagellino) sia dalla home/note (tipo, esito, pagellino, note).
    <FormSheet
      title={road ? 'Pagellino' : guide ? guide.title : 'Dettagli guida'}
      subtitle={road ? road.subtitle : guide ? guide.subtitle ?? undefined : 'Pagellino, nota e tipo di questa guida.'}
      testID={road ? 'road-pagellino-sheet' : 'lesson-details-sheet'}
      dirty={dirty}
      busy={saving || presenceBusy !== null || payBusy}
      cta={
        // REG-825: senza niente da salvare la CTA resta nera ma attenuata
        // (anteprima approvata), non il grigio piatto del bottone spento.
        <DimWhen dim={!road && editable && nothingToSave && !saving}>
          <ClayButton
            title="Salva"
            onPress={handleSave}
            disabled={!editable}
            loading={saving}
            testID={road ? 'pagellino-save' : 'lesson-details-save'}
          />
        </DimWhen>
      }
    >
      <View style={road ? s.body : undefined}>
        {/* REG-801: pagellino per allievo, si passa da uno all'altro senza chiudere. */}
        {road?.people && road.people.length > 1 && road.onPickPerson ? (
          <GroupWhoRow people={road.people} value={road.personId ?? null} onChange={road.onPickPerson} style={s.who} />
        ) : null}
        {/* REG-723: da Road niente scritte sopra le voci (né «resti in Road», né
            conteggio, né istruzioni): il foglio parte dalle stelline. */}

        {road ? (
          <>
        {/* Pagellino dell'autoscuola: tutte le voci subito, ognuna con le sue
            stelline; l'istruttore valuta solo quelle che vuole e le altre restano
            «non valutate» (QA Road 27/10). Nessun vincolo di stato: si compila
            anche a metà guida o prima del check-in. Resta fuori solo dalle guide
            annullate senza voti, dove sarebbe solo rumore. */}
        {evalItems.length > 0 && (isDetailsEditable || hasSavedScores) ? (
          <Animated.View layout={LAYOUT} entering={FadeIn.duration(260).reduceMotion(ReduceMotion.Never)}>
            <ClaySection
              title={road ? undefined : 'Pagellino'}
              style={s.sec}
              action={
                !road && evalRows.length > 0 ? (
                  <Animated.Text
                    key={ratedCount}
                    entering={FadeIn.duration(180).reduceMotion(ReduceMotion.Never)}
                    style={s.pagellinoHint}
                  >
                    {ratedCount === 0
                      ? `${evalRows.length} ${evalRows.length === 1 ? 'voce' : 'voci'}`
                      : `${ratedCount} su ${evalRows.length} ${ratedCount === 1 ? 'valutata' : 'valutate'}`}
                  </Animated.Text>
                ) : undefined
              }
            >
              {!road && editable && evalRows.length > 0 ? (
                <Text style={s.pagellinoLead}>
                  {Object.keys(previous).length > 0
                    ? `Le stelline chiare sono l'ultimo voto di ${firstNameOf(lesson)}: se va ancora bene non toccare niente. Tocca solo dove è cambiato.`
                    : 'Tocca le stelline delle voci che vuoi valutare. Le altre restano «non valutate».'}
                </Text>
              ) : null}

              {voices}
            </ClaySection>
          </Animated.View>
        ) : null}
          </>
        ) : (
          <>
            {/* Tutto ciò che sta sopra la nota si chiude mentre si scrive, così
                il foglio si accorcia e il campo resta sopra la tastiera. */}
            <Animated.View style={[s.collapsible, collapsibleStyle]} pointerEvents={notesFocused ? 'none' : 'auto'}>
              {/* L'altezza si misura sul contenuto (non sul guscio, che ha
                  l'altezza animata): così segue le righe che compaiono dopo,
                  come «Pagamento» appena segnata la presenza. */}
              <View
                onLayout={(e) => {
                  const h = e.nativeEvent.layout.height;
                  if (h > 0) collapsibleH.value = h + COLLAPSE_ROOM_TOP + SHADOW_ROOM;
                }}
              >
              {roadRow ? (
                <ClayList style={s.card}>
                  <ClayListRow
                    leading={<RouteThumb thumb={roadRow.item.thumb} size={52} carColor={null} />}
                    title="Percorso Road"
                    subtitle={[
                      `${formatKm(roadRow.item.distanceMeters)} km`,
                      `${Math.max(1, Math.round(roadRow.item.durationSec / 60))} min`,
                      `${roadRow.item.markerCount} ${roadRow.item.markerCount === 1 ? 'segnalazione' : 'segnalazioni'}`,
                    ].join(' · ')}
                    onPress={roadRow.onOpen}
                    testID="guide-road"
                  />
                </ClayList>
              ) : null}

              {/* REG-828: il protagonista. Cambia in dissolvenza quando lo stato cambia. */}
              {hero === 'pay' ? (
                <Animated.View
                  key="hero-pay"
                  entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}
                  style={[s.hero, CLAY_SHADOW.raise]}
                  testID="guide-payment"
                >
                  <View style={s.heroTop}>
                    <Text style={s.heroTitle} testID="guide-payment-state">Da pagare</Text>
                    <Icon3D source={VITA_ART.salvadanaio} size={66} />
                  </View>
                  <ClayButton title="Segna come pagata" loading={payBusy} onPress={() => void setPayment('paid')} testID="guide-mark-paid" />
                </Animated.View>
              ) : hero === 'pag' ? (
                <Animated.View
                  key="hero-pag"
                  entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}
                  style={[s.hero, CLAY_SHADOW.raise]}
                  testID="guide-pagellino-hero"
                >
                  <View style={s.heroTop}>
                    <View style={s.heroMain}>
                      <Text style={s.heroTitle}>Pagellino da compilare</Text>
                      <Text style={s.heroSub}>{`${voicesLabel}, un tocco per voce`}</Text>
                    </View>
                    <Icon3D source={VITA_ART.stella} size={66} />
                  </View>
                  <ClayButton title="Compila il pagellino" onPress={openPagellino} testID="guide-pagellino-open" />
                </Animated.View>
              ) : null}

              {(hero !== 'pag' && pagellinoRow) || paymentRow ? (
                <Animated.View key={`rows-${hero ?? 'none'}`} entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}>
                  <ClayList style={s.card}>
                    {hero !== 'pag' ? pagellinoRow : null}
                    {paymentRow}
                    {paymentHistory}
                  </ClayList>
                </Animated.View>
              ) : null}

              {exam ? (
                <View style={[s.field, s.fieldFirst]}>
                  <View style={s.fieldMain}>
                    <Text style={s.fieldLabel}>Esito</Text>
                    <Text style={[s.fieldSub, exam.label ? (exam.ink ? { color: exam.ink, fontWeight: '600' } : null) : s.fieldSubStrong]}>
                      {exam.label ?? 'Da registrare'}
                    </Text>
                  </View>
                  {exam.onRecord ? (
                    <ClayButton
                      title={exam.label ? 'Cambia esito' : 'Registra esito'}
                      variant={exam.label ? 'secondary' : 'primary'}
                      compact
                      onPress={exam.onRecord}
                      style={s.fieldCta}
                      testID="guide-exam-outcome"
                    />
                  ) : null}
                </View>
              ) : null}

              {showEsito ? (
                <View style={[s.field, s.fieldFirst]}>
                  <View style={s.fieldMain}>
                    <Text style={s.fieldLabel}>Presenza</Text>
                    {presence ? null : <Text style={[s.fieldSub, s.fieldSubStrong]}>Da segnare</Text>}
                  </View>
                  <PresenceSwitch
                    value={presence}
                    busy={presenceBusy}
                    disabled={!editable || locked}
                    onPick={(next) => void pickPresence(next)}
                    testID="guide-presence"
                  />
                </View>
              ) : null}

              </View>
            </Animated.View>

            <View style={[s.field, s.fieldCol, !(showEsito || exam) && s.fieldFirst]}>
              <Text style={s.fieldLabel}>Nota</Text>
              <ClayField
                value={notes}
                onChangeText={setNotes}
                onFocus={() => setNotesFocused(true)}
                onBlur={() => setNotesFocused(false)}
                placeholder="Aggiungi note operative o osservazioni."
                multiline
                editable={editable}
                inputAccessoryViewID={accessoryID}
                accessibilityLabel="Nota"
                testID="lesson-details-notes"
              />
            </View>

            {showTypes ? (
              <View style={[s.field, s.fieldCol, s.fieldFirst, s.typesField, s.typesCol]} testID="guide-types">
                <Text style={s.typesLabel}>Tipo di guida</Text>
                <View style={s.checks}>
                  {LESSON_TYPE_OPTIONS.map((option) => {
                    const on = types.includes(option.value);
                    return (
                      <Pressable
                        key={option.value}
                        onPress={() => toggleType(option.value)}
                        disabled={!editable}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: on, disabled: !editable }}
                        accessibilityLabel={option.label}
                        style={({ pressed }) => [s.check, pressed && { opacity: 0.6 }]}
                        testID={`lesson-type-${option.value}`}
                      >
                        <TypeCheckBox on={on} />
                        <Text style={s.checkTx} numberOfLines={1}>{option.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </>
        )}
      </View>
      {accessory}
    </FormSheet>
  );
}

/**
 * CTA attenuata e ferma finché non c'è niente da salvare: l'opacità cambia in
 * dissolvenza (200 ms), mai di botto.
 */
function DimWhen({ dim, children }: { dim: boolean; children: React.ReactNode }) {
  const v = useSharedValue(dim ? 1 : 0);
  useEffect(() => {
    v.value = withTiming(dim ? 1 : 0, { duration: 200, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dim]);
  const style = useAnimatedStyle(() => ({ opacity: 1 - 0.68 * v.value }));
  return (
    <Animated.View style={style} pointerEvents={dim ? 'none' : 'auto'} accessibilityState={{ disabled: dim }}>
      {children}
    </Animated.View>
  );
}

/**
 * REG-828: la casella di «Tipo di guida». Il nero entra in dissolvenza mentre
 * la spunta si traccia (200 ms, niente rimbalzo) e allo stesso modo esce; alla
 * prima comparsa è già nello stato giusto.
 */
function TypeCheckBox({ on }: { on: boolean }) {
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(on ? 1 : 0, { duration: 200, easing: Easing.out(Easing.cubic) });
  }, [on, p]);
  const fill = useAnimatedStyle(() => ({ opacity: p.value }));
  // Il segno si traccia (e si ritira) insieme al nero: trattino lungo quanto il
  // segno, che scorre via.
  const stroke = useAnimatedProps(() => ({ strokeDashoffset: CHECK_LEN * (1 - p.value) }));
  return (
    <View style={s.checkBox}>
      <Animated.View style={[s.checkFill, fill]}>
        <Svg width={24} height={24} viewBox="0 0 24 24">
          <AnimatedPath
            d={CHECK_PATH}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={2.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={[CHECK_LEN, CHECK_LEN]}
            animatedProps={stroke}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

/** Spunta cicciotta e arrotondata nel riquadro da 24: lunghezza del tratto ≈ 17,4. */
const CHECK_PATH = 'M6.6 12.6 L10.4 16.3 L17.6 8.2';
const CHECK_LEN = 17.4;
const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Spazio sotto l'ultima card per l'ombra `raise` (scende ~24 pt). */
const SHADOW_ROOM = 28;
/** Spazio sopra la prima card per il bordo di luce (il guscio ritaglia). */
const COLLAPSE_ROOM_TOP = 4;

const s = StyleSheet.create({
  who: { marginBottom: 6 },
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  body: { gap: 26 },
  // Lo spazio fra le sezioni lo dà `body` (gap), non il margine di ClaySection.
  sec: { marginTop: 0 },
  // Si ritaglia per chiudersi in altezza: il margine interno (compensato da
  // quello negativo) lascia all'ombra clay delle card lo spazio per sfumare,
  // invece di tagliarla di netto sul bordo della card (REG-639 fluidità).
  collapsible: {
    marginTop: -COLLAPSE_ROOM_TOP,
    paddingTop: COLLAPSE_ROOM_TOP,
    overflow: 'hidden',
    marginHorizontal: -22,
    paddingHorizontal: 22,
    marginBottom: -SHADOW_ROOM,
    paddingBottom: SHADOW_ROOM,
  },
  // REG-825 — foglio «Guida» (misure dell'anteprima approvata).
  card: { marginBottom: 14 },
  // REG-828 — il protagonista (misure dell'anteprima approvata il 3/12/2026).
  hero: {
    marginBottom: 14, padding: 18, borderRadius: 28, backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(17,17,17,0.08)',
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 },
  heroMain: { flex: 1, minWidth: 0 },
  heroTitle: { fontSize: 21, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.45 },
  heroSub: { fontSize: 14.5, color: CLAY.ink3, marginTop: 3 },
  rowTodo: { fontSize: 14, fontWeight: '600', color: CLAY.ink },
  rowBtn: { paddingHorizontal: 16 },
  avg: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  bar: { width: 5, height: 22, borderRadius: 3, backgroundColor: '#E6E6E6', overflow: 'hidden', justifyContent: 'flex-end' },
  barFill: { backgroundColor: CLAY.ink, borderRadius: 3 },
  avgNum: { fontSize: 19, fontWeight: '500', color: CLAY.ink, letterSpacing: -0.4 },
  avgMax: { fontSize: 12.5, fontWeight: '400', color: CLAY.ink3 },
  typesField: { paddingTop: 2 },
  field: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 16, paddingHorizontal: 2,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(17,17,17,0.12)',
  },
  fieldFirst: { borderTopWidth: 0 },
  fieldTop: { alignItems: 'flex-start' },
  fieldCol: { flexDirection: 'column', alignItems: 'stretch', gap: 10 },
  typesCol: { gap: 4 },
  fieldMain: { flex: 1, minWidth: 0 },
  fieldLabel: { fontSize: 16.5, fontWeight: '500', color: CLAY.ink, letterSpacing: -0.25 },
  fieldSub: { fontSize: 13.5, color: CLAY.ink3, marginTop: 2 },
  fieldSubStrong: { color: CLAY.ink, fontWeight: '600' },
  fieldCta: { alignSelf: 'center', paddingHorizontal: 20 },
  paidLine: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  paidTx: { fontSize: 14.5, fontWeight: '600', color: CLAY.ink },
  links: { flexDirection: 'row', gap: 18, marginTop: 8 },
  link: { fontSize: 14, fontWeight: '500', color: CLAY.ink2 },
  history: { paddingHorizontal: 18, paddingBottom: 10 },
  historyRow: { paddingVertical: 7 },
  historyTitle: { fontSize: 14.5, fontWeight: '500', color: CLAY.ink },
  typesLabel: { fontSize: 15, color: CLAY.ink3 },
  // REG-828: misure iOS. Casella 24, testo 17, ogni voce alta 44 (tutta la
  // voce si tocca, non solo il quadratino).
  // Griglia vera a 2 colonne di pari larghezza: le caselle stanno in colonna.
  checks: { flexDirection: 'row', flexWrap: 'wrap' },
  check: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingRight: 8 },
  checkBox: {
    width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    boxShadow: [{ offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: 1.5, color: 'rgba(17,17,17,0.28)', inset: true }],
  },
  checkFill: { ...StyleSheet.absoluteFillObject, backgroundColor: CLAY.ink, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  checkTx: { flexShrink: 1, fontSize: 17, color: CLAY.ink2, letterSpacing: -0.3 },
  pagellinoHint: { fontSize: 13, fontWeight: '500', color: CLAY.ink3 },
  levelCaption: { fontSize: 13, fontWeight: '400', color: CLAY.ink4, marginTop: 4 },
  pagellinoLead: { fontSize: 14, fontWeight: '400', color: CLAY.ink3, lineHeight: 19, marginBottom: 14, paddingHorizontal: 2 },
  pagellinoItemTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 },
  pagellinoLabel: { flex: 1, fontSize: 16, fontWeight: '500', color: CLAY.ink, letterSpacing: -0.2 },
  pagellinoLabelOff: { color: CLAY.ink3 },
  // Voci in rilievo clay sul bianco (come in Road).
  voiceCard: {
    borderRadius: 22, backgroundColor: CLAY.surface,
    paddingHorizontal: 16, paddingTop: 14, paddingBottom: 13,
    marginBottom: 12,
  },
  scoreNum: { fontSize: 14, fontWeight: '600', color: CLAY.ink, lineHeight: 20, fontVariant: ['tabular-nums'] },
  scoreMax: { fontSize: 12, fontWeight: '500', color: CLAY.ink3, lineHeight: 20 },
  pagellinoScaleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  pagellinoEmpty: { fontSize: 13, fontWeight: '400', color: CLAY.ink3, textAlign: 'center' },
  pagellinoValue: { fontSize: 13, fontWeight: '500', color: CLAY.ink3 },
});

const n = StyleSheet.create({
  card: { backgroundColor: SHEET_NIGHT.surface },
  ink: { color: SHEET_NIGHT.ink },
  ink3: { color: SHEET_NIGHT.ink3 },
});
