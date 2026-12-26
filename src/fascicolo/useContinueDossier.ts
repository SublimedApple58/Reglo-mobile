import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { useSession } from '../context/SessionContext';
import { useMyDossier } from '../hooks/queries/useMyDossier';
import { enrollmentPlan } from './enrollment';
import { enrollmentStore } from './enrollmentStore';
import { isRequestsScope } from './requests';

/**
 * Flusso unico (10/12/2026) — «Continua» della card «Il tuo fascicolo» in
 * home. Non è un secondo flusso: se all'allievo restano dei passi rientra
 * nello stesso percorso della registrazione (`app/iscrizione`), dal primo che
 * manca. Se non gli resta niente da fare (aspetta il genitore o la
 * segreteria) si apre l'elenco delle voci, per vedere a che punto è.
 */
export function useContinueDossier() {
  const router = useRouter();
  const { user } = useSession();
  const { data } = useMyDossier();
  return useCallback(() => {
    // Piano 018: con le sole richieste della segreteria non c'è né percorso né elenco: le richieste stanno in Home.
    if (isRequestsScope(data)) {
      router.navigate('/(tabs)/home');
      return;
    }
    const items = data && data.enabled ? data.items : [];
    if (user?.id && enrollmentPlan(items).steps.length > 0) {
      void enrollmentStore.start({ userId: user.id, offset: 0, quiet: true });
      return;
    }
    router.push('/(tabs)/home/fascicolo');
  }, [data, router, user?.id]);
}
