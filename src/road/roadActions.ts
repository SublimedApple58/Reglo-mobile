import { Alert, AppState, Linking, Platform } from 'react-native';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { regloApi } from '../services/regloApi';
import { RegloApiError } from '../services/apiClient';
import type {
  RoadDetail,
  RoadFreeStartInput,
  RoadGroupAttendance,
  RoadGroupStartInput,
  RoadHotspotOutcome,
  RoadLesson,
  RoadPlan,
  RoadSessionWithLesson,
  RoadStudentHotspot,
  UpdateRoadMarkerInput,
} from '../types/regloApi';
import { loadQueue, roadQueue } from './queue';
import { extentPref } from './extentPref';
import { roadStore, lessonStudentName } from './roadStore';
import { roadUploader } from './uploader';
import { forgetRoadGuide, loadRoadGuide } from './roadGuide';
import { isRoadTrackingActive, setRoadAutoEndHandler, startRoadTracking, stopRoadTracking } from './tracking';
import { formatHm, formatRange, haversineMeters, makeClientId } from './format';
import { autoSummary, endCardSnooze, roadAutoEndMs } from './autoEnd';
import { notifyRoadAutoEnded } from './autoEndNotice';
import { fixHistory } from './fixHistory';
import { ROAD_UNDO_SECONDS, roadFreeStarted } from './freeStartStore';
import { roadAlertStyle } from './night';
import { cacheRoadEvaluation, isOfflineError } from './offlineLesson';

/**
 * REG-638 Reglo Road — azioni (entrata, ripresa, segnalazioni, fine guida).
 * Le schermate chiamano solo queste funzioni: tracking, code e stato restano
 * dietro le quinte.
 */

const PRIVACY_KEY = 'reglo.road.privacySeen.v1';
const DISMISSED_KEY = 'reglo.road.dismissedInvites.v1';

// ─── preferenze del dispositivo ─────────────────────────────────────────────

export async function hasSeenRoadPrivacy(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(PRIVACY_KEY)) === '1';
  } catch {
    return false;
  }
}

export async function markRoadPrivacySeen() {
  try {
    await AsyncStorage.setItem(PRIVACY_KEY, '1');
  } catch {
    // ignorato: al peggio l'informativa ricompare
  }
}

async function readDismissed(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(DISMISSED_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export async function isInviteDismissed(appointmentId: string): Promise<boolean> {
  return (await readDismissed()).includes(appointmentId);
}

/** «Non ora»: l'invito non torna per questa guida. */
export async function dismissInvite(appointmentId: string) {
  const list = await readDismissed();
  if (list.includes(appointmentId)) return;
  try {
    await AsyncStorage.setItem(DISMISSED_KEY, JSON.stringify([...list, appointmentId].slice(-30)));
  } catch {
    // ignorato
  }
}

// ─── permesso posizione ─────────────────────────────────────────────────────

function alertPermissionDenied() {
  Alert.alert(
    'Posizione non attiva',
    'Senza la posizione Road non può registrare il percorso. Puoi attivarla in Impostazioni › Reglo › Posizione › «Mentre usi l\'app».',
    [
      { text: 'Annulla', style: 'cancel' },
      { text: 'Apri Impostazioni', onPress: () => Linking.openSettings().catch(() => undefined) },
    ],
  );
}

/**
 * REG-692: con la posizione approssimativa i fix arrivano con un'incertezza di
 * chilometri, il tracking li scarta tutti (soglia 50 m) e la guida si chiude a
 * 0 km. Meglio fermarsi prima e dire cosa fare.
 */
const APPROX_ACCURACY_M = 1000;
const APPROX_PROBE_MS = 2500;

function alertApproximateLocation() {
  Alert.alert(
    'Serve la posizione esatta',
    Platform.OS === 'ios'
      ? 'Con la posizione approssimativa Road non registra il percorso. Attiva Impostazioni › Reglo › Posizione › «Posizione esatta».'
      : 'Con la posizione approssimativa Road non registra il percorso. Attiva Impostazioni › App › Reglo › Autorizzazioni › Posizione › «Usa posizione esatta».',
    [
      { text: 'Annulla', style: 'cancel' },
      { text: 'Apri Impostazioni', onPress: () => Linking.openSettings().catch(() => undefined) },
    ],
  );
}

/**
 * Android lo dice il permesso (coarse). iOS non lo espone a expo-location: un
 * fix approssimativo arriva subito con un'incertezza ≥ 1 km, quello esatto
 * no. Se il fix non arriva in tempo (garage, galleria) si lascia partire:
 * meglio non bloccare per un dubbio.
 */
async function isApproximateLocation(perm: Location.LocationPermissionResponse): Promise<boolean> {
  if (Platform.OS === 'android') return perm.android?.accuracy === 'coarse';
  try {
    // l'ultimo fix recente risponde subito: niente attesa al tocco
    const fix =
      (await Location.getLastKnownPositionAsync({ maxAge: 60_000 })) ??
      (await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), APPROX_PROBE_MS)),
      ]));
    const acc = fix?.coords.accuracy;
    return typeof acc === 'number' && acc >= APPROX_ACCURACY_M;
  } catch {
    return false;
  }
}

async function ensurePreciseLocation(perm: Location.LocationPermissionResponse): Promise<boolean> {
  if (!(await isApproximateLocation(perm))) return true;
  alertApproximateLocation();
  return false;
}

/** Solo «Mentre usi l'app»: il permesso "Sempre" non serve. */
export async function ensureRoadLocationPermission(): Promise<boolean> {
  try {
    const enabled = await Location.hasServicesEnabledAsync();
    if (!enabled) {
      Alert.alert(
        'Localizzazione spenta',
        'Accendi i Servizi di localizzazione del telefono per usare Road.',
        [
          { text: 'Annulla', style: 'cancel' },
          { text: 'Apri Impostazioni', onPress: () => Linking.openSettings().catch(() => undefined) },
        ],
      );
      return false;
    }
    const current = await Location.getForegroundPermissionsAsync();
    if (current.granted) return ensurePreciseLocation(current);
    if (!current.canAskAgain) {
      alertPermissionDenied();
      return false;
    }
    const asked = await Location.requestForegroundPermissionsAsync();
    if (asked.granted) return ensurePreciseLocation(asked);
    alertPermissionDenied();
    return false;
  } catch {
    alertPermissionDenied();
    return false;
  }
}

// ─── sessione ───────────────────────────────────────────────────────────────

async function loadEvaluationEnabled(appointmentId: string) {
  try {
    const ev = await regloApi.getAppointmentEvaluation(appointmentId);
    // REG-714: tenuto da parte per aprire il pagellino anche senza rete.
    cacheRoadEvaluation(appointmentId, ev);
    roadStore.setEvaluationEnabled(!!ev?.enabled);
  } catch {
    roadStore.setEvaluationEnabled(false);
  }
}

async function hydrate(sessionId: string) {
  try {
    const detail = await regloApi.getRoadSession(sessionId);
    roadStore.hydrateFromDetail(detail);
  } catch {
    // la mappa ripartirà dai punti nuovi
  }
}

/** REG-801: piazzale (gruppo moto in Birilli) = niente mappa e niente GPS. */
const isYard = (session: { surface?: string } | null | undefined) => session?.surface === 'yard';

async function attachAndTrack(session: RoadSessionWithLesson) {
  if (roadQueue.sessionId !== session.id) fixHistory.clear();
  await roadQueue.attach(session.id, session.lastSeq ?? -1);
  // REG-836: la scadenza sta anche nel file della coda, la legge il task GPS.
  await roadQueue.setAutoEnd(session.id, roadAutoEndMs(session.lesson));
  roadStore.startSession(session);
  roadUploader.onSessionClosed(handleRemoteClose);
  roadUploader.start();
  if (!isYard(session)) await startRoadTracking();
  void loadEvaluationEnabled(session.appointmentId);
}

function messageOf(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}

/**
 * «Entra in Road» su una guida. Ritorna true se la modalità Road è partita
 * (chi chiama naviga su `/road`).
 */
/**
 * REG-753: Road è pensata per le guide moto «Strada», ma una guida «Birilli» non
 * blocca. Conferma nativa con tre scelte: passarla a «strada» (stesso PATCH
 * della guida usato dal web) e partire, partire lasciandola «Birilli», annullare.
 * `null` = annullato o errore.
 */
export async function ensureMotoStrada(lesson: RoadLesson): Promise<RoadLesson | null> {
  if (lesson.motoLessonType !== 'birilli') return lesson;
  const choice = await new Promise<'strada' | 'birilli' | null>((resolve) =>
    Alert.alert('Questa guida è segnata come Birilli', 'Vuoi passarla a Strada?', [
      { text: 'Passa a Strada e avvia', onPress: () => resolve('strada') },
      { text: 'Avvia come Birilli', onPress: () => resolve('birilli') },
      { text: 'Annulla', style: 'cancel', onPress: () => resolve(null) },
    ], { cancelable: true, onDismiss: () => resolve(null) }),
  );
  if (choice === 'birilli') return lesson;
  if (choice !== 'strada') return null;
  try {
    await regloApi.updateAppointmentDetails(lesson.appointmentId, { motoLessonType: 'strada' });
  } catch (err) {
    Alert.alert('Road non disponibile', messageOf(err, 'Non è stato possibile passare la guida a Strada. Riprova.'));
    return null;
  }
  return { ...lesson, motoLessonType: 'strada' };
}

export async function enterRoad(appointmentId: string, plan?: RoadPlan | null): Promise<boolean> {
  if (!(await ensureRoadLocationPermission())) return false;
  let started;
  try {
    started = await regloApi.startRoadSession(appointmentId, plan);
  } catch (err) {
    Alert.alert('Road non disponibile', messageOf(err, 'Non è stato possibile avviare Road. Riprova.'));
    return false;
  }
  if (started.status !== 'active') {
    Alert.alert('Guida già chiusa', 'Questa guida è già stata chiusa in Road.');
    return false;
  }
  try {
    await attachAndTrack(started);
  } catch (err) {
    Alert.alert('GPS non disponibile', messageOf(err, 'Non è stato possibile accendere il GPS.'));
    roadStore.reset();
    return false;
  }
  if (started.resumed) void hydrate(started.id);
  return true;
}

/**
 * REG-801: avvia (o riprende) Road su una guida di gruppo. «Chi c'è?» arriva in
 * `absentAppointmentIds`; in piazzale non si chiede la posizione né si accende
 * il GPS. Presenze e turni sono quelli della risposta del server.
 */
export async function enterRoadGroup(input: RoadGroupStartInput, surface: 'road' | 'yard'): Promise<boolean> {
  if (surface !== 'yard' && !(await ensureRoadLocationPermission())) return false;
  let started;
  try {
    started = await regloApi.startRoadGroup(input);
  } catch (err) {
    Alert.alert('Road non disponibile', messageOf(err, 'Non è stato possibile avviare Road sulla guida di gruppo. Riprova.'));
    return false;
  }
  if (started.status !== 'active') {
    Alert.alert('Guida già chiusa', 'Questa guida di gruppo è già stata chiusa in Road.');
    return false;
  }
  try {
    await attachAndTrack(started);
  } catch (err) {
    Alert.alert('GPS non disponibile', messageOf(err, 'Non è stato possibile accendere il GPS.'));
    roadStore.reset();
    return false;
  }
  roadStore.setGroupRoster(started.id, started.participants, started.turns);
  if (started.resumed) roadStore.hydrateFromDetail(started);
  return true;
}

/** Presenze e turni dal server (un collega può averli cambiati), senza toccare percorso e segnalazioni. */
async function refreshGroupRoster(sessionId: string) {
  try {
    applyGroupDetail(await regloApi.getRoadSession(sessionId));
  } catch {
    // restano quelli di prima
  }
}

function applyGroupDetail(detail: RoadDetail) {
  roadStore.setGroupRoster(detail.id, detail.participants, detail.turns);
}

/**
 * REG-801: presenze in guida. «È qui» (present), assente, «Ha finito» (left).
 * Niente aggiornamento ottimistico: la lista cambia con la risposta del server.
 */
export async function setRoadGroupParticipant(appointmentId: string, state: RoadGroupAttendance): Promise<boolean> {
  const { session } = roadStore.get();
  if (!session) return false;
  try {
    applyGroupDetail(await regloApi.setRoadGroupParticipant(session.id, { appointmentId, state, at: new Date().toISOString() }));
    return true;
  } catch (err) {
    Alert.alert('Presenza non aggiornata', messageOf(err, 'Riprova tra poco.'), undefined, roadAlertStyle());
    return false;
  }
}

/** REG-801: «Chi guida adesso?» (null = nessuno alla guida). L'ora è quella del tocco. */
export async function setRoadGroupDriver(studentId: string | null): Promise<boolean> {
  const { session } = roadStore.get();
  if (!session) return false;
  try {
    applyGroupDetail(await regloApi.setRoadGroupDriver(session.id, { studentId, at: new Date().toISOString() }));
    return true;
  } catch (err) {
    Alert.alert('Cambio non segnato', messageOf(err, 'Riprova tra poco.'), undefined, roadAlertStyle());
    return false;
  }
}

/**
 * R4 Road Exam: registra il percorso di un esame (`appointmentIds` = le sue
 * righe, una per allievo). Stessa partenza di una guida (permesso, GPS, coda):
 * il server ancora la sessione all'esame e la chiude senza toccare l'agenda.
 */
export async function enterRoadExam(appointmentIds: string[]): Promise<boolean> {
  if (!(await ensureRoadLocationPermission())) return false;
  let started;
  try {
    started = await regloApi.startRoadExam(appointmentIds);
  } catch (err) {
    Alert.alert('Road Exam non disponibile', messageOf(err, 'Non è stato possibile avviare la registrazione. Riprova.'));
    return false;
  }
  if (started.status !== 'active') {
    Alert.alert('Registrazione già chiusa', 'Il percorso di questo esame è già stato registrato.');
    return false;
  }
  try {
    await attachAndTrack(started);
  } catch (err) {
    Alert.alert('GPS non disponibile', messageOf(err, 'Non è stato possibile accendere il GPS.'));
    roadStore.reset();
    return false;
  }
  if (started.resumed) void hydrate(started.id);
  return true;
}

/**
 * R4c «Prova un percorso d'esame»: il server mette il percorso nel giro della
 * guida in corso (null = lo toglie); qui il giro si aggiorna e la linea
 * suggerita si ricalcola. Niente aggiornamento ottimistico.
 */
export async function tryExamRoute(examRouteId: string | null): Promise<boolean> {
  const { session } = roadStore.get();
  if (!session) return false;
  try {
    const res = await regloApi.setRoadSessionExamRoute(session.id, examRouteId);
    roadStore.setSessionPlan(res.plan ?? null);
    const cur = roadStore.get().session;
    if (cur) {
      forgetRoadGuide(cur.id);
      const fix = roadStore.get().fix;
      void loadRoadGuide(cur, async () => (fix ? { lat: fix.lat, lng: fix.lng } : null), (g) => roadStore.setGuide(g));
    }
    return true;
  } catch (err) {
    Alert.alert('Percorso non caricato', messageOf(err, 'Riprova tra poco.'), undefined, roadAlertStyle());
    return false;
  }
}

/** Esito di «Parti» in Road libero. */
export type FreeStartOutcome =
  | { kind: 'started' }
  | { kind: 'current'; lesson: RoadLesson }
  | { kind: 'failed' };

function payloadOf(err: unknown): { code?: string; message?: string; lesson?: RoadLesson } {
  const p = err instanceof RegloApiError ? err.payload : null;
  return p && typeof p === 'object' ? (p as { code?: string; message?: string; lesson?: RoadLesson }) : {};
}

const confirmProceed = (title: string, message: string) =>
  new Promise<boolean>((resolve) =>
    Alert.alert(title, message, [
      { text: 'Annulla', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Procedi comunque', onPress: () => resolve(true) },
    ]),
  );

/**
 * Road libero: crea la guida in agenda (adesso, già presente) e parte in Road.
 * Limite settimanale e pausa chiedono conferma come nell'agenda; se c'è già la
 * guida di adesso torna quella, e chi chiama propone di entrare su quella.
 */
export async function enterRoadFree(input: RoadFreeStartInput): Promise<FreeStartOutcome> {
  if (!(await ensureRoadLocationPermission())) return { kind: 'failed' };
  let req: RoadFreeStartInput = { ...input };
  let started;
  for (let attempt = 0; attempt < 4 && !started; attempt += 1) {
    try {
      started = await regloApi.startFreeRoadSession(req);
    } catch (err) {
      const p = payloadOf(err);
      const msg = p.message ?? messageOf(err, 'Non è stato possibile avviare la guida. Riprova.');
      if (p.code === 'CURRENT_LESSON' && p.lesson) return { kind: 'current', lesson: p.lesson };
      if (p.code === 'WEEKLY_LIMIT_CONFIRM' && !req.confirmWeeklyLimit) {
        if (!(await confirmProceed('Limite settimanale', msg))) return { kind: 'failed' };
        req = { ...req, confirmWeeklyLimit: true };
        continue;
      }
      if (p.code === 'STUDENT_BLOCKED_CONFIRM' && !req.confirmStudentBlocked) {
        if (!(await confirmProceed('Prenotazioni bloccate', msg))) return { kind: 'failed' };
        req = { ...req, confirmStudentBlocked: true };
        continue;
      }
      if (p.code === 'LESSON_BUFFER_CONFIRM' && !req.confirmNoBuffer) {
        if (!(await confirmProceed('Niente pausa dopo', msg))) return { kind: 'failed' };
        req = { ...req, confirmNoBuffer: true };
        continue;
      }
      Alert.alert('Guida non avviata', msg);
      return { kind: 'failed' };
    }
  }
  if (!started) return { kind: 'failed' };
  try {
    await attachAndTrack(started);
  } catch (err) {
    Alert.alert('GPS non disponibile', messageOf(err, 'Non è stato possibile accendere il GPS.'));
    roadStore.reset();
    return { kind: 'failed' };
  }
  roadFreeStarted.set({
    sessionId: started.id,
    label: `${formatRange(started.lesson.startsAt, started.lesson.endsAt)} con ${firstNameOf(lessonStudentName(started.lesson))}`,
    bookedMinutes: input.durationMin,
    until: Date.now() + ROAD_UNDO_SECONDS * 1000,
  });
  return { kind: 'started' };
}

const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/**
 * «Annulla» sul banner nei primi secondi: la guida esce dall'agenda (il
 * server rende il credito), il GPS si spegne e si torna alla tab Road.
 */
export async function undoRoadFree(): Promise<boolean> {
  const info = roadFreeStarted.get();
  const { session } = roadStore.get();
  if (!info || !session || session.id !== info.sessionId) return false;
  try {
    await regloApi.undoFreeRoadSession(info.sessionId);
  } catch (err) {
    Alert.alert('Guida non annullata', messageOf(err, 'Riprova tra poco.'));
    return false;
  }
  roadFreeStarted.set(null);
  await stopRoadTracking();
  roadUploader.stop();
  roadUploader.onSessionClosed(null);
  roadUploader.resetStreet();
  // guida cancellata dal server: i suoi punti non servono più
  await roadQueue.discardSession(info.sessionId);
  roadStore.reset();
  return true;
}

/**
 * Ripresa dopo un kill / riapertura: `/road/state` ha una sessione attiva.
 * Si rientra in Road e, se il GPS si era fermato, lo si riaccende.
 */
export async function resumeRoad(session: RoadSessionWithLesson): Promise<void> {
  const current = roadStore.get();
  const sameActive = current.session?.id === session.id && current.phase !== 'idle';
  // REG-801: in piazzale il GPS non c'è; presenze e turni si rileggono dal server.
  if (session.mode === 'group' && sameActive) void refreshGroupRoster(session.id);
  // REG-836: l'ora della chiusura automatica è quella del server (anche in piazzale).
  if (sameActive) await syncAutoEnd(session);
  if (isYard(session)) {
    if (!sameActive) {
      await attachAndTrack(session).catch(() => undefined);
      void hydrate(session.id);
    }
    return;
  }
  if (sameActive && (await isRoadTrackingActive())) {
    // il pagellino può essere stato acceso/spento dal titolare nel frattempo
    void loadEvaluationEnabled(session.appointmentId);
    return;
  }
  if (!sameActive) {
    roadStore.startSession(session);
    void hydrate(session.id);
  }
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    if (!perm.granted && !(await ensureRoadLocationPermission())) return;
    await attachAndTrack(session);
  } catch {
    // GPS non riacceso: la schermata Road resta, l'utente può terminare
  }
}

/**
 * Posizione per una segnalazione: l'ultima del tracking (un'auto ferma al
 * semaforo non manda punti nuovi, quindi va bene fino a 5 minuti), altrimenti
 * l'ultima nota del telefono, e solo in ultimo una lettura fresca (max 5 s:
 * il tocco non deve mai restare appeso al GPS).
 */
async function currentPosition(): Promise<{ lat: number; lng: number } | null> {
  const fix = roadStore.get().fix;
  if (fix && Date.now() - fix.t < 5 * 60_000) return { lat: fix.lat, lng: fix.lng };
  try {
    const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 });
    if (last) return { lat: last.coords.latitude, lng: last.coords.longitude };
    const fresh = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
    ]);
    if (fresh) return { lat: fresh.coords.latitude, lng: fresh.coords.longitude };
  } catch {
    // sotto
  }
  return fix ? { lat: fix.lat, lng: fix.lng } : null;
}

/** REG-696: quanto prima dell'apertura di «Segnala» si guarda (l'errore viene prima del tocco). */
const RETRO_LEAD_MS = 3_000;
/** Sotto questa distanza «qui» e «N s fa» sono lo stesso posto: niente scelta. */
const RETRO_MIN_M = 15;

/**
 * Segna una segnalazione. REG-696: va dove era l'auto poco prima di aprire
 * «Segnala» (`openedAt`), non 50–150 m dopo; il toast lascia scegliere «Qui».
 * Se l'auto era ferma o la storia non copre quel momento: posizione attuale.
 */
export async function recordRoadMarker(input: {
  kind: string;
  label: string;
  note?: string | null;
  sentiment: 'good' | 'bad';
  openedAt?: number;
  /** REG-801: nei gruppi, l'allievo a cui va (obbligatorio). */
  studentId?: string;
}) {
  const { session } = roadStore.get();
  if (!session) return null;
  if (session.mode === 'group' && !input.studentId) return null;
  if (input.studentId) roadStore.setMarkTarget(input.studentId);
  // REG-801: in piazzale non c'è posizione (la mette il server: il luogo della guida).
  if (isYard(session)) {
    const clientId = makeClientId();
    const recordedAt = new Date().toISOString();
    const note = input.note?.trim() ? input.note.trim().slice(0, 500) : null;
    await roadQueue.pushMarkerOp({
      op: 'add',
      sessionId: session.id,
      input: { clientId, kind: input.kind, label: input.label, note, sentiment: input.sentiment, studentId: input.studentId, recordedAt },
    });
    roadStore.addMarker({
      clientId,
      kind: input.kind,
      label: input.label,
      note,
      lat: 0,
      lng: 0,
      street: null,
      sentiment: input.sentiment,
      recordedAt,
      studentId: input.studentId ?? null,
    });
    if (input.sentiment === 'good') roadStore.setSentimentMode('bad');
    void roadUploader.flush(true);
    return clientId;
  }
  const pos = await currentPosition();
  if (!pos) {
    Alert.alert('Posizione non trovata', 'Aspetta qualche secondo che il GPS trovi la posizione e riprova.', undefined, roadAlertStyle());
    return null;
  }
  const now = Date.now();
  const back = input.openedAt ? fixHistory.at(input.openedAt - RETRO_LEAD_MS) : null;
  const useBack = !!back && haversineMeters(back.lat, back.lng, pos.lat, pos.lng) >= RETRO_MIN_M;
  const hereAt = new Date(now).toISOString();
  const place = useBack ? { lat: back!.lat, lng: back!.lng, recordedAt: new Date(back!.t).toISOString() } : { ...pos, recordedAt: hereAt };
  const alt = useBack ? { lat: pos.lat, lng: pos.lng, recordedAt: hereAt } : null;
  const retroSec = useBack ? Math.max(1, Math.round((now - back!.t) / 1000)) : null;

  const clientId = makeClientId();
  const street = roadStore.get().street ?? roadUploader.street;
  const note = input.note?.trim() ? input.note.trim().slice(0, 500) : null;
  await roadQueue.pushMarkerOp({
    op: 'add',
    sessionId: session.id,
    input: {
      clientId,
      kind: input.kind,
      // la copia dell'etichetta serve se la voce custom sparisce nel frattempo
      label: input.label,
      note,
      lat: place.lat,
      lng: place.lng,
      street,
      sentiment: input.sentiment,
      recordedAt: place.recordedAt,
      ...(input.studentId ? { studentId: input.studentId } : {}),
    },
  });
  roadStore.addMarker({
    clientId,
    kind: input.kind,
    label: input.label,
    note,
    lat: place.lat,
    lng: place.lng,
    street,
    sentiment: input.sentiment,
    recordedAt: place.recordedAt,
    alt,
    retroSec,
    placed: useBack ? 'retro' : 'here',
    studentId: input.studentId ?? null,
  });
  // REG-696: «Fatto bene» vale per una segnalazione sola, poi si torna a «da migliorare».
  if (input.sentiment === 'good') roadStore.setSentimentMode('bad');
  void roadUploader.flush(true);
  return clientId;
}

/** REG-696: dal toast, «Qui» ↔ «N s fa». */
export async function swapRoadMarkerPlace(clientId: string) {
  const { session } = roadStore.get();
  if (!session) return;
  const next = roadStore.swapMarkerPlace(clientId);
  if (!next) return;
  await roadQueue.pushMarkerOp({
    op: 'update',
    sessionId: session.id,
    clientId,
    patch: { lat: next.lat, lng: next.lng, recordedAt: next.recordedAt },
  });
  void roadUploader.flush(true);
}

/**
 * R7 (Tiziano 10/11/2026): nel toast dopo la segnalazione si sceglie «Punto» o
 * «Zona» (un tratto di 50 | 100 | 200 m della strada percorsa). Come «qui / N s
 * fa»: subito sul telefono e in coda (si fonde con l'`add` se non è ancora
 * partito), così funziona anche senza rete e senza attese mentre si guida.
 * L'ultima lunghezza scelta diventa quella proposta la volta dopo.
 */
export async function setRoadMarkerExtent(clientId: string, extentM: number | null) {
  const { session } = roadStore.get();
  if (!session) return;
  roadStore.setMarkerExtent(clientId, extentM);
  if (extentM != null) extentPref.set(extentM);
  await roadQueue.pushMarkerOp({ op: 'update', sessionId: session.id, clientId, patch: { extentM } });
  void roadUploader.flush(true);
}

/**
 * REG-696: correggere una segnalazione dopo i 5 s (riepilogo, percorso):
 * giudizio o cancellazione; Road novembre R3: anche tipo, nota, posizione,
 * punto/zona (`patch`). Va al server subito (niente aggiornamento
 * ottimistico): l'interfaccia si aggiorna con la risposta.
 *
 * R3: se la segnalazione è ancora in coda (il suo `add` non è partito) la
 * modifica va in coda anche con la rete e si fonde con l'`add`.
 */
export async function correctRoadMarker(
  sessionId: string,
  markerIdOrClientId: string,
  change: { sentiment: 'good' | 'bad' } | { remove: true } | { patch: UpdateRoadMarkerInput },
): Promise<boolean> {
  const patch: UpdateRoadMarkerInput | null =
    'remove' in change ? null : 'patch' in change ? change.patch : { sentiment: change.sentiment };
  const queueIt = async () => {
    await roadQueue.pushMarkerOp(
      patch
        ? { op: 'update', sessionId, clientId: markerIdOrClientId, patch }
        : { op: 'remove', sessionId, clientId: markerIdOrClientId },
    );
    const { summary } = roadStore.get();
    if (summary?.id === sessionId) {
      const hit = (m: { id: string; clientId: string }) => m.id === markerIdOrClientId || m.clientId === markerIdOrClientId;
      const markers = patch
        ? summary.markers.map((m) => (hit(m) ? { ...m, ...withoutKind(patch) } : m))
        : summary.markers.filter((m) => !hit(m));
      roadStore.patchSummary({ markers });
    }
    roadUploader.ensureRunning();
    return true;
  };
  if (await roadQueue.hasPendingAdd(markerIdOrClientId)) return queueIt();
  try {
    if (!patch) await regloApi.removeRoadMarker(sessionId, markerIdOrClientId);
    else await regloApi.updateRoadMarker(sessionId, markerIdOrClientId, patch);
    return true;
  } catch (err) {
    if (!isOfflineError(err)) {
      Alert.alert('Segnalazione non modificata', messageOf(err, 'Riprova tra poco.'), undefined, roadAlertStyle());
      return false;
    }
    // REG-714: senza rete la correzione va in coda (il server accetta id o
    // clientId) e il riepilogo si aggiorna subito sul telefono.
    return queueIt();
  }
}

/** Offline il tipo nuovo non ha ancora l'etichetta del server: resta quella vecchia. */
function withoutKind(patch: UpdateRoadMarkerInput) {
  const { kind: _kind, ...rest } = patch;
  return rest;
}

/**
 * REG-681: ripassando sul punto critico, «Meglio» o «Ancora no» con un tocco.
 * Va nella stessa coda offline delle segnalazioni (idempotente su clientId).
 */
export async function recordHotspotCheck(hotspot: RoadStudentHotspot, outcome: RoadHotspotOutcome) {
  const { session } = roadStore.get();
  if (!session) return null;
  const clientId = makeClientId();
  const recordedAt = new Date().toISOString();
  await roadQueue.pushMarkerOp({
    op: 'check-add',
    sessionId: session.id,
    input: {
      clientId,
      hotspotKey: hotspot.key,
      kind: hotspot.kind,
      label: hotspot.label,
      lat: hotspot.lat,
      lng: hotspot.lng,
      outcome,
      recordedAt,
    },
  });
  roadStore.addCheck({ clientId, hotspotKey: hotspot.key, kind: hotspot.kind, label: hotspot.label, outcome, recordedAt });
  void roadUploader.flush(true);
  return clientId;
}

export async function undoHotspotCheck(clientId: string) {
  const { session } = roadStore.get();
  if (!session) return;
  roadStore.removeCheck(clientId);
  await roadQueue.pushMarkerOp({ op: 'check-remove', sessionId: session.id, clientId });
  void roadUploader.flush(true);
}

/** «Annulla» sul toast. */
export async function undoRoadMarker(clientId: string) {
  const { session } = roadStore.get();
  if (!session) return;
  roadStore.removeMarker(clientId);
  await roadQueue.pushMarkerOp({ op: 'remove', sessionId: session.id, clientId });
  void roadUploader.flush(true);
}

/**
 * «Termina guida»: svuota le code, spegne il GPS, chiude la sessione (la
 * guida diventa completata) e mostra il riepilogo coi numeri del server.
 *
 * REG-691: i punti che non sono riusciti a partire (rete ballerina) NON si
 * buttano più: restano in coda e si spediscono dopo la chiusura (il server li
 * accetta fino a 2 h e ricalcola km e giro). Il riepilogo lo dice e si
 * aggiorna da solo quando arrivano.
 *
 * REG-714: senza rete la guida si chiude lo stesso. L'ora della fine è quella
 * del tocco (va al server anche online), la chiusura va in coda dopo i punti,
 * il riepilogo mostra i numeri del telefono e diventa quello del server appena
 * la chiusura arriva. Solo un rifiuto vero del server (guida non tua,
 * cancellata) lascia la guida aperta con l'Alert.
 */
export async function endRoad(): Promise<boolean> {
  const { session } = roadStore.get();
  if (!session) return false;
  const endedAt = new Date();
  roadStore.setPhase('ending');
  const net = await NetInfo.fetch().catch(() => null);
  const online = net?.isConnected !== false && net?.isInternetReachable !== false;
  if (online) {
    if (!isYard(session)) await roadUploader.refreshStreet(true);
    await roadUploader.flush(true);
  }
  await stopRoadTracking();
  if (online) {
    await roadUploader.flush(true);
    // un secondo tentativo prima di chiudere: spesso basta (lotto in volo scaduto)
    if (roadQueue.pendingFor(session.id) > 0) await roadUploader.flush(true);
  }
  let detail;
  try {
    if (!online) throw new Error('offline');
    detail = await regloApi.endRoadSession(session.id, endedAt.toISOString());
  } catch (err) {
    if (isOfflineError(err)) {
      await closeOffline(session.id, endedAt);
      return true;
    }
    roadStore.setPhase('active');
    try {
      if (!isYard(session)) await startRoadTracking();
    } catch {
      // resta spento: si riprova a terminare
    }
    Alert.alert('Guida non terminata', messageOf(err, 'Riprova tra poco.'), undefined, roadAlertStyle());
    return false;
  }
  roadUploader.onSessionClosed(null);
  roadUploader.resetStreet();
  await roadQueue.detach();
  const late = roadQueue.pendingFor(session.id) > 0;
  roadStore.showSummary(detail, late);
  if (late) watchLateSync(session.id);
  // punti e segnalazioni ancora in coda (offline): partono quando torna la rete
  roadUploader.stop();
  void roadUploader.flush(true);
  return true;
}

/**
 * REG-714: «Termina» senza rete. La chiusura (con l'ora del tocco) va in coda
 * dopo i punti; il riepilogo provvisorio diventa quello del server quando
 * arriva, poi si aggiorna ancora se mancavano punti.
 */
async function closeOffline(sessionId: string, endedAt: Date) {
  roadUploader.onSessionClosed(null);
  roadUploader.resetStreet();
  await roadQueue.pushClose(sessionId, endedAt.toISOString());
  await roadQueue.detach();
  const provisional = roadStore.provisionalSummary(endedAt);
  if (provisional) roadStore.showSummary(provisional, false, true);
  else roadStore.reset();
  watchQueuedClose(sessionId);
  roadUploader.stop();
  roadUploader.ensureRunning();
}

/** Quando la chiusura in coda arriva al server, il riepilogo provvisorio diventa quello vero. */
function watchQueuedClose(sessionId: string) {
  const off = roadUploader.onQueuedClose((id, detail) => {
    if (id !== sessionId) return;
    off();
    if (roadStore.get().summary?.id !== sessionId) return;
    if (!detail) {
      roadStore.updateSummary({ ...roadStore.get().summary!, status: 'completed' }, false);
      return;
    }
    const late = roadQueue.pendingFor(sessionId) > 0;
    roadStore.updateSummary(detail, late);
    if (late) watchLateSync(sessionId);
  });
}

/** Quando gli ultimi punti della guida chiusa arrivano, il riepilogo si ricarica coi km giusti. */
function watchLateSync(sessionId: string) {
  const off = roadUploader.onSessionSynced((id) => {
    if (id !== sessionId) return;
    off();
    const { summary } = roadStore.get();
    if (summary?.id !== sessionId) return;
    regloApi
      .getRoadSession(sessionId)
      .then((d) => roadStore.updateSummary(d, false))
      .catch(() => roadStore.updateSummary(summary, false));
  });
}

/** Ricarica il riepilogo (dopo aver salvato il pagellino). */
export async function refreshRoadSummary() {
  const { summary, summaryProvisional } = roadStore.get();
  // REG-714: la guida per il server è ancora aperta, il riepilogo resta del telefono.
  if (!summary || summaryProvisional) return;
  try {
    roadStore.updateSummary(await regloApi.getRoadSession(summary.id));
  } catch {
    // resta il riepilogo di prima
  }
}

/** «Chiudi» il riepilogo: fuori da Road. */
export async function exitRoad() {
  roadStore.reset();
}

// ─── REG-836: la guida si chiude da sola ────────────────────────────────────

const firstName = (session: RoadSessionWithLesson | null) =>
  session && session.mode !== 'group' && session.lesson.student ? firstNameOf(session.lesson.student.name) : null;

/** L'ora del server per la chiusura automatica, su store e file della coda. */
async function syncAutoEnd(session: RoadSessionWithLesson) {
  const at = roadAutoEndMs(session.lesson);
  if (at == null || !session.lesson.roadAutoEndAt) return;
  roadStore.setLessonAutoEnd(session.lesson.roadAutoEndAt);
  await roadQueue.setAutoEnd(session.id, at);
}

let autoEnding = false;

/**
 * Scadenza passata: la guida si chiude da sola. GPS spento, chiusura al server
 * con l'ora della scadenza (`auto`: in agenda resta la fine prenotata) e
 * riepilogo «Chiusa da sola alle …». Senza rete la chiusura va in coda come
 * «Termina» (REG-714) e il riepilogo è quello del telefono. Con l'app non a
 * schermo parte la notifica. La chiamano il task GPS (anche in background) e
 * il timer del `RoadController`.
 */
export async function autoEndRoad(): Promise<void> {
  await loadQueue();
  const sessionId = roadQueue.sessionId;
  const due = roadQueue.autoEndAt;
  if (autoEnding || !sessionId || due == null || Date.now() < due) return;
  autoEnding = true;
  try {
    const endedAt = new Date(due);
    const { session, phase } = roadStore.get();
    const live = session?.id === sessionId && phase === 'active';
    if (live) roadStore.setPhase('ending');
    roadUploader.onSessionClosed(null);
    await stopRoadTracking();
    const net = await NetInfo.fetch().catch(() => null);
    const online = net?.isConnected !== false && net?.isInternetReachable !== false;
    let detail: RoadDetail | null = null;
    let refused = false;
    if (online) {
      await roadUploader.flush(true);
      try {
        detail = await regloApi.endRoadSession(sessionId, endedAt.toISOString(), true);
      } catch (err) {
        refused = !isOfflineError(err);
      }
    }
    if (!detail && !refused) await roadQueue.pushClose(sessionId, endedAt.toISOString(), true);
    roadUploader.resetStreet();
    await roadQueue.detach();
    if (!live) {
      // App risvegliata dal sistema senza Road a schermo: riepilogo alla prossima apertura.
      if (!refused) await roadQueue.markAutoEnded(sessionId);
    } else if (detail) {
      const late = roadQueue.pendingFor(sessionId) > 0;
      autoSummary.set(true);
      roadStore.showSummary(detail, late);
      if (late) watchLateSync(sessionId);
    } else if (refused) {
      roadStore.reset();
    } else {
      const provisional = roadStore.provisionalSummary(endedAt);
      if (provisional) {
        autoSummary.set(true);
        roadStore.showSummary({ ...provisional, autoClosed: true }, false, true);
        watchQueuedClose(sessionId);
      } else roadStore.reset();
    }
    roadUploader.stop();
    if (detail) void roadUploader.flush(true);
    else roadUploader.ensureRunning();
    if (!refused && AppState.currentState !== 'active') await notifyRoadAutoEnded(due, firstName(live ? session : null));
  } finally {
    autoEnding = false;
  }
}
// Il task GPS non può importare questo modulo (import circolare): si registra qui.
setRoadAutoEndHandler(autoEndRoad);

/**
 * «Continua 15 min» dalla card di fine orario. Serve la rete (decisione di
 * Tiziano): la scadenza la tiene il server e la schermata cambia solo sulla
 * sua risposta. Torna la nuova ora di chiusura, o null se non è cambiata.
 */
export async function extendRoad(): Promise<number | null> {
  const { session } = roadStore.get();
  const from = session?.lesson.roadAutoEndAt;
  if (!session || !from) return null;
  try {
    const res = await regloApi.extendRoadSession(session.id, from);
    const at = Date.parse(res.roadAutoEndAt);
    if (!Number.isFinite(at)) return null;
    roadStore.setLessonAutoEnd(res.roadAutoEndAt);
    await roadQueue.setAutoEnd(session.id, at);
    endCardSnooze.set(session.id, at);
    return at;
  } catch (err) {
    const code = err instanceof RegloApiError ? (err.payload as { code?: string } | null)?.code : null;
    if (code === 'SESSION_CLOSED') {
      // Scadenza appena passata: la guida si è chiusa (o si chiude adesso).
      if (roadQueue.sessionId === session.id) await autoEndRoad();
      if (roadStore.get().phase === 'active') await sessionGone();
      return null;
    }
    Alert.alert(
      'Guida non prolungata',
      isOfflineError(err)
        ? `Serve la connessione. La guida si chiude da sola alle ${formatHm(from)}.`
        : messageOf(err, 'Riprova tra poco.'),
      undefined,
      roadAlertStyle(),
    );
    return null;
  }
}

/**
 * REG-836: all'apertura dell'app, il riepilogo di una guida chiusa da sola
 * mentre l'app non era a schermo (task GPS dopo un kill). Torna true se c'è.
 */
export async function showAutoEndedSummary(): Promise<boolean> {
  await loadQueue();
  const sessionId = roadQueue.autoEnded;
  if (!sessionId || roadStore.get().phase !== 'idle') return false;
  try {
    const detail = await regloApi.getRoadSession(sessionId);
    await roadQueue.markAutoEnded(null);
    if (detail.status === 'active') return false; // chiusura ancora in coda: la spedisce l'uploader
    autoSummary.set(true);
    roadStore.showSummary(detail, false);
    return true;
  } catch (err) {
    // Rifiuto vero (guida cancellata, non tua): non si riprova. Rete: alla prossima apertura.
    if (!isOfflineError(err)) await roadQueue.markAutoEnded(null);
    return false;
  }
}

/**
 * La guida in corso sul server non è più attiva (chiusa dal web, dal job, o da
 * sola alla scadenza mentre l'app dormiva). Chiusa da sola → riepilogo;
 * altrimenti si esce da Road con l'avviso di sempre.
 */
export async function sessionGone(opts: { quiet?: boolean } = {}): Promise<void> {
  if (autoEnding) return;
  const { session } = roadStore.get();
  await stopRoadTracking();
  roadUploader.stop();
  roadUploader.onSessionClosed(null);
  await roadQueue.detach();
  if (session && roadAutoEndMs(session.lesson) != null) {
    try {
      const detail = await regloApi.getRoadSession(session.id);
      if (detail.autoClosed && roadStore.get().session?.id === session.id) {
        autoSummary.set(true);
        roadStore.showSummary(detail, false);
        if (AppState.currentState !== 'active') {
          await notifyRoadAutoEnded(detail.endedAt ? Date.parse(detail.endedAt) : Date.now(), firstName(session));
        }
        return;
      }
    } catch {
      // dettaglio non letto: si esce con l'avviso qui sotto
    }
  }
  if (roadStore.get().session?.id !== (session?.id ?? null)) return;
  // `quiet`: scoperto riaprendo l'app (come prima: si esce da Road senza avviso).
  if (opts.quiet) roadStore.reset();
  else closedAlert(session);
}

/** La sessione è stata chiusa altrove (web, job di manutenzione, scadenza): lo dice l'uploader. */
function handleRemoteClose() {
  void sessionGone();
}

function closedAlert(session: RoadSessionWithLesson | null) {
  roadStore.reset();
  Alert.alert(
    'Guida chiusa',
    session
      ? session.mode === 'group'
        ? 'La guida di gruppo è stata chiusa.'
        : `La guida con ${lessonStudentName(session.lesson)} è stata chiusa e il GPS si è spento.`
      : 'La guida è stata chiusa e il GPS si è spento.',
  );
}
