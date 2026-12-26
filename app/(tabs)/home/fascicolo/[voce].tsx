import React, { useEffect, useRef } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FascicoloScreen } from '../../../../src/screens/FascicoloScreen';
import { dossierKeyFromSlug, dossierScreenFor } from '../../../../src/fascicolo/links';
import { useMyDossier } from '../../../../src/hooks/queries/useMyDossier';
import { View } from 'react-native';
import { stepOfItem } from '../../../../src/fascicolo/access';
import { isRequestsScope, requestOpensStep } from '../../../../src/fascicolo/requests';
import { dossierStepRoute } from '../../../../src/components/fascicolo/DossierHomeEntry';
import { V2 } from '../../../../src/theme/v2';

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
  // Piano 018: con le sole richieste della segreteria il fascicolo non si mostra: il link apre il passo solo se
  // quella voce è chiesta, altrimenti la Home.
  const requests = isRequestsScope(dossier.data);
  const askedStep = key ? stepOfItem(key, campo ?? null) : null;

  useEffect(() => {
    if (opened.current || !requests) return;
    opened.current = true;
    if (requestOpensStep(dossier.data, askedStep)) router.replace(dossierStepRoute(askedStep!) as never);
    else if (router.canGoBack()) router.back();
    else router.navigate('/(tabs)/home');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requests]);

  useEffect(() => {
    if (opened.current || !target || requests) return;
    if (needsItem && (!dossier.isFetchedAfterMount || !hasItem)) return;
    opened.current = true;
    router.push(target);
    // Solo all'arrivo: tornando indietro resta il fascicolo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, needsItem, hasItem, dossier.isFetchedAfterMount]);

  if (requests) return <View style={{ flex: 1, backgroundColor: V2.bg }} />;
  return <FascicoloScreen focus={key} />;
}
