import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { useRouter, useSegments } from 'expo-router';

import { instanceLessonDetailsStore, lessonDetailsStore, lessonPagellinoStore, type LessonDetailsStore } from '../../../src/stores/lessonDetailsStore';
import { studentSheetHref, studentSheetStack } from '../../../src/utils/studentSheetRoute';
import { formatDay, formatShortDay, formatTime, formatTimeRange } from '../../../src/utils/date';
import { StarRating } from '../../../src/components/StarRating';
import { scoreWord } from '../../../src/utils/studentLessons';
import { isAnyExam } from '../../../src/utils/examKind';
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
import { Button, FormSheet, GrowIn, IconButton, InfoPair, ListRow, ListSection, RowCard, Segmented } from '../../../src/components/v2';
import { RoadPlanRow } from '../../../src/components/road/RoadPlanCard';
import { useCloseSheet } from '../../../src/components/SheetScaffold';
import { useRoadForAppointment } from '../../../src/road/roadAppointmentQuery';
import { openRoadPercorso } from '../../../src/road/openRoadPercorso';
import type { Router } from 'expo-router';
import { paymentHistoryStore } from '../../../src/stores/paymentHistoryStore';
import { lessonActionsStore, lessonNoteStore, lessonTypesStore, type LessonAction } from '../../../src/stores/guideSheetsStore';
import { rescheduleStore } from '../../../src/stores/rescheduleStore';
import { cancelFaultStore } from '../../../src/stores/cancelFaultStore';
import { V2, V2_THUMB, V2_TYPE, ab } from '../../../src/theme/v2';
import { V2_FONT } from '../../../src/theme/fonts';
import { GroupWhoRow } from '../../../src/components/road/GroupParts';
import { useEvaluationAutosave } from '../../../src/hooks/useEvaluationAutosave';
import type { PresenceValue } from '../../../src/components/PresenceSwitch';
import { trackRegion } from '../../../src/components/road/RoadTabParts';
import { RouteTile } from '../../../src/components/studentLesson/RouteThumb';
import { ROAD_ASSETS } from '../../../src/road/markerArt';
import { formatKm } from '../../../src/road/format';
import {
  canToggleLessonPayment,
  isCompanyManualMode,
  isLessonUnpaid,
  isPenaltyPaid,
} from '../../../src/utils/lessonPayments';
import { formatPaymentEventWhen, lastEventMatchesState } from '../../../src/utils/paymentHistory';
import { SOFT_LAYOUT } from '../../../src/utils/motion';
import { SHEET_NIGHT, useSheetNight } from '../../../src/theme/night';

/**
 * Transizione di posizione condivisa da tutto il blocco pagellino: quando una
 * voce entra o esce, le altre card (e il bottone sotto) scivolano al loro posto
 * senza rimbalzo invece di saltarci.
 */
const LAYOUT = SOFT_LAYOUT;
/**
 * Pagellino da Road (tavola 7c approvata, misurata a schermo alla stessa scala): glifo 28, bersagli 44 con 4 d'aria,
 * per ogni scala; la fila rientra di 5 (`voiceStarsRoad`) perché la prima stella cada dove sta nella tavola.
 */
const ROAD_STAR_SIZE = 28;
const ROAD_STAR_GAP = 4;

/** Firma stabile di un pagellino, per confrontare "prima" e "dopo". */
const evalKeyOf = (
  rows: ReadonlyArray<{ itemId: string; score: number | null; notApplicable?: boolean }>,
): string =>
  rows
    .map((r) => `${r.itemId}:${r.notApplicable ? 'na' : r.score ?? ''}`)
    .sort()
    .join('|');

/** «Chiara M.»: nella riga Presenza, accanto al selettore, il nome sta su una riga. */
function shortName(full: string) {
  const parts = full.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1].charAt(0)}.` : full.trim();
}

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

/**
 * Agenda (v2, 13/12/2026): il percorso Road della guida come riga-card
 * (miniatura del tracciato in SVG, km, minuti, segnalazioni), come nella
 * scheda allievo. Compare solo con una sessione chiusa; i dati arrivano dalla
 * cache (l'Agenda li chiede al tocco del blocco).
 */
function AgendaRoadRow({ router, appointmentId, startsAt, enabled }: { router: Router; appointmentId: string; startsAt: string; enabled: boolean }) {
  const { data: detail } = useRoadForAppointment(appointmentId, startsAt, enabled);
  if (!detail || detail.status === 'active') return null;
  const thumb = (detail.track ?? []).map(([lat, lng]) => [lat, lng] as [number, number]);
  const n = detail.markers?.length ?? 0;
  return (
    <RowCard
      thumb={trackRegion(thumb) ? <RouteTile track={thumb} size={V2_THUMB.row} /> : undefined}
      icon={ROAD_ASSETS.road}
      title="Percorso Road"
      subtitle={[
        `${formatKm(detail.distanceMeters)} km`,
        `${Math.max(1, Math.round(detail.durationSec / 60))} min`,
        `${n} ${n === 1 ? 'segnalazione' : 'segnalazioni'}`,
      ].join(' · ')}
      onPress={() => openRoadPercorso(router, 'home', appointmentId, detail)}
      style={{ marginTop: ab(16) }}
      testID="guide-road"
    />
  );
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
export function LessonDetailsSheet({ store: shared }: { store: LessonDetailsStore }) {
  // La copia di questo foglio: un'altra guida aperta sopra non la tocca.
  const [store] = useState(() => instanceLessonDetailsStore(shared));
  const data = useSyncExternalStore(store.subscribe, store.get);
  // Clear on dismiss: il prossimo opener ri-seeda comunque prima del push.
  useEffect(() => {
    return () => {
      // Agenda: il foglio si è chiuso, l'Agenda smette di seguire la guida.
      store.get()?.guide?.agenda?.onClosed?.();
      store.clear();
      store.dispose();
    };
  }, [store]);
  // Pagellino di gruppo di Road: cambiare allievo non rimonta il foglio (fluidità; i voti del nuovo arrivano da
  // `lesson.id`, l'autosalvataggio aspetta `evalLoadedFor`). Le altre guide restano col loro `key`.
  const groupKey = data?.road?.onPickPerson ? 'road-group' : null;
  return <ManageLessonDetails key={groupKey ?? data?.lesson?.id ?? 'none'} store={store} />;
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
  // Chiusure dopo un salvataggio riuscito: `dirty` spento prima di chiudere.
  const [closing, close] = useCloseSheet();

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
  // Id del posto i cui voti sono nel foglio (piano 020 fase 7): nel pagellino di
  // gruppo di Road si cambia allievo senza chiudere, e finché i voti del nuovo
  // non arrivano l'autosalvataggio resta spento (niente voti sul posto sbagliato).
  const [evalLoadedFor, setEvalLoadedFor] = useState<string | null>(null);
  /** Piano 020 fase 7c: firma dei voti all'apertura (di quel posto). Da Road «Salva» resta spento finché non cambia
   *  un voto, anche se nel frattempo l'autosalvataggio li ha già scritti. */
  const [openedEvalKey, setOpenedEvalKey] = useState<string | null>(null);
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
        const loadedKey = evalKeyOf(
          rows.map((sc) => ({
            itemId: sc.itemId,
            score: sc.score ?? null,
            notApplicable: sc.notApplicable === true,
          })),
        );
        setSavedEvalKey(loadedKey);
        setOpenedEvalKey(loadedKey);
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
        setEvalLoadedFor(id);
      } catch {
        // Il pagellino non deve impedire di salvare tipo/voto/note: se la
        // chiamata fallisce la sezione semplicemente non compare.
      }
    })();
    return () => {
      alive = false;
    };
  }, [lesson?.id, fromRoad, store]);

  // Si riparte dai valori del server solo quando QUELLI cambiano: un cambio
  // d'istruttore, luogo o veicolo dall'Agenda rilegge la guida e non deve
  // buttare via presenza, tipo e nota ancora in attesa del «Salva».
  const serverKey = lesson
    ? `${lesson.id}|${lesson.status ?? ''}|${lesson.notes ?? ''}|${resolveInitialLessonTypes(lesson).join(',')}`
    : '';
  useEffect(() => {
    if (!lesson) return;
    setTypes(resolveInitialLessonTypes(lesson));
    setNotes(lesson.notes ?? '');
    setEsito(outcomeFromStatus(lesson.status));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverKey]);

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
  const evalAutosave = !!lesson && !!data?.isDetailsEditable && evalLoadedFor === lesson.id && !saving && fromRoad;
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
  /** Aperto da Road (non dal foglio «Guida»): testata v2 e misure della tavola 7c del piano 020. */
  const fromRoadSheet = !!data.road;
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
    lessonTypeLc !== 'group_lesson' && !isAnyExam(lessonTypeLc) && !lesson.groupLessonId && !isMotoLesson;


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
      close();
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
      close();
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
    if (ok) close();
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

  // ── REG-825: foglio «Guida» ──────────────────────────────────────────────
  const guide = road ? null : data.guide ?? null;
  const nothingToSave = !dirty && currentEvalKey === savedEvalKey;
  const presence: PresenceValue | null = esito === 'checked_in' ? 'present' : esito === 'no_show' ? 'absent' : null;
  const presenceBy =
    esito === outcomeFromStatus(lesson.status) && lesson.outcomeBy?.name && lesson.outcomeAt
      ? `${shortName(lesson.outcomeBy.name)} · ${formatPaymentEventWhen(lesson.outcomeAt).day}`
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

  // ── v2, proposta A (12/12/2026): il dettaglio di una prenotazione Airbnb ──
  // In alto il giorno («Mer 4 nov»), sotto orario e durata, poi la riga di
  // stato con in nero solo ciò che è da fare. Poi il riquadro grigio a due
  // colonne (Istruttore / Veicolo), la card Road e righe di dettaglio che
  // aprono ognuna il suo foglio. «Salva» compare solo alla prima modifica.
  const payTodo = showPayment && unpaid && canPay;
  // Il pagellino si compila a guida iniziata: prima non è «da fare».
  const lessonStarted = new Date(lesson.startsAt).getTime() <= Date.now();
  const pagTodo = hasPagellino && editable && ratedCount === 0 && lessonStarted;
  const ratedScores = evalRows.map((item) => scores[item.id]).filter((v): v is number => v != null);
  const scaleMax = Math.max(5, ...evalRows.map((item) => item.scaleMax ?? 5));
  const average = ratedScores.length ? ratedScores.reduce((a, b) => a + b, 0) / ratedScores.length : null;
  const voicesLabel = `${evalRows.length} ${evalRows.length === 1 ? 'voce' : 'voci'}`;
  const stack = studentSheetStack(segments);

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
    router.push(studentSheetHref(stack, 'lesson-pagellino') as never);
  };

  const avgText = average != null
    ? `${average.toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}/${scaleMax}`
    : null;

  // Pagamento: stato, comando e storico nel foglio «Pagamento».
  const payStatus = unpaid
    ? 'Da pagare'
    : covered ? 'A credito'
    : payPending === 'paid' ? 'Pagata oggi'
    : lastPayWhen ? `Pagata il ${lastPayWhen.day}`
    : 'Pagata';
  const openPayment = () => {
    if (locked) return;
    paymentHistoryStore.set({
      events: payEvents,
      status: payStatus,
      statusSub: payPending ? 'Si salva con «Salva»' : lastPay?.actorName ? `Segnata da ${lastPay.actorName}` : null,
      action: !canPay || covered
        ? null
        : unpaid
          ? { label: 'Segna come pagata', primary: true, onPress: () => setPayment('paid') }
          : { label: 'Segna da pagare', primary: false, onPress: () => setPayment('unpaid') },
    });
    router.push(studentSheetHref(stack, 'lesson-payment-history') as never);
  };

  const typeLabels = types
    .map((v) => LESSON_TYPE_OPTIONS.find((o) => o.value === v)?.label ?? null)
    .filter(Boolean)
    .join(' · ');
  const openTypes = () => {
    if (locked) return;
    lessonTypesStore.set({
      options: LESSON_TYPE_OPTIONS,
      value: types,
      editable,
      onDone: (next) => setTypes(next),
    });
    router.push(studentSheetHref(stack, 'lesson-types') as never);
  };
  const openNote = () => {
    if (locked) return;
    lessonNoteStore.set({ value: notes, editable, onDone: (next) => setNotes(next) });
    router.push(studentSheetHref(stack, 'lesson-note') as never);
  };

  // ── Altre azioni (sposta, elimina): stesse regole dell'agenda ────────────
  const statusLc = (lesson.status ?? '').trim().toLowerCase();
  const startMs = new Date(lesson.startsAt).getTime();
  const future = startMs > Date.now();
  const actionList: LessonAction[] = [];
  if (guide?.actions && statusLc !== 'cancelled') {
    if (['scheduled', 'confirmed', 'proposal'].includes(statusLc) && future) actionList.push({ key: 'sposta', label: 'Sposta guida' });
    for (const x of guide.agenda?.extraActions ?? []) actionList.push({ key: x.key, label: x.label });
    actionList.push({ key: 'elimina', label: 'Elimina guida', danger: true });
  }
  const needsFault = (() => {
    const tl = lessonTypeLc;
    if (isAnyExam(tl) || tl === 'group_lesson' || lesson.groupLessonId) return false;
    if (statusLc !== 'scheduled' && statusLc !== 'confirmed') return false;
    if (!future || !lesson.penaltyCutoffAt) return false;
    return Date.now() > new Date(lesson.penaltyCutoffAt).getTime();
  })();
  const studentFull = `${lesson.student?.firstName ?? ''} ${lesson.student?.lastName ?? ''}`.trim() || 'L’allievo';
  const runAction = (key: string) => {
    if (key === 'sposta') {
      rescheduleStore.set({
        lesson,
        onSuccess: () => {
          void guide?.onChanged?.();
          // Il foglio «Guida» mostrerebbe l'orario vecchio: si chiude anche lui.
          setTimeout(() => router.back(), 350);
        },
        onError: () => undefined,
      });
      router.push(studentSheetHref(stack, 'reschedule-lesson') as never);
      return;
    }
    const extra = guide?.agenda?.extraActions?.find((x) => x.key === key);
    if (extra) {
      extra.run();
      return;
    }
    if (key !== 'elimina') return;
    if (needsFault) {
      const mins = Math.max(0, Math.round((startMs - Date.now()) / 60000));
      const h = Math.floor(mins / 60);
      cancelFaultStore.set({
        studentName: studentFull,
        whenLabel: `${formatDay(lesson.startsAt)} · ${formatTime(lesson.startsAt)}`,
        countdownLabel: h > 0 ? (mins % 60 ? `${h}h ${mins % 60}min` : `${h}h`) : `${mins} min`,
        countdownMinutes: mins,
        coverage: lesson.creditApplied ? 'credit' : lesson.paymentRequired ? 'money' : 'none',
        onPick: (fault) => {
          void (async () => {
            try {
              await regloApi.annulAppointment(lesson.id, fault);
            } catch (e) {
              Alert.alert('Non è andata', e instanceof Error ? e.message : 'Riprova tra un attimo.');
            }
            void guide?.onChanged?.();
          })();
        },
      });
      router.push(studentSheetHref(stack, 'cancel-fault') as never);
      return;
    }
    Alert.alert(
      'Elimina definitivamente',
      'Sei sicuro di voler eliminare definitivamente questa guida? All’allievo verrà restituito il credito.',
      [
        { text: 'Annulla', style: 'cancel' },
        {
          text: 'Elimina',
          style: 'destructive',
          onPress: async () => {
            setSaving(true);
            try {
              await regloApi.permanentlyCancelAppointment(lesson.id);
              void guide?.onChanged?.();
              close();
            } catch (e) {
              setSaving(false);
              // La cancellazione spesso passa anche se la chiamata scade: chi ha aperto rilegge.
              void guide?.onChanged?.();
              Alert.alert('Non è andata', e instanceof Error ? e.message : 'Riprova tra un attimo.');
            }
          },
        },
      ],
    );
  };
  const openActions = () => {
    if (locked) return;
    lessonActionsStore.set({ title: 'Altre azioni', actions: actionList, onPick: runAction });
    router.push(studentSheetHref(stack, 'lesson-actions') as never);
  };

  const roadRow = guide?.road ?? null;
  const exam = guide?.exam ?? null;
  const agenda = guide?.agenda ?? null;
  const phone = agenda?.student.phone?.trim() || null;
  const actionsSub = (() => {
    const words = actionList.map((a) => (a.key === 'sposta' ? 'sposta' : a.key === 'elimina' ? 'elimina' : a.label.split(' ')[0].toLowerCase()));
    const head = words.slice(0, -1).join(', ');
    const text = words.length > 1 ? `${head} o ${words[words.length - 1]}` : words[0] ?? '';
    return `${text.charAt(0).toUpperCase()}${text.slice(1)} la guida`;
  })();

  // Riga di stato: lo stato della guida in grigio, in nero solo ciò che è da fare.
  const endMs = lesson.endsAt ? new Date(lesson.endsAt).getTime() : startMs + 30 * 60000;
  const stateWord =
    statusLc === 'cancelled' ? 'Annullata'
      : esito === 'checked_in' ? 'Fatta'
      : esito === 'no_show' ? 'Assente'
      : future ? 'In programma'
      : Date.now() < endMs ? 'In corso'
      : 'Finita';
  // «Obbligatoria»: solo il flag del server (REG-838), sulle guide ancora da fare.
  const stateWithFlag = lesson.mandatoryLesson && statusLc !== 'cancelled' && !esito ? `${stateWord} · Obbligatoria` : stateWord;
  const todos = [
    showEsito && !presence && editable ? 'presenza da segnare' : null,
    payTodo ? 'da pagare' : null,
    exam && !exam.label && exam.onRecord ? 'esito da registrare' : null,
    pagTodo ? 'pagellino da compilare' : null,
  ].filter((x): x is string => !!x);

  const vehicleName = [lesson.vehicle?.name, ...(lesson.extraMotoVehicles ?? []).map((v) => v.name), lesson.followVehicle?.name]
    .filter(Boolean)
    .join(' + ');

  // Una volta sola, sotto il titolo: cosa sono le stelle chiare (e la data, se è la stessa per tutte le voci).
  const prevDates = [...new Set(Object.values(previous).map((p) => evaluationLevelDate(p.startsAt)))];
  const previousLine = editable && prevDates.length
    ? prevDates.length === 1 ? `In chiaro l'ultimo voto, ${prevDates[0] === 'oggi' || prevDates[0] === 'ieri' ? `di ${prevDates[0]}` : `del ${prevDates[0]}`}` : "In chiaro l'ultimo voto di ogni voce"
    : null;

  /** Le voci del pagellino (da Road e dal foglio «Pagellino»): righe senza card, stelle nere. */
  const voices = (
    <>
      {evalRows.map((item) => {
        const value = scores[item.id] ?? 0;
        const isNa = legacyNa[item.id] === true;
        const off = isNa || !scores[item.id];
        return (
          <Animated.View
            key={item.id}
            layout={LAYOUT}
            entering={road ? FadeInDown.duration(240).easing(Easing.out(Easing.cubic)).reduceMotion(ReduceMotion.Never) : undefined}
            exiting={FadeOut.duration(160).reduceMotion(ReduceMotion.Never)}
            style={fromRoadSheet ? s.voiceRoad : s.voice}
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
              <View style={fromRoadSheet ? s.voiceStarsRoad : s.voiceStars}>
                <StarRating
                  value={value}
                  ghost={previous[item.id]?.score ?? null}
                  total={item.scaleMax}
                  // Tavola 7c (Road): misure di `ROAD_STAR_SIZE`/`ROAD_STAR_GAP`, prese dall'anteprima approvata.
                  size={fromRoadSheet ? ROAD_STAR_SIZE : starSizeForScale(item.scaleMax)}
                  gap={fromRoadSheet ? ROAD_STAR_GAP : undefined}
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
                {/* Piano 011: la parola del voto sotto le stelle, come «Molto facile» di Airbnb. */}
                {!off ? (
                  <Animated.Text
                    key={`w${value}`}
                    entering={FadeIn.duration(150).reduceMotion(ReduceMotion.Never)}
                    style={[s.voiceWord, night && n.ink]}
                  >
                    {scoreWord(value, item.scaleMax)}
                  </Animated.Text>
                ) : null}
              </View>
            )}
            {/* Piano 011: niente «Ultimo voto …» ripetuto su ogni voce (lo dicono le stelle chiare, e la frase
                sta una volta sotto il titolo); resta solo «Prima 4/5» quando il voto di oggi è diverso. */}
            {!isNa && previous[item.id] && scores[item.id] && previous[item.id].score !== scores[item.id] ? (
              <Text style={[s.voiceSub, night && n.ink3]} numberOfLines={1}>
                {`Prima ${previous[item.id].score}/${item.scaleMax}`}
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

  // Il foglio «Guida» mostra «Salva» solo quando c'è qualcosa da salvare.
  const showCta = road ? true : editable && (!nothingToSave || saving);
  // Piano 020 fase 7c (tavola approvata da Tiziano il 18/12/2026): da Road testata v2 col titolo centrato
  // («Pagellino»), niente titolo grande né sottotitolo, e «Salva» spento finché non cambi un voto (REG-830).
  const roadUnchanged = fromRoadSheet && !saving && (openedEvalKey === null || currentEvalKey === openedEvalKey);
  // Agenda: senza niente da salvare, in fondo «Avvia con Road» se è la guida che Road può avviare ora.
  const startRoad = !showCta && !road ? agenda?.onStartRoad ?? null : null;


  return (
    <FormSheet
      title={fromRoadSheet ? 'Pagellino' : undefined}
      testID={road ? 'road-pagellino-sheet' : 'lesson-details-sheet'}
      dirty={dirty && !closing}
      busy={saving}
      cta={
        startRoad ? (
          <Button label="Avvia con Road" onPress={startRoad} testID="manage-lesson-road" />
        ) : showCta ? (
          <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}>
            <Button
              label={data.pagellinoOnly?.onDone ? 'Fatto' : 'Salva'}
              onPress={handleSave}
              disabled={!editable || roadUnchanged}
              busy={saving}
              testID={road ? 'pagellino-save' : 'lesson-details-save'}
            />
          </Animated.View>
        ) : undefined
      }
    >
      {road ? (
        <>
          {fromRoadSheet ? null : (
            <Text style={[s.title, night && n.ink]} accessibilityRole="header">{data.pagellinoOnly?.title ?? 'Pagellino'}</Text>
          )}
          {/* Guida singola da Road: senza i volti in testa, il grigio dice di chi è il pagellino. */}
          {fromRoadSheet && !(road.people && road.people.length > 1) ? (
            <Text style={[s.subTop, night && n.ink3]}>{road.subtitle}</Text>
          ) : null}
          {previousLine ? <Text style={[fromRoadSheet ? s.subTop : s.sub, night && n.ink3]}>{previousLine}</Text> : null}
          <View style={fromRoadSheet ? s.voicesRoad : s.voices}>
            {/* REG-801: pagellino per allievo, si passa da uno all'altro senza chiudere. */}
            {road.people && road.people.length > 1 && road.onPickPerson ? (
              <GroupWhoRow
                people={road.people}
                value={road.personId ?? null}
                onChange={road.onPickPerson}
                style={fromRoadSheet ? s.whoRoad : s.who}
                faceSize={fromRoadSheet ? 56 : undefined}
              />
            ) : null}
            {evalItems.length > 0 && (isDetailsEditable || hasSavedScores) ? (
              <Animated.View layout={LAYOUT} entering={FadeIn.duration(260).reduceMotion(ReduceMotion.Never)}>
                {voices}
              </Animated.View>
            ) : null}
          </View>
        </>
      ) : (
        <>
          {/* Testa come «Kira Suites Hotel Milano / Double room»: 25/600 + 16 grigio. */}
          <Text style={s.title} accessibilityRole="header" testID="guide-title">
            {guide?.title ?? formatShortDay(lesson.startsAt)}
          </Text>
          <Text style={s.sub}>{guide ? guide.subtitle : formatTimeRange(lesson.startsAt, lesson.endsAt)}</Text>
          <Text style={s.state} testID="guide-state">
            {stateWithFlag}
            {todos.map((t) => (
              <Text key={t}>
                {' · '}
                <Text style={s.stateTodo}>{t}</Text>
              </Text>
            ))}
          </Text>

          <InfoPair
            style={s.pair}
            left={{
              title: 'Istruttore',
              value: lesson.instructor?.name ?? 'Da assegnare',
              empty: !lesson.instructor?.name,
              onPress: agenda?.onPickInstructor ?? null,
              testID: 'manage-lesson-instructor',
            }}
            right={{
              title: 'Veicolo',
              value: vehicleName || 'Da assegnare',
              empty: !vehicleName,
              onPress: agenda?.onPickVehicle ?? null,
              testID: 'manage-lesson-vehicle',
            }}
            testID="guide-pair"
          />

          {/* Agenda: il giro della guida che Road può avviare adesso (tocco = «Il giro»). */}
          {agenda?.roadPlan ? (
            <RoadPlanRow
              look="v2"
              appointmentId={agenda.roadPlan.appointmentId}
              studentId={agenda.roadPlan.studentId}
              studentName={agenda.roadPlan.studentName}
              durationMin={agenda.roadPlan.durationMin}
              style={s.roadCard}
              testID="manage-lesson-plan"
            />
          ) : null}

          {!roadRow && agenda && !agenda.roadPlan && !isAnyExam(lessonTypeLc) && !lesson.groupLessonId ? (
            <AgendaRoadRow router={router} appointmentId={lesson.id} startsAt={lesson.startsAt} enabled={agenda.roadEnabled} />
          ) : null}

          {roadRow ? (
            <RowCard
              // Mai una MapView in un foglio: tracciato in SVG o icona Road.
              thumb={trackRegion(roadRow.item.thumb) ? <RouteTile track={roadRow.item.thumb} size={V2_THUMB.row} /> : undefined}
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

          <ListSection flush first detail style={s.rows}>
            {agenda ? (
              <ListRow
                key="allievo"
                icon="person"
                label={agenda.student.name}
                subtitle={phone ?? undefined}
                onPress={agenda.onOpenStudent}
                trailing={
                  phone ? (
                    <View style={s.contacts}>
                      <IconButton icon="call-outline" label="Chiama" onPress={() => void Linking.openURL(`tel:${phone}`)} testID="manage-lesson-call" />
                      <IconButton
                        icon="logo-whatsapp"
                        label="Scrivi su WhatsApp"
                        onPress={() => void Linking.openURL(`https://wa.me/${phone.replace(/[^0-9]/g, '')}`)}
                        testID="manage-lesson-whatsapp"
                      />
                    </View>
                  ) : undefined
                }
                testID="manage-lesson-student"
              />
            ) : null}
            {agenda ? (
              <ListRow
                key="luogo"
                icon="pin"
                label="Luogo"
                subtitle={agenda.location.address ? `${agenda.location.name} · ${agenda.location.address}` : agenda.location.name}
                chevron={!!agenda.location.onPick}
                onPress={agenda.location.onPick ?? undefined}
                testID="manage-lesson-location"
              />
            ) : null}
            {agenda?.time ? (
              <ListRow
                key="ora"
                icon="clock"
                label="Ora"
                subtitle={agenda.time.label}
                chevron={!!agenda.time.onPick}
                onPress={agenda.time.onPick ?? undefined}
                testID="manage-lesson-time"
              />
            ) : null}
            {agenda ? (
              <ListRow
                key="durata"
                icon={agenda.time ? 'sliders' : 'clock'}
                label="Durata"
                subtitle={agenda.duration.label}
                chevron={!!agenda.duration.onPick}
                onPress={agenda.duration.onPick ?? undefined}
                testID="manage-lesson-duration"
              />
            ) : null}
            {agenda?.motoType ? (
              <ListRow key="moto" icon="flag" label="Tipo guida moto" subtitle={`${agenda.motoType.label} · ${agenda.motoType.hint}`} testID="manage-lesson-moto-type" />
            ) : null}
            {showEsito ? (
              <ListRow
                key="presenza"
                icon="personCheck"
                label="Presenza"
                // REG-830: chi l'ha segnata e quando, sempre.
                subtitle={presence ? presenceBy ?? (presence === 'present' ? 'Presente' : 'Assente') : 'Da segnare'}
                subtitleTodo={!presence}
                trailing={
                  editable ? (
                    <View style={s.seg}>
                      <Segmented
                        options={[
                          { value: 'present', label: 'Presente', testID: 'guide-presence-present' },
                          { value: 'absent', label: 'Assente', testID: 'guide-presence-absent' },
                        ]}
                        value={presence}
                        onChange={(v) => pickPresence(v as PresenceValue)}
                        testID="guide-presence"
                      />
                    </View>
                  ) : undefined
                }
                testID={presenceBy ? 'guide-presence-by' : undefined}
              />
            ) : null}
            {showPayment ? (
              <ListRow
                key="payment"
                icon="wallet"
                label="Pagamento"
                subtitle={payStatus}
                subtitleTodo={unpaid}
                chevron
                onPress={openPayment}
                testID="guide-payment"
              />
            ) : null}
            {/* Piano 022 C: le voci del pagellino arrivano dopo l'apertura; la riga apre il suo spazio con GrowIn
                (dissolvenza, chi sta sotto scende con lei), mai di colpo. */}
            <GrowIn key="pagellino" show={hasPagellino}>
              <ListRow
                icon="chart"
                label="Pagellino"
                subtitle={
                  ratedCount === 0
                    ? editable && lessonStarted ? 'Da compilare' : editable ? 'Dopo la guida' : voicesLabel
                    : `${ratedCount} ${ratedCount === 1 ? 'voce valutata' : 'voci valutate'}`
                }
                subtitleTodo={pagTodo}
                aside={avgText}
                chevron
                onPress={openPagellino}
                testID="guide-pagellino-row"
              />
            </GrowIn>
            {exam ? (
              <ListRow
                key="esito"
                icon="flag"
                label="Esito"
                subtitle={exam.label ?? 'Da registrare'}
                subtitleTodo={!exam.label}
                chevron={!!exam.onRecord}
                onPress={exam.onRecord ?? undefined}
                testID="guide-exam-outcome"
              />
            ) : null}
            {showTypes ? (
              <ListRow
                key="tipo"
                icon="car"
                label="Tipo di guida"
                subtitle={typeLabels || 'Da scegliere'}
                chevron
                onPress={openTypes}
                testID="guide-types"
              />
            ) : null}
            <ListRow
              key="nota"
              icon="pencil"
              label="Nota"
              subtitle={notes.trim() ? notes.trim() : editable ? 'Aggiungi una nota' : 'Nessuna nota'}
              chevron={editable || !!notes.trim()}
              onPress={editable || notes.trim() ? openNote : undefined}
              testID="guide-note"
            />
            {actionList.length ? (
              <ListRow
                key="azioni"
                icon="calendar"
                label="Altre azioni"
                subtitle={actionsSub}
                chevron
                onPress={openActions}
                testID="guide-actions"
              />
            ) : null}
          </ListSection>
        </>
      )}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: V2.bg, height: 1 },
  // Testa misurata sulla prenotazione Airbnb (set 4): titolo 25/600, riga 16 grigia a 4.
  title: { ...V2_TYPE.title },
  sub: { ...V2_TYPE.callout, marginTop: ab(4) },
  state: { ...V2_TYPE.callout, marginTop: ab(12) },
  // Ciò che c'è da fare in nero, a peso REGOLARE (semibold solo nei titoli, 13/12).
  stateTodo: { color: V2.ink },
  pair: { marginTop: ab(24) },
  roadCard: { marginTop: ab(16) },
  rows: { marginTop: ab(12) },
  seg: { width: ab(164), marginTop: -ab(2) },
  contacts: { flexDirection: 'row', gap: ab(8) },
  who: { marginBottom: ab(8) },
  voices: { marginTop: ab(16) },
  // Da Road (piano 020 fase 7c): sotto la testata v2, volti subito in cima; il grigio eventuale sta sopra.
  subTop: { ...V2_TYPE.callout, marginBottom: ab(12) },
  voicesRoad: { marginTop: ab(4) },
  whoRoad: { gap: 20, marginBottom: ab(4) },
  // Voci del pagellino: righe senza fili né card (v2).
  voice: { paddingVertical: ab(16) },
  voiceTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: ab(12) },
  voiceLabel: { ...V2_TYPE.rowTitle, flex: 1 },
  voiceScore: { ...V2_TYPE.body, lineHeight: 20, fontVariant: ['tabular-nums'] },
  voiceStars: { marginTop: ab(10) },
  // Tavola 7c (Road): passo delle voci ~82 come l'anteprima. Il bersaglio della stella resta 44 (7 sopra e sotto
  // il glifo): 3 + 7 = 10 fra etichetta e stelle, niente aria in fondo oltre ai 7 del bersaglio.
  voiceRoad: { paddingTop: 14, paddingBottom: 0 },
  voiceStarsRoad: { marginTop: 3, marginLeft: -5 },
  voiceSub: { ...V2_TYPE.meta, marginTop: ab(6) },
  voiceWord: { ...V2_TYPE.meta, color: V2.ink, marginTop: ab(8) },
});

const n = StyleSheet.create({
  ink: { color: SHEET_NIGHT.ink },
  ink3: { color: SHEET_NIGHT.ink3 },
});
