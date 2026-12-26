import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Alert, BackHandler, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import type { Href } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import Animated, { FadeIn, FadeOut, ReduceMotion, runOnJS, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bone, Moment, SkeletonPulse } from '../../components/v2';
import { useSession } from '../../context/SessionContext';
import { DossierFlowProvider, type DossierFlowValue, type DossierSheet } from '../../fascicolo/dossierFlow';
import { doneMomentLine, firstWord, studentOpenCount } from '../../fascicolo/doneMoment';
import {
  enrollmentOpening,
  enrollmentPlan,
  enrollmentProgress,
  enrollmentPhase,
  resumeFromLine,
  waitingStage,
  welcomeLine,
  type EnrollStep,
  type EnrollmentPlan,
} from '../../fascicolo/enrollment';
import { enrollmentStore, useEnrollment } from '../../fascicolo/enrollmentStore';
import { PERMIT_KEY, isExtraStep } from '../../fascicolo/extraDocument';
import { dossierFixes, extraRedos, fixSentence, fixedLine } from '../../fascicolo/redo';
import { ContractStep } from '../../fascicolo/steps/ContractStep';
import { ExtraDocumentStep } from '../../fascicolo/steps/ExtraDocumentStep';
import { GuardianStep } from '../../fascicolo/steps/GuardianStep';
import { IdentityDocumentStep } from '../../fascicolo/steps/IdentityDocumentStep';
import { MedicalCertificateStep } from '../../fascicolo/steps/MedicalCertificateStep';
import { PhotoStep } from '../../fascicolo/steps/PhotoStep';
import { ResidenceStep } from '../../fascicolo/steps/ResidenceStep';
import { SignatureStep } from '../../fascicolo/steps/SignatureStep';
import { TaxCardStep } from '../../fascicolo/steps/TaxCardStep';
import { noteDossierOpenCount } from '../../fascicolo/useDoneMoment';
import { FLOW, flowTiming } from '../../flow/motion';
import { remainingLabel } from '../../flow/steps';
import { useMyDossier } from '../../hooks/queries/useMyDossier';
import { regloApi } from '../../services/regloApi';
import { MORALE_ART } from '../../theme/moraleArt';
import { VITA_ART } from '../../theme/vitaArt';
import type { StudentDossierItem, StudentDossierRedo } from '../../types/regloApi';
import * as Haptics from '../../utils/haptics';
import { WaitingRoom } from './WaitingRoom';
import { DossierPausedScreen } from './DossierPausedScreen';
import { dossierAccess, pausedState } from '../../fascicolo/access';

/**
 * Flusso unico (10/12/2026) — tutto quello che l'allievo fa fuori dalle tab
 * dopo «Tutto giusto?» (o dopo il primo accesso), col modulo Gestionale acceso:
 *
 *   benvenuto → i passi dei documenti, in fila sulla stessa linea →
 *   «In attesa di conferma» (REG-865: niente home finché la segreteria non
 *   approva; da lì si sistemano anche le voci rimandate) → la festa
 *   all'approvazione → la home.
 *
 * - I passi li decide il fascicolo del server (`enrollmentPlan`): quelli già
 *   salvati non si rifanno. È così che funziona la ripresa: ogni passo salva
 *   subito, e riaprendo l'app (o da un altro telefono) si riparte dal primo
 *   che manca.
 * - Si sta qui finché c'è il segno «iscrizione in corso» (`enrollmentStore`) o
 *   il cancello è chiuso (`gate: pending_review`): è l'AuthGate a portare qui
 *   e a riportare alla home.
 * - Chi non ha il cancello (iscritto prima del modulo, o server precedente)
 *   entra qui solo dalla card in home e torna alla home appena finisce.
 * Vedi docs/features/flusso-unico.md.
 */

type Scene =
  | 'loading'
  | 'welcome' // «Eccoti, Sara»
  | 'resume' // «Rieccoti, Sara»
  | 'steps'
  | 'sent' // passi finiti col cancello chiuso: «Inviato», poi si aspetta
  | 'waiting' // «In attesa di conferma»
  | 'fixed' // voce rimandata rifatta: «Sistemato»
  | 'approved' // la segreteria ha approvato: la festa vera
  | 'done'; // senza cancello: «Fatto», poi la home

const SCENE_IN = FadeIn.duration(260).reduceMotion(ReduceMotion.Never);
const SCENE_OUT = FadeOut.duration(180).reduceMotion(ReduceMotion.Never);
const RESUME_MS = 1700;
/** I momenti piccoli («Inviato», «Sistemato») se ne vanno da soli. */
const SMALL_MS = 2200;
/** In attesa il fascicolo si rilegge da solo: l'approvazione arriva anche senza la notifica. */
const WAITING_POLL_MS = 20_000;

const sheet = (name: DossierSheet) => `/iscrizione/${name}` as Href;

function StepFor({ step }: { step: EnrollStep }) {
  // I documenti in più dell'autoscuola (`other:<chiave>`): il passo di caricamento generico.
  if (isExtraStep(step)) return <ExtraDocumentStep requirement={step} />;
  switch (step) {
    case 'tax':
      return <TaxCardStep />;
    case 'document':
      return <IdentityDocumentStep />;
    case 'permit':
      return <ExtraDocumentStep requirement={PERMIT_KEY} />;
    case 'residence':
      return <ResidenceStep />;
    case 'photo':
      return <PhotoStep />;
    case 'signature':
      return <SignatureStep />;
    case 'medical':
      return <MedicalCertificateStep />;
    case 'guardian':
      return <GuardianStep />;
    case 'contract':
      return <ContractStep />;
  }
}

// ── I passi in fila ─────────────────────────────────────────────────────────

/**
 * Una corsa di passi: il contenuto esce, il guscio resta, la linea continua.
 * Si monta a ogni corsa (dal benvenuto, dalla ripresa, da «Continua», da «Da
 * sistemare») e chiama `onEnd` quando l'ultimo passo è fatto.
 */
export function StepsRunner({
  plan,
  offset,
  items,
  extraRedo,
  onEnd,
  onPause,
  phases = true,
  noticeFor,
  sheetFor = sheet,
}: {
  /**
   * Piano 018 (Tiziano 26/12): il percorso breve delle sole richieste non è l'iscrizione, quindi niente fasi
   * «Documenti · 1 di 2»: resta la linea unica del guscio, che avanza passo per passo.
   */
  phases?: boolean;
  /** Il motivo della segreteria per il passo (percorso breve delle richieste); assente = dalle voci rimandate. */
  noticeFor?: (step: EnrollStep) => string | null;
  /** Dove stanno i fogli dei passi: lo stack del percorso (default) o quello della Home. */
  sheetFor?: (name: DossierSheet) => Href;
  /** Le richieste sui documenti in più, all'apertura della corsa. */
  extraRedo: readonly StudentDossierRedo[];
  plan: EnrollmentPlan;
  /** Passi di «Chi sei» già fatti (0 per «Da sistemare» e per la card in home). */
  offset: number;
  /** Il fascicolo all'apertura della corsa: da qui i motivi delle voci rimandate. */
  items: readonly StudentDossierItem[];
  onEnd: () => void;
  /** La X: chiede e, se confermato, ferma la corsa. */
  onPause: () => void;
}) {
  const total = plan.steps.length;
  const [index, setIndex] = useState(0);
  const [enterDirection, setEnterDirection] = useState<1 | -1>(1);
  const progressAt = useCallback(
    (i: number) => enrollmentProgress({ offset, doneBefore: plan.doneBefore, total, index: i }),
    [offset, plan.doneBefore, total],
  );
  const leaving = useSharedValue(0);
  const leaveDirection = useSharedValue(1);
  // La linea del primo passo parte da dove era arrivata prima.
  const before = offset + plan.doneBefore;
  const fromProgress = useRef(before / Math.max(before + total, 1));
  const moving = useRef(false);
  const indexRef = useRef(0);
  indexRef.current = index;

  // Piano 008: fase e riempimento del tratto, per l'intestazione a tre tratti.
  const phaseAt = useCallback((i: number) => enrollmentPhase(plan.steps, plan.steps[i]), [plan.steps]);
  const fromPhase = useRef<{ phase: 1 | 2; fill: number } | null>(null);
  const commit = useCallback(
    (to: number, dir: 1 | -1) => {
      fromProgress.current = progressAt(indexRef.current);
      fromPhase.current = phaseAt(indexRef.current);
      if (to >= total) {
        onEnd();
        return;
      }
      setEnterDirection(dir);
      setIndex(to);
    },
    [onEnd, phaseAt, progressAt, total],
  );

  // Il passo nuovo è montato: il contenuto torna visibile (ed entra con la sua animazione).
  useLayoutEffect(() => {
    leaving.value = 0;
    moving.current = false;
  }, [index, leaving]);

  const move = useCallback(
    (to: number, dir: 1 | -1) => {
      if (moving.current) return;
      moving.current = true;
      leaveDirection.value = dir;
      leaving.value = withTiming(1, flowTiming(FLOW.outMs), (finished) => {
        if (finished) runOnJS(commit)(to, dir);
      });
    },
    [commit, leaveDirection, leaving],
  );

  // Android: il tasto indietro non esce dal percorso senza chiedere.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (indexRef.current > 0) move(indexRef.current - 1, -1);
      else onPause();
      return true;
    });
    return () => sub.remove();
  }, [move, onPause]);

  // Il motivo della segreteria per il passo a schermo, se la voce è stata rimandata.
  const step = plan.steps[index];
  const notice = useMemo(() => {
    if (noticeFor) return step ? noticeFor(step) : null;
    const fix = dossierFixes(items, extraRedo).find((f) => f.step === step);
    return fix ? fixSentence(fix) : null;
  }, [extraRedo, items, noticeFor, step]);

  const flow = useMemo<DossierFlowValue>(
    () => ({
      notice,
      progress: progressAt(index),
      phase: phases
        ? (() => {
            const now = phaseAt(index);
            const prev = fromPhase.current;
            return { ...now, fromFill: prev && prev.phase === now.phase ? prev.fill : 0 };
          })()
        : undefined,
      fromProgress: fromProgress.current,
      enterDirection,
      leaving,
      leaveDirection,
      done: () => move(indexRef.current + 1, 1),
      later: () => move(indexRef.current + 1, 1),
      back: index > 0 ? () => move(indexRef.current - 1, -1) : undefined,
      close: onPause,
      sheet: sheetFor,
    }),
    [enterDirection, index, leaveDirection, leaving, move, notice, onPause, phaseAt, phases, progressAt, sheetFor],
  );

  if (!step) return null;
  return (
    <DossierFlowProvider value={flow}>
      <StepFor key={step} step={step} />
    </DossierFlowProvider>
  );
}

// ── Il centro ───────────────────────────────────────────────────────────────

/** Senza cancello, alla fine dei passi: festa se all'allievo non resta niente, altrimenti cosa manca. */
function closing(items: readonly StudentDossierItem[], name: string | null, guardian: string | null) {
  const open = items.filter((i) => i.state === 'todo');
  if (open.length === 0) {
    return { party: true, title: name ? `Fatto, ${name}` : 'Fatto', line: doneMomentLine(items, guardian) };
  }
  const onlyMedical = open.every((i) => i.key === 'medical_certificate');
  return {
    party: false,
    title: name ? `A posto così, ${name}` : 'A posto così',
    line: onlyMedical
      ? "Ti manca solo il certificato medico: lo aggiungi dalla home quando ce l'hai."
      : 'Quello che manca lo trovi nella home, in «Il tuo fascicolo».',
  };
}

type Run = {
  id: number;
  plan: EnrollmentPlan;
  offset: number;
  fixing: boolean;
  items: readonly StudentDossierItem[];
  extraRedo: readonly StudentDossierRedo[];
};

export function EnrollmentFlow() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { user, activeCompanyId, companies } = useSession();
  const { marker } = useEnrollment();
  const name = firstWord(user?.name);
  const company = companies.find((c) => c.id === activeCompanyId);
  const school = company?.name ?? null;
  const schoolLogoUrl = company?.logoUrl ?? null;

  const [scene, setScene] = useState<Scene>('loading');
  const [run, setRun] = useState<Run | null>(null);
  const [end, setEnd] = useState<ReturnType<typeof closing> | null>(null);
  const [fixedCount, setFixedCount] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const runId = useRef(0);

  const dossier = useMyDossier({ refetchInterval: scene === 'waiting' ? WAITING_POLL_MS : false });
  const fresh = dossier.isFetchedAfterMount ? dossier.data : undefined;
  const live = fresh && fresh.enabled ? fresh : null;
  const items = useMemo(() => live?.items ?? [], [live]);
  const pending = live?.gate === 'pending_review';
  const plan = useMemo(() => enrollmentPlan(items), [items]);
  const extraDocuments = useMemo(() => live?.extraDocuments ?? [], [live]);
  const extraRedo = useMemo(() => extraRedos(extraDocuments), [extraDocuments]);
  const fixes = useMemo(() => dossierFixes(items, extraRedo), [items, extraRedo]);
  // REG-981: via tolto con qualcosa da fare = schermata di blocco al posto di «In attesa di conferma».
  const paused = useMemo(() => pausedState(live), [live]);

  /** Si entra nella home: si spegne il segno e l'AuthGate fa il resto. */
  const leaveFlow = useCallback(
    (openCount?: number) => {
      // La home non deve rifare il suo momento finale per quello che è successo qui.
      if (activeCompanyId && openCount !== undefined) noteDossierOpenCount(activeCompanyId, openCount);
      void enrollmentStore.stop();
    },
    [activeCompanyId],
  );

  /** Si resta ad aspettare (cancello chiuso): il segno ricorda l'attesa, per la festa. */
  const toWaiting = useCallback(() => {
    if (user?.id) {
      void enrollmentStore.start({ userId: user.id, offset: marker?.offset ?? 0, awaiting: true, paused: true, fresh: false, quiet: false, fix: false });
    }
    setScene('waiting');
  }, [marker?.offset, user?.id]);

  const startRun = useCallback(
    (fixing: boolean, offset = 0) => {
      const next = fixing ? { steps: dossierFixes(items, extraRedo).map((f) => f.step), doneBefore: 0 } : enrollmentPlan(items);
      if (next.steps.length === 0) return false;
      runId.current += 1;
      setRun({ id: runId.current, plan: next, offset: fixing ? 0 : offset, fixing, items, extraRedo });
      return true;
    },
    [extraRedo, items],
  );

  /** Dalla schermata di blocco: le voci scelte, in fila. Solo voci rimandate = una corsa «rifai» (poi «Sistemato»). */
  const startPausedRun = useCallback(
    (steps: string[]) => {
      if (steps.length === 0) return;
      runId.current += 1;
      const fixing = steps.every((st) => fixes.some((f) => f.step === st));
      setRun({ id: runId.current, plan: { steps: steps as EnrollStep[], doneBefore: 0 }, offset: 0, fixing, items, extraRedo });
      setScene('steps');
    },
    [extraRedo, fixes, items],
  );

  // ── Apertura: si decide una volta, sul fascicolo fresco ──
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || !fresh) return;
    opened.current = true;
    const where = enrollmentOpening({
      enabled: fresh.enabled,
      pending: fresh.enabled && fresh.gate === 'pending_review',
      steps: plan.steps.length,
      fixes: fixes.length,
      revoked: dossierAccess(fresh) === 'revoked',
      requests: fresh.enabled && fresh.scope === 'requests',
      marker,
    });
    const offset = marker?.offset ?? 0;
    if (where === 'leave') leaveFlow(fresh.enabled ? studentOpenCount(fresh.items) : undefined);
    else if (where === 'waiting') toWaiting();
    else if (where === 'approved') setScene('approved');
    else if (where === 'fix') {
      startRun(true);
      setScene('steps');
    } else {
      // welcome | steps | resume: i passi che mancano, con la linea che continua.
      startRun(false, offset);
      setScene(where);
    }
    // Le modalità «una volta sola» sono consumate: un rientro è un rientro.
    if (marker && (marker.fresh || marker.quiet || marker.fix)) void enrollmentStore.patch({ fresh: false, quiet: false, fix: false });
  }, [fresh, fixes.length, leaveFlow, marker, plan.steps.length, startRun, toWaiting]);

  // ── In attesa: quello che cambia sul server ──
  useEffect(() => {
    if (!opened.current || !live) return;
    // La segreteria ha approvato: la festa (anche se era a metà di un passo da rifare, ormai non serve).
    if (!pending && (scene === 'waiting' || scene === 'sent' || scene === 'fixed') && marker?.awaiting) setScene('approved');
  }, [live, marker?.awaiting, pending, scene]);

  // Tocco sulla notifica «Una cosa da rifare» mentre si aspetta: si aprono i passi da rifare.
  useEffect(() => {
    if (!marker?.fix || !opened.current) return;
    void enrollmentStore.patch({ fix: false });
    if (scene === 'waiting' && startRun(true)) setScene('steps');
  }, [marker?.fix, scene, startRun]);

  // I momenti che se ne vanno da soli (un tocco li accorcia).
  const afterSmall = useCallback(() => {
    if (pending) toWaiting();
    else leaveFlow();
  }, [leaveFlow, pending, toWaiting]);
  useEffect(() => {
    if (scene === 'resume') {
      const t = setTimeout(() => setScene('steps'), RESUME_MS);
      return () => clearTimeout(t);
    }
    if (scene === 'sent' || scene === 'fixed') {
      const t = setTimeout(afterSmall, SMALL_MS);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [afterSmall, scene]);

  useEffect(() => {
    if (scene === 'welcome' || scene === 'done' || scene === 'fixed' || scene === 'sent' || scene === 'approved') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    }
  }, [scene]);

  // ── Fine di una corsa di passi ──
  const finishRun = useCallback(async () => {
    const latest = await dossier.refetch().catch(() => null);
    const data = latest?.data && latest.data.enabled ? latest.data : live;
    const now = data?.items ?? items;
    const stillPending = data ? data.gate === 'pending_review' : pending;
    if (activeCompanyId) noteDossierOpenCount(activeCompanyId, studentOpenCount(now));

    if (run?.fixing) {
      // Rimandati gli stessi dati di prima la richiesta resta aperta: niente «Sistemato».
      if (dossierFixes(now, extraRedos(data?.extraDocuments)).length > 0) {
        if (stillPending) toWaiting();
        else leaveFlow(studentOpenCount(now));
        return;
      }
      setFixedCount(run.plan.steps.length);
      setScene('fixed');
      return;
    }
    if (stillPending) {
      // Col cancello la festa arriva all'approvazione: qui si dice solo che è partito, poi si aspetta.
      if (studentOpenCount(now) === 0) setScene('sent');
      else toWaiting();
      return;
    }
    let guardian: string | null = null;
    if (now.some((i) => i.key === 'guardian' && i.state === 'waiting')) {
      const g = await queryClient
        .fetchQuery({ queryKey: ['student-guardian', activeCompanyId], queryFn: () => regloApi.getMyGuardian(), staleTime: 60_000 })
        .catch(() => null);
      guardian = firstWord(g?.guardian?.name);
    }
    setEnd(closing(now, name, guardian));
    setScene('done');
  }, [activeCompanyId, dossier, items, leaveFlow, live, name, pending, queryClient, run, toWaiting]);

  const pause = useCallback(() => {
    Alert.alert(
      'Vuoi fermarti qui?',
      pending
        ? 'Quello che hai fatto è salvato. Riparti da questo passo quando vuoi.'
        : 'Quello che hai fatto è salvato. Riparti da questo passo quando vuoi, dalla home.',
      [
        { text: 'Resta', style: 'cancel' },
        {
          text: 'Continua dopo',
          onPress: () => {
            if (pending) toWaiting();
            else leaveFlow(studentOpenCount(items) || 1);
          },
        },
      ],
    );
  }, [items, leaveFlow, pending, toWaiting]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await dossier.refetch().catch(() => null);
    setRefreshing(false);
  }, [dossier]);


  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      {scene === 'loading' ? (
        // Piano 009, anteprima iscrizione/01: lo scheletro ha la forma del passo (titolo su due righe, riga grigia,
        // riquadro, barra vuota e CTA); pulsa come gli altri scheletri v2 e se ne va con una dissolvenza veloce.
        <Animated.View
          key="loading"
          exiting={FadeOut.duration(160).reduceMotion(ReduceMotion.Never)}
          style={[s.fill, { paddingTop: insets.top }]}
          testID="enrollment-loading"
        >
          <View style={s.bar} />
          <SkeletonPulse style={s.fill}>
            <View style={s.skeleton}>
              <Bone w="82%" h={26} />
              <Bone w="52%" h={26} style={s.skLine2} />
              <Bone w="70%" h={16} style={s.skSub} />
              <Bone w="100%" h={190} r={12} style={s.skBox} />
            </View>
            <View style={s.skFoot}>
              <View style={s.skTrack} />
              <View style={[s.skCta, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                <Bone w="100%" h={48} r={12} />
              </View>
            </View>
          </SkeletonPulse>
        </Animated.View>
      ) : null}

      {scene === 'welcome' && run ? (
        <Animated.View key="welcome" entering={SCENE_IN} exiting={SCENE_OUT} style={s.fill}>
          {/* Piano 009, anteprima 01: festa 170, logo accanto al nome, coriandoli B, «Andiamo» nera. */}
          <Moment
            art={ART.festa}
            title={name ? `Eccoti, ${name}!` : 'Eccoti!'}
            school={school ? { name: school, logoUrl: schoolLogoUrl, after: ' ti dà il benvenuto' } : null}
            line={welcomeLine(run.plan.steps.length)}
            cta={{ label: 'Andiamo', onPress: () => setScene('steps'), testID: 'enrollment-welcome-cta' }}
            confetti
            testID="enrollment-welcome"
          />
        </Animated.View>
      ) : null}

      {scene === 'resume' && run ? (
        <Animated.View key="resume" entering={SCENE_IN} exiting={SCENE_OUT} style={s.fill}>
          {/* Anteprima 02: un'icona sola, il fascicolo da completare (timbro grigio), e la CTA «Continua» (Tiziano, 15/12). */}
          <Moment
            art={ART.timbroGrigio}
            title={name ? `Rieccoti, ${name}` : 'Rieccoti'}
            line={`${remainingLabel(run.plan.steps.length)} ${resumeFromLine(run.plan.steps)}`}
            cta={{ label: 'Continua', onPress: () => setScene('steps'), testID: 'enrollment-resume-cta' }}
            testID="enrollment-resume"
          />
        </Animated.View>
      ) : null}

      {scene === 'steps' && run ? (
        <Animated.View key={`steps-${run.id}`} entering={SCENE_IN} style={s.fill}>
          <StepsRunner
            plan={run.plan}
            offset={run.offset}
            items={run.items}
            extraRedo={run.extraRedo}
            onEnd={() => void finishRun()}
            onPause={pause}
          />
        </Animated.View>
      ) : null}

      {scene === 'sent' ? (
        <Animated.View key="sent" entering={SCENE_IN} exiting={SCENE_OUT} style={s.fill}>
          {/* Anteprima 03: la busta, il fascicolo è partito. */}
          <Moment
            art={ART.busta}
            title={name ? `Inviato, ${name}` : 'Inviato'}
            line={school ? `Ora lo guarda ${school}.` : "Ora lo guarda l'autoscuola."}
            onPress={afterSmall}
            testID="enrollment-sent"
          />
        </Animated.View>
      ) : null}

      {scene === 'fixed' ? (
        <Animated.View key="fixed" entering={SCENE_IN} exiting={SCENE_OUT} style={s.fill}>
          {/* Anteprima 04: il timbro colorato con la spunta. */}
          <Moment
            art={VITA_ART.iscrizione}
            title={name ? `Sistemato, ${name}` : 'Sistemato'}
            line={fixedLine(fixedCount)}
            onPress={afterSmall}
            testID="enrollment-fixed"
          />
        </Animated.View>
      ) : null}

      {scene === 'waiting' && live && paused ? (
        <Animated.View key="paused" entering={SCENE_IN} style={s.fill}>
          <DossierPausedScreen
            state={paused}
            onStart={() => startPausedRun([...new Set(paused.items.map((i) => i.step))])}
            onOpen={(st) => startPausedRun([st])}
            refreshing={refreshing}
            onRefresh={() => void refresh()}
          />
        </Animated.View>
      ) : null}

      {scene === 'waiting' && live && !paused ? (
        <Animated.View key="waiting" entering={SCENE_IN} style={s.fill}>
          <WaitingRoom
            name={name}
            school={school}
            schoolLogoUrl={schoolLogoUrl}
            items={items}
            steps={plan.steps}
            stage={waitingStage(plan.steps.length, fixes.length)}
            fixes={fixes}
            onFix={() => {
              if (startRun(true)) setScene('steps');
            }}
            onContinue={() => {
              if (startRun(false, marker?.offset ?? 0)) setScene('steps');
            }}
            refreshing={refreshing}
            onRefresh={() => void refresh()}
          />
        </Animated.View>
      ) : null}

      {scene === 'approved' ? (
        <Animated.View key="approved" entering={SCENE_IN} style={s.fill}>
          {/* Anteprima 05: le chiavi, logo e nome dell'autoscuola, poi la frase grigia; coriandoli B. */}
          <Moment
            art={ART.chiavi}
            title={name ? `Ci siamo, ${name}!` : 'Ci siamo!'}
            school={school ? { name: school, logoUrl: schoolLogoUrl } : null}
            line={school ? 'Ti ha accolto. Si parte.' : 'Il tuo fascicolo è approvato. Si parte.'}
            cta={{ label: 'Entra', onPress: () => leaveFlow(0), testID: 'enrollment-approved-cta' }}
            confetti
            testID="enrollment-approved"
          />
        </Animated.View>
      ) : null}

      {scene === 'done' && end ? (
        <Animated.View key="done" entering={SCENE_IN} style={s.fill}>
          {/* Anteprime 06 («Fatto»: trofeo e coriandoli B) e 07 («A posto così»: timbro grigio, niente festa). */}
          <Moment
            art={end.party ? MORALE_ART.trofeo : ART.timbroGrigio}
            title={end.title}
            line={end.line}
            cta={{ label: 'Vai alla home', onPress: () => leaveFlow(), testID: 'enrollment-done-cta' }}
            confetti={end.party}
            testID={end.party ? 'dossier-done' : 'enrollment-calm'}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

/** Le icone 3D dei momenti (piano 009, anteprime approvate il 15/12/2026). */
const ART = {
  festa: require('../../../assets/icons3d-ai/festa.png'),
  timbroGrigio: require('../../../assets/icons3d-ai/timbro-grigio.png'),
  busta: require('../../../assets/icons3d-ai/busta.png'),
  chiavi: require('../../../assets/icons3d-ai/chiavi.png'),
};

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  fill: { flex: 1 },
  bar: { height: 58 },
  skeleton: { flex: 1, paddingHorizontal: 24, paddingTop: 12 },
  skLine2: { marginTop: 8 },
  skSub: { marginTop: 14 },
  skBox: { marginTop: 28 },
  skFoot: { backgroundColor: '#FFFFFF' },
  skTrack: { height: 4, backgroundColor: '#EBEBEB' },
  skCta: { paddingHorizontal: 24, paddingTop: 16 },
});
