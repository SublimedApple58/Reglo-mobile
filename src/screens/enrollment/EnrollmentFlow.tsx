import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Alert, BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import type { Href } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import Animated, { FadeIn, FadeOut, ReduceMotion, runOnJS, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ClayButton } from '../../components/clay';
import { CalmMoment, Confetti, DoneMoment, WelcomeMoment } from '../../components/fascicolo/Celebration';
import { SkeletonBlock } from '../../components/Skeleton';
import { useSession } from '../../context/SessionContext';
import { DossierFlowProvider, type DossierFlowValue, type DossierSheet } from '../../fascicolo/dossierFlow';
import { doneMomentLine, firstWord, studentOpenCount } from '../../fascicolo/doneMoment';
import {
  enrollmentPlan,
  enrollmentProgress,
  welcomeLine,
  type EnrollStepKey,
  type EnrollmentPlan,
} from '../../fascicolo/enrollment';
import { enrollmentStore, useEnrollment } from '../../fascicolo/enrollmentStore';
import { dossierFixes, fixNotice, fixedLine } from '../../fascicolo/redo';
import { ContractStep } from '../../fascicolo/steps/ContractStep';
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
import { VITA_ART } from '../../theme/vitaArt';
import type { StudentDossierItem } from '../../types/regloApi';
import * as Haptics from '../../utils/haptics';

/**
 * Flusso unico (10/12/2026) — il secondo tempo della registrazione: «I tuoi
 * documenti». Col modulo Gestionale acceso, dopo «Tutto giusto?» (o dopo il
 * primo accesso) l'allievo resta nello stesso percorso: i passi del fascicolo
 * uno dopo l'altro, la stessa linea di avanzamento, il benvenuto all'inizio e
 * la festa alla fine.
 *
 * - I passi li decide il fascicolo del server (`enrollmentPlan`): quelli già
 *   salvati non si rifanno. È così che funziona la ripresa: ogni passo salva
 *   subito, e riaprendo l'app (o da un altro telefono) si riparte dal primo
 *   che manca.
 * - Si sta qui finché c'è il segno «iscrizione in corso» (`enrollmentStore`):
 *   lo spengono «Continua dopo» e la fine. È l'AuthGate a portare qui e a
 *   riportare alla home.
 * Vedi docs/features/flusso-unico.md.
 */

type Scene = 'loading' | 'welcome' | 'resume' | 'steps' | 'done' | 'fixed';

const SCENE_IN = FadeIn.duration(260).reduceMotion(ReduceMotion.Never);
const SCENE_OUT = FadeOut.duration(180).reduceMotion(ReduceMotion.Never);
const RESUME_MS = 1700;
/** «Sistemato»: un momento piccolo, poi si torna alla home da soli. */
const FIXED_MS = 2200;

const sheet = (name: DossierSheet) => `/iscrizione/${name}` as Href;

function StepFor({ step }: { step: EnrollStepKey }) {
  switch (step) {
    case 'tax':
      return <TaxCardStep />;
    case 'document':
      return <IdentityDocumentStep />;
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

/** Cosa dire alla fine: festa se all'allievo non resta niente, altrimenti cosa manca. */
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
      ? 'Ti manca solo il certificato medico: lo aggiungi dalla home quando ce l\'hai.'
      : 'Quello che manca lo trovi nella home, in «Il tuo fascicolo».',
  };
}

export function EnrollmentFlow() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { user, activeCompanyId } = useSession();
  const { marker } = useEnrollment();
  const dossier = useMyDossier();
  const name = firstWord(user?.name);

  const [scene, setScene] = useState<Scene>('loading');
  const [plan, setPlan] = useState<EnrollmentPlan | null>(null);
  const [index, setIndex] = useState(0);
  const [enterDirection, setEnterDirection] = useState<1 | -1>(1);
  const [end, setEnd] = useState<ReturnType<typeof closing> | null>(null);
  const offset = marker?.offset ?? 0;
  const opening = useRef(marker?.fresh ? 'welcome' : marker?.quiet || marker?.fix ? 'steps' : 'resume');
  // «Da sistemare» (REG-865): solo i passi che la segreteria ha rimandato, in fila.
  const fixing = useRef(marker?.fix === true);

  const fresh = dossier.isFetchedAfterMount ? dossier.data : undefined;
  const items = useMemo(() => (fresh && fresh.enabled ? fresh.items : []), [fresh]);

  /** Fuori dal percorso: si spegne il segno e l'AuthGate porta alla home. */
  const leaveFlow = useCallback(
    (openCount?: number) => {
      // La home non deve rifare il suo momento finale per quello che è successo qui.
      if (activeCompanyId && openCount !== undefined) noteDossierOpenCount(activeCompanyId, openCount);
      void enrollmentStore.stop();
    },
    [activeCompanyId],
  );

  // I passi si decidono una volta, all'apertura, sul fascicolo fresco.
  useEffect(() => {
    if (plan || !fresh) return;
    if (!fresh.enabled) {
      leaveFlow();
      return;
    }
    const fixes = dossierFixes(fresh.items);
    if (fixing.current && fixes.length === 0) fixing.current = false;
    const next = fixing.current ? { steps: fixes.map((f) => f.step), doneBefore: 0 } : enrollmentPlan(fresh.items);
    if (next.steps.length === 0) {
      leaveFlow(studentOpenCount(fresh.items));
      return;
    }
    setPlan(next);
    setScene(opening.current as Scene);
  }, [fresh, plan, leaveFlow]);

  // «Rieccoti» se ne va da solo (un tocco lo accorcia).
  useEffect(() => {
    if (scene !== 'resume') return;
    const t = setTimeout(() => setScene('steps'), RESUME_MS);
    return () => clearTimeout(t);
  }, [scene]);

  // «Sistemato» si chiude da solo.
  useEffect(() => {
    if (scene !== 'fixed') return;
    const t = setTimeout(() => leaveFlow(), FIXED_MS);
    return () => clearTimeout(t);
  }, [scene, leaveFlow]);

  useEffect(() => {
    if (scene === 'welcome' || scene === 'done' || scene === 'fixed') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    }
  }, [scene]);

  // ── Da un passo all'altro: il contenuto esce, il guscio resta, la linea continua ──
  const total = plan?.steps.length ?? 0;
  const progressAt = useCallback(
    (i: number) => enrollmentProgress({ offset, doneBefore: plan?.doneBefore ?? 0, total, index: i }),
    [offset, plan, total],
  );
  const leaving = useSharedValue(0);
  const leaveDirection = useSharedValue(1);
  const fromProgress = useRef(0);
  const moving = useRef(false);
  const indexRef = useRef(0);
  indexRef.current = index;

  // La linea del primo passo parte da dove era arrivata «Chi sei».
  if (plan && fromProgress.current === 0) {
    const before = offset + plan.doneBefore;
    fromProgress.current = before / Math.max(before + total, 1);
  }

  const finish = useCallback(async () => {
    const latest = await dossier.refetch().catch(() => null);
    const data = latest?.data && latest.data.enabled ? latest.data.items : items;
    let guardian: string | null = null;
    if (data.some((i) => i.key === 'guardian' && i.state === 'waiting')) {
      const g = await queryClient
        .fetchQuery({ queryKey: ['student-guardian', activeCompanyId], queryFn: () => regloApi.getMyGuardian(), staleTime: 60_000 })
        .catch(() => null);
      guardian = firstWord(g?.guardian?.name);
    }
    if (activeCompanyId) noteDossierOpenCount(activeCompanyId, studentOpenCount(data));
    // Una voce rimandata e rifatta non è la fine dell'iscrizione: niente festa intera.
    if (fixing.current) {
      // Rimandati gli stessi dati di prima la richiesta resta aperta: niente «Sistemato», la card in home lo dice.
      if (dossierFixes(data).length > 0) leaveFlow(studentOpenCount(data));
      else setScene('fixed');
      return;
    }
    setEnd(closing(data, name, guardian));
    setScene('done');
  }, [activeCompanyId, dossier, items, leaveFlow, name, queryClient]);

  const commit = useCallback(
    (to: number, dir: 1 | -1) => {
      fromProgress.current = progressAt(indexRef.current);
      if (to >= total) {
        void finish();
        return;
      }
      setEnterDirection(dir);
      setIndex(to);
    },
    [finish, progressAt, total],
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

  const pause = useCallback(() => {
    Alert.alert('Vuoi fermarti qui?', 'Quello che hai fatto è salvato. Riparti da questo passo quando vuoi, dalla home.', [
      { text: 'Resta', style: 'cancel' },
      { text: 'Continua dopo', onPress: () => leaveFlow(studentOpenCount(items) || 1) },
    ]);
  }, [items, leaveFlow]);

  // Android: il tasto indietro non esce dal percorso senza chiedere.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (scene === 'steps') {
        if (indexRef.current > 0) move(indexRef.current - 1, -1);
        else pause();
      }
      return true;
    });
    return () => sub.remove();
  }, [move, pause, scene]);

  // Il motivo della segreteria per il passo a schermo (anche fuori da «Da sistemare», se la voce è rimandata).
  const stepKey = plan?.steps[index];
  const notice = useMemo(() => {
    const fix = dossierFixes(items).find((f) => f.step === stepKey);
    return fix ? fixNotice(fix) : null;
    // Il motivo è quello dell'apertura del passo: rifatta la voce il fascicolo si aggiorna, ma il passo sta uscendo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepKey, plan]);

  const flow = useMemo<DossierFlowValue>(
    () => ({
      notice,
      progress: progressAt(index),
      fromProgress: fromProgress.current,
      enterDirection,
      leaving,
      leaveDirection,
      done: () => move(indexRef.current + 1, 1),
      later: () => move(indexRef.current + 1, 1),
      back: index > 0 ? () => move(indexRef.current - 1, -1) : undefined,
      close: pause,
      sheet,
    }),
    [enterDirection, index, leaveDirection, leaving, move, notice, pause, progressAt],
  );

  const bottom = Math.max(insets.bottom, 16) + 8;
  const step = plan?.steps[index];

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      {scene === 'loading' ? (
        <View style={[s.fill, { paddingTop: insets.top }]} testID="enrollment-loading">
          <View style={s.bar} />
          <View style={s.track} />
          <View style={s.skeleton}>
            <SkeletonBlock width={64} height={64} radius={18} />
            <SkeletonBlock width="72%" height={30} />
            <SkeletonBlock width="56%" height={16} />
          </View>
        </View>
      ) : null}

      {scene === 'welcome' && plan ? (
        <Animated.View key="welcome" entering={SCENE_IN} exiting={SCENE_OUT} style={[s.fill, { paddingTop: insets.top, paddingBottom: bottom }]}>
          <WelcomeMoment name={name} line={welcomeLine(plan.steps.length)} />
          <Confetti count={26} delayMs={260} />
          <View style={s.cta}>
            <ClayButton
              title="Andiamo"
              onPress={() => {
                enrollmentStore.seen();
                setScene('steps');
              }}
              testID="enrollment-welcome-cta"
            />
          </View>
        </Animated.View>
      ) : null}

      {scene === 'resume' && plan ? (
        <Animated.View key="resume" entering={SCENE_IN} exiting={SCENE_OUT} style={[s.fill, { paddingTop: insets.top, paddingBottom: bottom }]}>
          <Pressable style={s.fill} onPress={() => setScene('steps')} accessibilityRole="button" testID="enrollment-resume">
            <CalmMoment title={name ? `Rieccoti, ${name}` : 'Rieccoti'} line={remainingLabel(plan.steps.length)} />
          </Pressable>
        </Animated.View>
      ) : null}

      {scene === 'steps' && plan && step ? (
        <Animated.View key="steps" entering={SCENE_IN} style={s.fill}>
          <DossierFlowProvider value={flow}>
            <StepFor key={step} step={step} />
          </DossierFlowProvider>
        </Animated.View>
      ) : null}

      {scene === 'fixed' ? (
        <Animated.View key="fixed" entering={SCENE_IN} style={[s.fill, { paddingTop: insets.top, paddingBottom: bottom }]}>
          <Pressable style={s.fill} onPress={() => leaveFlow()} accessibilityRole="button" testID="enrollment-fixed">
            <CalmMoment
              art={VITA_ART.cartellina}
              title={name ? `Sistemato, ${name}` : 'Sistemato'}
              line={fixedLine(total)}
            />
          </Pressable>
        </Animated.View>
      ) : null}

      {scene === 'done' && end ? (
        <Animated.View key="done" entering={SCENE_IN} style={[s.fill, { paddingTop: insets.top, paddingBottom: bottom }]}>
          {end.party ? <DoneMoment title={end.title} line={end.line} /> : <CalmMoment title={end.title} line={end.line} />}
          {end.party ? <Confetti /> : null}
          <View style={s.cta}>
            <ClayButton title="Vai alla home" onPress={() => leaveFlow()} testID="enrollment-done-cta" />
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  fill: { flex: 1 },
  bar: { height: 56 },
  track: { height: 2, marginHorizontal: 20, borderRadius: 1, backgroundColor: 'rgba(17,17,17,0.08)' },
  skeleton: { paddingHorizontal: 24, paddingTop: 28, gap: 14 },
  cta: { paddingHorizontal: 24, paddingTop: 10 },
});
