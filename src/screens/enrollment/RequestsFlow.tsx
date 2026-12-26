import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { Moment } from '../../components/v2';
import { useSession } from '../../context/SessionContext';
import { homeSheet } from '../../fascicolo/dossierFlow';
import { firstWord } from '../../fascicolo/doneMoment';
import type { EnrollStep } from '../../fascicolo/enrollment';
import { requestNoticeOf } from '../../fascicolo/redoNotice';
import { requestsOf, requestsRunSteps } from '../../fascicolo/requests';
import { useMyDossier } from '../../hooks/queries/useMyDossier';
import type { StudentDossierPayload } from '../../types/regloApi';
import * as Haptics from '../../utils/haptics';
import { StepsRunner } from './EnrollmentFlow';

/**
 * Piano 018, percorso breve (Tiziano 26/12/2026, dopo la prova con 2 richieste: foto e firma). Da 2 richieste in
 * su il tocco sul riepilogo «N cose da sistemare» apre QUI i soli passi chiesti, in fila e nell'ordine del
 * fascicolo normale, con la linea di avanzamento del percorso: è la stessa corsa di `EnrollmentFlow`
 * (`StepsRunner`: il contenuto esce, il guscio resta, la linea continua), senza le fasi dell'iscrizione.
 * Salvato un passo si va dritti al successivo; dopo l'ultimo «Inviato» (lo stesso momento dell'iscrizione) e si
 * torna in Home. La X esce subito: ogni passo salva da sé, quindi le voci fatte restano fatte e la card in Home
 * mostra quelle rimaste (il fascicolo si rilegge a ogni salvataggio). Con UNA richiesta resta il passo a sé.
 */
const SCENE_IN = FadeIn.duration(260).reduceMotion(ReduceMotion.Never);
const SCENE_OUT = FadeOut.duration(180).reduceMotion(ReduceMotion.Never);
/** «Inviato» se ne va da solo, come nell'iscrizione (un tocco lo accorcia). */
const SENT_MS = 2200;
const BUSTA = require('../../../assets/icons3d-ai/busta.png');

type Run = { steps: EnrollStep[]; data: StudentDossierPayload };

export function RequestsFlow() {
  const router = useRouter();
  const { user, activeCompanyId, companies } = useSession();
  const dossier = useMyDossier();
  const name = firstWord(user?.name);
  const school = companies.find((c) => c.id === activeCompanyId)?.name ?? null;

  // I passi si decidono UNA volta, all'apertura, sul fascicolo in cache (la card in Home l'ha appena mostrato):
  // salvando, le richieste escono dal fascicolo, ma la corsa e i motivi restano quelli dell'apertura.
  const [run] = useState<Run | null>(() => {
    const data = dossier.data;
    const steps = requestsRunSteps(requestsOf(data));
    return data && steps ? { steps: steps as EnrollStep[], data } : null;
  });
  const [scene, setScene] = useState<'steps' | 'sent'>('steps');
  const left = useRef(false);

  const leave = useCallback(() => {
    if (left.current) return;
    left.current = true;
    router.back();
  }, [router]);

  // Niente da fare (richieste già chiuse altrove): si torna in Home.
  useEffect(() => {
    if (!run) leave();
  }, [leave, run]);

  const noticeFor = useCallback((step: EnrollStep) => (run ? requestNoticeOf(run.data, step)?.text ?? null : null), [run]);

  const finish = useCallback(async () => {
    // L'ultimo passo ha già riletto il fascicolo salvando; una rilettura in più non fa male e tiene la Home giusta.
    await dossier.refetch().catch(() => null);
    setScene('sent');
  }, [dossier]);

  useEffect(() => {
    if (scene !== 'sent') return undefined;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    const t = setTimeout(leave, SENT_MS);
    return () => clearTimeout(t);
  }, [leave, scene]);

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      {scene === 'steps' && run ? (
        <View style={s.fill}>
          <StepsRunner
            plan={{ steps: run.steps, doneBefore: 0 }}
            offset={0}
            items={[]}
            extraRedo={[]}
            phases={false}
            noticeFor={noticeFor}
            sheetFor={homeSheet}
            onEnd={() => void finish()}
            onPause={leave}
          />
        </View>
      ) : null}
      {scene === 'sent' ? (
        <Animated.View key="sent" entering={SCENE_IN} exiting={SCENE_OUT} style={s.fill}>
          <Moment
            art={BUSTA}
            title={name ? `Inviato, ${name}` : 'Inviato'}
            line={school ? `Ora lo guarda ${school}.` : "Ora lo guarda l'autoscuola."}
            onPress={leave}
            testID="requests-sent"
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  fill: { flex: 1 },
});
