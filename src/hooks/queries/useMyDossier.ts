import { useQuery } from '@tanstack/react-query';
import { useSession } from '../../context/SessionContext';
import { regloApi } from '../../services/regloApi';
import { RegloApiError } from '../../services/apiClient';
import type { StudentDossierPayload } from '../../types/regloApi';
import { isStudent as isStudentRole } from '../../utils/roles';
import { queryKeys, STALE_TIMES } from './queryKeys';

/**
 * REG-862 — il fascicolo dell'allievo. Con il modulo «Gestionale» spento (o un
 * backend che non ha ancora la route) la risposta è `enabled: false` e l'app
 * resta com'era: nessuna card, nessuna schermata.
 */
export const useMyDossier = (options?: { /** «In attesa di conferma»: si rilegge da solo ogni tanto. */ refetchInterval?: number | false }) => {
  const { activeCompanyId, autoscuolaRole } = useSession();
  const isStudent = isStudentRole(autoscuolaRole);

  return useQuery<StudentDossierPayload>({
    queryKey: queryKeys.studentDossier(activeCompanyId),
    queryFn: async () => {
      try {
        return await regloApi.getMyDossier();
      } catch (e) {
        // Backend vecchio senza la route (404) o accesso non da allievo (403): come a modulo spento.
        if (dossierOff(e)) return { enabled: false };
        // REG-981: un errore di rete o del server NON vale «modulo spento», se no un allievo col via tolto (o
        // ancora in attesa) entrerebbe nella home a ogni intoppo. Si lascia l'errore a react-query, che tiene
        // l'ultimo fascicolo buono (cache persistita) e riprova.
        throw e;
      }
    },
    enabled: !!activeCompanyId && isStudent,
    staleTime: STALE_TIMES.studentDossier,
    // Al ritorno sulla home (dopo foto o firma) il conteggio si aggiorna.
    refetchOnMount: 'always',
    refetchInterval: options?.refetchInterval ?? false,
  });
};

/** Il fascicolo solo se il modulo è acceso. */
export const useEnabledDossier = () => {
  const query = useMyDossier();
  const data = query.data && query.data.enabled ? query.data : null;
  return { dossier: data, loading: query.isLoading, refetch: query.refetch };
};

/** Le risposte che vogliono dire «niente fascicolo qui» (non un intoppo). */
export const dossierOff = (e: unknown) => e instanceof RegloApiError && (e.status === 404 || e.status === 403);
