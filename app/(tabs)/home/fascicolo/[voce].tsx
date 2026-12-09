import React, { useEffect, useRef } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FascicoloScreen } from '../../../../src/screens/FascicoloScreen';
import { dossierKeyFromSlug, dossierScreenFor } from '../../../../src/fascicolo/links';
import { useMyDossier } from '../../../../src/hooks/queries/useMyDossier';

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
  // REG-860: la voce «genitore» c'è solo per i minorenni (la decide il server):
  // il passo si apre solo se la voce è nel fascicolo fresco.
  const needsItem = key === 'guardian';
  const dossier = useMyDossier();
  const hasItem =
    !!dossier.data && dossier.data.enabled && dossier.data.items.some((i) => i.key === key);
  const opened = useRef(false);

  useEffect(() => {
    if (opened.current || !target) return;
    if (needsItem && (!dossier.isFetchedAfterMount || !hasItem)) return;
    opened.current = true;
    router.push(target);
    // Solo all'arrivo: tornando indietro resta il fascicolo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, needsItem, hasItem, dossier.isFetchedAfterMount]);

  return <FascicoloScreen focus={key} />;
}
