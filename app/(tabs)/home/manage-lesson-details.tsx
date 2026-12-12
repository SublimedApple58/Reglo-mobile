import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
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
import { storeReview } from '../../../src/services/storeReview';
import { useSession } from '../../../src/context/SessionContext';
import { RegloApiError } from '../../../src/services/apiClient';
import { cachedRoadEvaluation } from '../../../src/road/offlineLesson';
import { roadQueue } from '../../../src/road/queue';
import type { EvaluationItem } from '../../../src/types/regloApi';
import { isMotoLicenseCategory } from '../../../src/utils/license';
import { Button, FormSheet, ListRow, ListSection, RowCard } from '../../../src/components/v2';
import { paymentHistoryStore } from '../../../src/stores/paymentHistoryStore';
import { V2, V2_GUTTER, V2_RADIUS, V2_RADIUS_SMALL, V2_SHADOW, V2_THUMB, V2_TYPE, ab } from '../../../src/theme/v2';
import { GroupWhoRow } from '../../../src/components/road/GroupParts';
import { useEvaluationAutosave } from '../../../src/hooks/useEvaluationAutosave';
import { PresenceSwitch, type PresenceValue } from '../../../src/components/PresenceSwitch';
import { trackRegion } from '../../../src/components/road/RoadTabParts';
import { RouteThumbStatic } from '../../../src/components/road/RouteThumbStatic';
import { ROAD_ASSETS } from '../../../src/road/markerArt';
import { formatKm } from '../../../src/road/format';
import {
  canToggleLessonPayment,
  isCompanyManualMode,
  isLessonUnpaid,
  isPenaltyPaid,
} from '../../../src/utils/lessonPayments';
import { formatPaymentEventWhen, lastEventMatchesState } from '../../../src/utils/paymentHistory';
import type { PaymentHistoryEvent } from '../../../src/types/regloApi';
import { SOFT_LAYOUT } from '../../../src/utils/motion';
import { SHEET_NIGHT, useSheetNight } from '../../../src/theme/night';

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
  // REG-842: solo chi fa guide (istruttore, titolare-istruttore) conta per la recensione.
  const { instructorId } = useSession();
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
  // REG-830: niente scrive più al tocco. Presenza (`esito`), pagamento
  // (`payPending`) e pagellino restano in attesa nel foglio e partono insieme
  // con «Salva». La guida del seed resta quella dell'apertura.
  const [payPending, setPayPending] = useState<'paid' | 'unpaid' | null>(null);
  /** REG-830: «Fatto» nel foglio «Pagellino»: si chiude senza la conferma d'uscita. */
  const [leaving, setLeaving] = useState(false);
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
        // REG-830: foglio «Pagellino» aperto dal foglio «Guida»: si parte dai
        // voti in attesa lì (non ancora scritti), non da quelli del server.
        const draft = store.get()?.pagellinoOnly?.draft;
        if (draft) {
          const ids = new Set(items.map((it) => it.id));
          const draftScores = Object.fromEntries(Object.entries(draft.scores).filter(([id]) => ids.has(id)));
          const draftNa = Object.fromEntries(Object.entries(draft.legacyNa).filter(([id, v]) => v && ids.has(id)));
          setScores(draftScores);
          setLegacyNa(draftNa);
          setEvalAdded((prev) => [...new Set([...prev, ...Object.keys(draftScores), ...Object.keys(draftNa)])]);
          setSavedEvalKey(
            evalKeyOf(
              items
                .filter((it) => draftNa[it.id] || draftScores[it.id] != null)
                .map((it) => ({ itemId: it.id, score: draftNa[it.id] ? null : draftScores[it.id], notApplicable: !!draftNa[it.id] })),
            ),
          );
        }
        setEvalLoaded(true);
      } catch {
        // Il pagellino non deve impedire di salvare tipo/voto/note: se la
        // chiamata fallisce la sezione semplicemente non compare.
      }
    })();
    return () => {
      alive = false;
    };
  }, [lesson?.id, fromRoad, store]);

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
  // REG-830: il pagellino si salva da solo SOLO da Road (a fine guida, anche
  // senza rete). Nel foglio «Guida» resta in attesa e parte con «Salva».
  const evalAutosave = !!lesson && !!data?.isDetailsEditable && evalLoaded && !saving && fromRoad;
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
  const locked = saving || leaving;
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


  /**
   * REG-830: il «Salva» unico del foglio «Guida». Una richiesta sola con ciò
   * che è cambiato. Guida di un collega: il BE risponde con la richiesta di
   * conferma, si mostra l'avviso nativo e si rimanda con la conferma.
   */
  const saveSheet = async (confirmOther: boolean) => {
    const savedOutcome = outcomeFromStatus(lesson.status);
    const input: Parameters<typeof regloApi.saveLessonSheet>[1] = {};
    if (showEsito && esito && esito !== savedOutcome) input.status = esito;
    if (showTypes && typesKey(types) !== typesKey(resolveInitialLessonTypes(lesson))) input.lessonTypes = types;
    if (notes !== (lesson.notes ?? '')) input.notes = notes;
    if (currentEvalKey !== savedEvalKey) {
      input.evaluations = nextEvalRows.map(({ itemId, score, notApplicable }) =>
        notApplicable ? { itemId, score: null, notApplicable: true } : { itemId, score },
      );
    }
    if (payPending && payPending !== lesson.manualPaymentStatus) input.manualPaymentStatus = payPending;
    if (confirmOther) input.confirmOtherInstructor = true;
    setSaving(true);
    try {
      const res = await regloApi.saveLessonSheet(lesson.id, input);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      if (res.saved?.includes('payment')) {
        guide?.onPaymentWritten?.({ manualPaymentStatus: res.manualPaymentStatus, paymentEvent: res.paymentEvent ?? null });
      }
      if (res.saved?.includes('evaluation')) data.onEvaluationAutosaved?.();
      void guide?.onChanged?.();
      // REG-842: guida segnata «Presente» = guida chiusa bene (recensione alla 10ª).
      if (instructorId && input.status === 'checked_in') void storeReview.instructorLessonClosed(lesson.id);
      // `saving` resta vero fino allo smontaggio (vedi `handleSave`).
      router.back();
    } catch (e) {
      setSaving(false);
      const payload = e instanceof RegloApiError ? (e.payload as { code?: string; instructorName?: string | null; saved?: string[] } | null) : null;
      if (!confirmOther && payload?.code === 'OTHER_INSTRUCTOR_CONFIRM') {
        const who = payload.instructorName ?? lesson.instructor?.name ?? null;
        Alert.alert(who ? `Guida di ${who}` : 'Guida di un collega', "Questa guida non l'hai fatta tu. Vuoi salvare lo stesso?", [
          { text: 'Annulla', style: 'cancel' },
          { text: 'Salva', isPreferred: true, onPress: () => void saveSheet(true) },
        ]);
        return;
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      // Qualcosa è già stato scritto prima dell'errore: chi ha aperto rilegge.
      if (payload?.saved?.length) void guide?.onChanged?.();
      Alert.alert('Non salvato', e instanceof Error ? e.message : 'Riprova tra un attimo.');
    }
  };

  const handleSave = async () => {
    if (!editable || locked) return;
    // REG-830: foglio «Pagellino» sopra il foglio «Guida»: «Fatto» riporta i
    // voti lì e chiude, senza scrivere.
    if (data.pagellinoOnly?.onDone) {
      data.pagellinoOnly.onDone({ scores, legacyNa });
      setLeaving(true);
      router.back();
      return;
    }
    if (guide) {
      if (!dirty) {
        router.back();
        return;
      }
      await saveSheet(false);
      return;
    }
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
      // REG-830: anche presenza e pagamento in attesa chiedono conferma all'uscita.
      (showEsito && esito !== outcomeFromStatus(lesson.status)) ||
      (payPending !== null && payPending !== lesson.manualPaymentStatus) ||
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
  const presenceBy =
    esito === outcomeFromStatus(lesson.status) && lesson.outcomeBy?.name && lesson.outcomeAt
      ? `${lesson.outcomeBy.name} · ${formatPaymentEventWhen(lesson.outcomeAt).day}`
      : null;

  const pickPresence = (next: PresenceValue) => {
    if (!editable || locked || next === presence) return;
    setEsito(next === 'present' ? 'checked_in' : 'no_show');
    // Il pagamento dipende dalla presenza (un'assenza non è «da pagare» allo
    // stesso modo): quello in attesa si azzera, si riparte dallo stato salvato.
    setPayPending(null);
  };

  // Pagamento: stessi predicati del registro Pagamenti (`StudentPaymentsScreen`),
  // sulla guida com'è adesso (presenza appena segnata, pagamento appena scritto).
  const pay = guide?.payment ?? null;
  const liveLesson = {
    ...lesson,
    status: esito ?? lesson.status,
    manualPaymentStatus: payPending ?? lesson.manualPaymentStatus,
  };
  const payEvents = lesson.paymentHistory ?? [];
  const manualMode = isCompanyManualMode(pay?.settings ?? null);
  const covered = !!lesson.creditApplied;
  const unpaid = !!pay && isLessonUnpaid(liveLesson, manualMode);
  const paid = !!pay && !covered && liveLesson.manualPaymentStatus === 'paid' && (manualMode || isPenaltyPaid(liveLesson));
  const canPay = !!pay?.canManage && canToggleLessonPayment(liveLesson, pay?.settings ?? null);
  const showPayment = !!pay && (unpaid || paid || covered);
  const lastPay = payEvents[0] && lastEventMatchesState(payEvents[0], liveLesson) ? payEvents[0] : null;
  const lastPayWhen = lastPay ? formatPaymentEventWhen(lastPay.at) : null;

  const setPayment = (next: 'paid' | 'unpaid') => {
    if (locked) return;
    void Haptics.selectionAsync().catch(() => undefined);
    // Tornare allo stato salvato = niente in attesa.
    setPayPending(next === lesson.manualPaymentStatus ? null : next);
  };

  const hasPagellino = evalItems.length > 0 && (isDetailsEditable || hasSavedScores);

  // ── REG-828: una sola cosa protagonista ──────────────────────────────────
  // Da pagare → il pagamento (salvadanaio + CTA). Altrimenti, pagellino da
  // compilare → il pagellino (stella + CTA). Con tutto fatto restano due righe
  // calme. Il pagellino si compila in un foglio a parte (`lesson-pagellino`).
  const payTodo = showPayment && unpaid && canPay;
  const pagTodo = hasPagellino && editable && ratedCount === 0;
  // REG-830: segnata pagata qui (in attesa di «Salva») il pagellino NON sale a
  // protagonista: restano due righe calme, come nell'anteprima approvata.
  const hero: 'pay' | 'pag' | null = payTodo ? 'pay' : pagTodo && payPending !== 'paid' ? 'pag' : null;
  const ratedScores = evalRows.map((item) => scores[item.id]).filter((v): v is number => v != null);
  const scaleMax = Math.max(5, ...evalRows.map((item) => item.scaleMax ?? 5));
  const average = ratedScores.length ? ratedScores.reduce((a, b) => a + b, 0) / ratedScores.length : null;
  const voicesLabel = `${evalRows.length} ${evalRows.length === 1 ? 'voce' : 'voci'}`;

  const openPagellino = () => {
    if (locked) return;
    const day = formatDay(lesson.startsAt);
    lessonPagellinoStore.set({
      lesson: liveLesson,
      isDetailsEditable,
      pagellinoOnly: {
        subtitle: guide?.title ?? `${day.charAt(0).toUpperCase()}${day.slice(1)} · ${formatTime(lesson.startsAt)}`,
        // REG-830: il foglio «Pagellino» non scrive: parte dai voti in attesa
        // qui e con «Fatto» li riporta. Li salva il «Salva» di questo foglio.
        draft: { scores, legacyNa },
        onDone: (next) => {
          setScores(next.scores);
          setLegacyNa(next.legacyNa);
          setEvalAdded((prev) => [...new Set([...prev, ...Object.keys(next.scores), ...Object.keys(next.legacyNa)])]);
        },
      },
      onSaveDetails: async () => true,
    });
    router.push(studentSheetHref(studentSheetStack(segments), 'lesson-pagellino') as never);
  };

  const avgText = average != null
    ? `${average.toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}/${scaleMax}`
    : null;
  const pagellinoRow = hasPagellino ? (
    <ListRow
      key="pagellino"
      icon="chart"
      label="Pagellino"
      subtitle={
        ratedCount === 0
          ? editable ? 'Da compilare' : voicesLabel
          : `${ratedCount} ${ratedCount === 1 ? 'voce valutata' : 'voci valutate'}`
      }
      subtitleTodo={ratedCount === 0 && editable}
      aside={avgText}
      chevron
      onPress={openPagellino}
      testID="guide-pagellino-row"
    />
  ) : null;

  // Lo storico del pagamento si apre in un foglio sopra (niente blocchi che
  // si espandono dentro il foglio, design system v2).
  const openPayHistory = () => {
    paymentHistoryStore.set({ events: payEvents });
    router.push(studentSheetHref(studentSheetStack(segments), 'lesson-payment-history') as never);
  };
  const paymentRow = showPayment && hero !== 'pay' ? (
    <ListRow
      key="payment"
      icon="wallet"
      label="Pagamento"
      subtitle={
        unpaid ? 'Da pagare'
          : covered ? 'A credito'
          : payPending === 'paid' ? 'Pagata oggi'
          : lastPayWhen ? `Pagata il ${lastPayWhen.day}`
          : 'Pagata'
      }
      subtitleTodo={unpaid}
      trailing={
        !unpaid && !covered && canPay ? (
          // REG-828: bottone secondario vero (non un testo), sotto le CTA nere.
          <Button label="Segna da pagare" variant="secondary" size="small" onPress={() => setPayment('unpaid')} testID="guide-mark-unpaid" />
        ) : undefined
      }
      // Chi ha segnato e quando: un tocco sulla riga apre il foglio «Pagamento».
      onPress={payEvents.length > 0 ? openPayHistory : undefined}
      testID="guide-payment"
    />
  ) : null;

  const roadRow = guide?.road ?? null;
  const exam = guide?.exam ?? null;

  /** Le voci del pagellino: righe senza fili né card, stelle nere (v2). */
  const voices = (
    <>
      {evalRows.map((item) => {
        const value = scores[item.id] ?? 0;
        const isNa = legacyNa[item.id] === true;
        const off = isNa || !scores[item.id];
        return (
          // entering/exiting + layout: aggiungere o togliere una voce non fa
          // saltare la lista, le altre scorrono al loro posto.
          <Animated.View
            key={item.id}
            layout={LAYOUT}
            entering={road ? FadeInDown.duration(240).easing(Easing.out(Easing.cubic)).reduceMotion(ReduceMotion.Never) : undefined}
            exiting={FadeOut.duration(160).reduceMotion(ReduceMotion.Never)}
            style={s.voice}
          >
            <View style={s.voiceTop}>
              <Text style={[s.voiceLabel, night && n.ink]} numberOfLines={2}>
                {item.label}
                {item.archived ? ' (non più in uso)' : ''}
              </Text>
              {off ? null : (
                <Animated.Text
                  key={scores[item.id]}
                  entering={FadeIn.duration(150).reduceMotion(ReduceMotion.Never)}
                  style={[s.voiceScore, night && n.ink]}
                >
                  {scores[item.id]}/{item.scaleMax}
                </Animated.Text>
              )}
            </View>
            {isNa ? <Text style={[s.voiceSub, night && n.ink3]}>{EVALUATION_NOT_APPLICABLE_LABEL}</Text> : null}
            {isNa && !editable ? null : (
              <View style={s.voiceStars}>
                <StarRating
                  value={value}
                  ghost={previous[item.id]?.score ?? null}
                  total={item.scaleMax}
                  size={starSizeForScale(item.scaleMax)}
                  onChange={
                    editable
                      ? (next) => {
                          if (locked) return;
                          setScores((prev) => {
                            const copy = { ...prev };
                            // Ritoccare la stella già scelta svuota il voto.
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
            {/* R2: da dove vengono le stelle chiare (solo se l'allievo ha già un livello). */}
            {!isNa && Object.keys(previous).length > 0 ? (
              <Text style={[s.voiceSub, night && n.ink3]} numberOfLines={1}>
                {previousCaption(previous[item.id], item.scaleMax, !!scores[item.id])}
              </Text>
            ) : null}
          </Animated.View>
        );
      })}
      {evalRows.length === 0 ? (
        <Text style={[s.voiceSub, night && n.ink3]}>Nessuna voce: questa guida non ha ancora un pagellino.</Text>
      ) : null}
    </>
  );

  const head = road
    ? { title: 'Pagellino', sub: data.road ? road.subtitle : null }
    : { title: guide ? guide.title : 'Dettagli guida', sub: guide?.subtitle ?? null };

  return (
    // IL form sheet v2 (testata vuota con la X, titolo nel contenuto) sia da
    // Road (solo pagellino) sia dalla home/note (presenza, pagamento,
    // pagellino, nota, tipo).
    <FormSheet
      testID={road ? 'road-pagellino-sheet' : 'lesson-details-sheet'}
      dirty={dirty}
      busy={saving}
      cta={
        // REG-830: niente da salvare = «Salva» attenuato e fermo.
        <DimWhen dim={!road && editable && nothingToSave && !saving}>
          <Button
            label={data.pagellinoOnly?.onDone ? 'Fatto' : 'Salva'}
            onPress={handleSave}
            disabled={!editable}
            busy={saving}
            testID={road ? 'pagellino-save' : 'lesson-details-save'}
          />
        </DimWhen>
      }
    >
      <Text style={[s.title, night && n.ink]} accessibilityRole="header">{head.title}</Text>
      {/* Da Road il sottotitolo dice di chi è il pagellino; dal foglio «Guida»
          sarebbe un doppione del contesto (niente sottotitoli, 12/12). */}
      {head.sub && !data.pagellinoOnly ? <Text style={[s.sub, night && n.ink3]}>{head.sub}</Text> : null}

      {road ? (
        <View style={s.voices}>
          {/* REG-801: pagellino per allievo, si passa da uno all'altro senza chiudere. */}
          {road.people && road.people.length > 1 && road.onPickPerson ? (
            <GroupWhoRow people={road.people} value={road.personId ?? null} onChange={road.onPickPerson} style={s.who} />
          ) : null}
          {/* Tutte le voci subito, ognuna con le sue stelle; si valutano solo
              quelle che si vuole (QA Road 27/10). Fuori solo dalle guide
              annullate senza voti. */}
          {evalItems.length > 0 && (isDetailsEditable || hasSavedScores) ? (
            <Animated.View layout={LAYOUT} entering={FadeIn.duration(260).reduceMotion(ReduceMotion.Never)}>
              {voices}
            </Animated.View>
          ) : null}
        </View>
      ) : (
        <>
          {/* Tutto ciò che sta sopra la nota si chiude mentre si scrive, così
              il foglio si accorcia e il campo resta sopra la tastiera. */}
          <Animated.View style={[s.collapsible, collapsibleStyle]} pointerEvents={notesFocused ? 'none' : 'auto'}>
            <View
              onLayout={(e) => {
                const h = e.nativeEvent.layout.height;
                if (h > 0) collapsibleH.value = h + COLLAPSE_ROOM_TOP + SHADOW_ROOM;
              }}
            >
              {roadRow ? (
                <RowCard
                  // Mai una MapView in un foglio: tracciato in SVG o icona Road.
                  thumb={trackRegion(roadRow.item.thumb) ? <RouteThumbStatic thumb={roadRow.item.thumb} size={V2_THUMB.row} /> : undefined}
                  icon={ROAD_ASSETS.road}
                  title="Percorso Road"
                  subtitle={[
                    `${formatKm(roadRow.item.distanceMeters)} km`,
                    `${Math.max(1, Math.round(roadRow.item.durationSec / 60))} min`,
                    `${roadRow.item.markerCount} ${roadRow.item.markerCount === 1 ? 'segnalazione' : 'segnalazioni'}`,
                  ].join(' · ')}
                  onPress={roadRow.onOpen}
                  style={s.roadCard}
                  testID="guide-road"
                />
              ) : null}

              {/* REG-828: il protagonista, l'unica card con la CTA nera. Cambia in
                  dissolvenza quando lo stato cambia. */}
              {hero ? (
                <Animated.View
                  key={`hero-${hero}`}
                  entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}
                  style={[s.hero, V2_SHADOW.card]}
                  testID={hero === 'pay' ? 'guide-payment' : 'guide-pagellino-hero'}
                >
                  <View style={s.heroTop}>
                    <View style={s.heroMain}>
                      <Text style={s.heroTitle} testID={hero === 'pay' ? 'guide-payment-state' : undefined}>
                        {hero === 'pay' ? 'Da pagare' : 'Pagellino da compilare'}
                      </Text>
                      {hero === 'pag' ? <Text style={s.heroSub}>{`${voicesLabel}, un tocco per voce`}</Text> : null}
                    </View>
                    <Icon3D source={hero === 'pay' ? VITA_ART.salvadanaio : VITA_ART.stella} size={ab(56)} />
                  </View>
                  {hero === 'pay' ? (
                    <Button label="Segna come pagata" onPress={() => setPayment('paid')} testID="guide-mark-paid" />
                  ) : (
                    <Button label="Compila il pagellino" onPress={openPagellino} testID="guide-pagellino-open" />
                  )}
                </Animated.View>
              ) : null}

              <ListSection flush first detail>
                {hero !== 'pag' ? pagellinoRow : null}
                {paymentRow}
                {exam ? (
                  <ListRow
                    key="esito"
                    icon="flag"
                    label="Esito"
                    subtitle={exam.label ?? 'Da registrare'}
                    subtitleTodo={!exam.label}
                    trailing={
                      exam.onRecord ? (
                        <Button
                          label={exam.label ? 'Cambia esito' : 'Registra esito'}
                          variant={exam.label ? 'secondary' : 'primary'}
                          size="small"
                          onPress={exam.onRecord}
                          testID="guide-exam-outcome"
                        />
                      ) : undefined
                    }
                  />
                ) : null}
                {showEsito ? (
                  <ListRow
                    key="presenza"
                    icon="personCheck"
                    label="Presenza"
                    // REG-830: chi l'ha segnata e quando, sempre.
                    subtitle={presence ? presenceBy ?? undefined : 'Da segnare'}
                    subtitleTodo={!presence}
                    trailing={
                      <PresenceSwitch value={presence} disabled={!editable || locked} onPick={pickPresence} testID="guide-presence" />
                    }
                    testID={presenceBy ? 'guide-presence-by' : undefined}
                  />
                ) : null}
              </ListSection>
            </View>
          </Animated.View>

          <Text style={s.sectionTitle}>Nota</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            onFocus={() => setNotesFocused(true)}
            onBlur={() => setNotesFocused(false)}
            placeholder="Aggiungi note operative o osservazioni."
            placeholderTextColor={V2.ink3}
            multiline
            editable={editable}
            inputAccessoryViewID={accessoryID}
            accessibilityLabel="Nota"
            style={s.note}
            testID="lesson-details-notes"
          />

          {showTypes ? (
            <View testID="guide-types">
              <Text style={s.sectionTitle}>Tipo di guida</Text>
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
  // Titolo nel contenuto, testata vuota con la X (design system v2, §2.6).
  empty: { backgroundColor: V2.bg, height: 1 },
  title: { ...V2_TYPE.title },
  sub: { ...V2_TYPE.callout, marginTop: ab(4) },
  who: { marginBottom: ab(8) },
  voices: { marginTop: ab(16) },
  // Si ritaglia per chiudersi in altezza; il margine interno (compensato)
  // lascia sfumare l'ombra delle card invece di tagliarla sul bordo.
  collapsible: {
    marginTop: ab(24) - COLLAPSE_ROOM_TOP,
    paddingTop: COLLAPSE_ROOM_TOP,
    overflow: 'hidden',
    marginHorizontal: -V2_GUTTER,
    paddingHorizontal: V2_GUTTER,
    marginBottom: -SHADOW_ROOM,
    paddingBottom: SHADOW_ROOM,
  },
  roadCard: { marginBottom: ab(16) },
  // REG-828: il protagonista — card bianca vera con ombra, titolo 18/600,
  // icona 3D e la CTA nera a tutta larghezza.
  hero: { backgroundColor: V2.bg, borderRadius: V2_RADIUS, padding: ab(16), marginBottom: ab(8) },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ab(12), marginBottom: ab(16) },
  heroMain: { flex: 1, minWidth: 0 },
  heroTitle: { ...V2_TYPE.headline },
  heroSub: { ...V2_TYPE.meta, marginTop: ab(2) },
  sectionTitle: { ...V2_TYPE.sectionTitle, marginTop: ab(32), marginBottom: ab(12) },
  // Campo di testo come quelli di Airbnb: filo grigio, raggio 12, testo 16 nero.
  note: {
    ...V2_TYPE.body,
    minHeight: ab(112),
    borderWidth: 1,
    borderColor: V2.lineStrong,
    borderRadius: V2_RADIUS_SMALL,
    paddingHorizontal: ab(16),
    paddingTop: ab(12),
    paddingBottom: ab(12),
    textAlignVertical: 'top',
  },
  // REG-828: casella 24, testo 17, voce alta 44 e tutta toccabile; griglia
  // a 2 colonne di pari larghezza.
  checks: { flexDirection: 'row', flexWrap: 'wrap' },
  check: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: ab(12), minHeight: 44, paddingRight: 8 },
  checkBox: {
    width: 24, height: 24, borderRadius: 6, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    borderWidth: 1.5, borderColor: V2.ink3,
  },
  checkFill: { ...StyleSheet.absoluteFillObject, backgroundColor: V2.ink, alignItems: 'center', justifyContent: 'center' },
  checkTx: { flexShrink: 1, ...V2_TYPE.body, fontSize: 17 },
  // Voci del pagellino: righe senza fili né card (v2).
  voice: { paddingVertical: ab(16) },
  voiceTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: ab(12) },
  voiceLabel: { ...V2_TYPE.rowTitle, flex: 1 },
  voiceScore: { ...V2_TYPE.body, lineHeight: 20, fontVariant: ['tabular-nums'] },
  voiceStars: { marginTop: ab(10) },
  voiceSub: { ...V2_TYPE.meta, marginTop: ab(6) },
});

const n = StyleSheet.create({
  card: { backgroundColor: SHEET_NIGHT.surface },
  ink: { color: SHEET_NIGHT.ink },
  ink3: { color: SHEET_NIGHT.ink3 },
});
