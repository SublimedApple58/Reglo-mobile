import React, { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FascicoloScreen } from '../../../../src/screens/FascicoloScreen';
import { dossierKeyFromSlug, dossierScreenFor } from '../../../../src/fascicolo/links';

/**
 * REG-877 — link diretto a una voce del fascicolo (e a un suo campo):
 *   /home/fascicolo/<voce>?campo=<campo>
 * Destinazione degli avvisi «correggi questo dato» (003 #20). Se la voce ha
 * già la sua schermata la apre sopra il fascicolo; altrimenti mostra il
 * fascicolo con quella riga in vista.
 */
export default function FascicoloVoceRoute() {
  const router = useRouter();
  const { voce, campo } = useLocalSearchParams<{ voce?: string; campo?: string }>();
  const key = dossierKeyFromSlug(voce);
  const target = key ? dossierScreenFor(key, campo ?? null) : null;

  useEffect(() => {
    if (target) router.push(target);
    // Solo all'arrivo: tornando indietro resta il fascicolo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <FascicoloScreen focus={key} />;
}
