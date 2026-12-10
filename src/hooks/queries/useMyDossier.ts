import { useQuery } from '@tanstack/react-query';
import { useSession } from '../../context/SessionContext';
import { regloApi } from '../../services/regloApi';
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
      } catch {
        // Backend vecchio (404) o errore: come a modulo spento, mai una card rotta.
        return { enabled: false };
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
