import React, { useEffect, useRef } from 'react';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Moment } from '../../../src/components/v2';
import { MORALE_ART } from '../../../src/theme/moraleArt';
import * as Haptics from '../../../src/utils/haptics';

/** Quanto resta a schermo prima di tornare al fascicolo (un tocco chiude prima). */
const STAY_MS = 3800;

/**
 * m13 — il momento finale del fascicolo (piano 009, anteprima 11 approvata il
 * 15/12/2026): la linea del fascicolo piena e nera, il trofeo 170 con la
 * manciata di coriandoli (scelta B), «Fatto, Sara» e cosa manca, senza
 * bottoni. Si chiude da solo dopo poco, o con un tocco (lo dice la riga grigia
 * in fondo), e torna al fascicolo. Lo apre `useDoneMoment`.
 */
export default function DossierDoneScreen() {
  const router = useRouter();
  const { nome, riga } = useLocalSearchParams<{ nome?: string; riga?: string }>();
  const closed = useRef(false);

  const close = () => {
    if (closed.current) return;
    closed.current = true;
    router.back();
  };

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    const t = setTimeout(close, STAY_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const title = nome ? `Fatto, ${nome}` : 'Fatto';
  const line = riga || "Il fascicolo è completo ed è arrivato all'autoscuola.";
  return (
    <>
      <StatusBar style="dark" />
      <Moment
        art={MORALE_ART.trofeo}
        title={title}
        line={line}
        track
        hint="Tocca per tornare al fascicolo"
        onPress={close}
        pressLabel={`${title}. ${line} Tocca per tornare al fascicolo.`}
        confetti
        testID="dossier-done-screen"
      />
    </>
  );
}
