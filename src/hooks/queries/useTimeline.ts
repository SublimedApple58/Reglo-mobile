import { useQuery } from '@tanstack/react-query';
import { useSession } from '../../context/SessionContext';
import { fetchMyTimeline, fetchStudentTimeline, type StudentPhaseKey } from '../../services/timeline';
import type { TimelinePayload } from '../../types/regloApi';
import { isStudent as isStudentRole } from '../../utils/roles';
import { useStudentPhase } from '../useStudentPhase';
import { queryKeys, STALE_TIMES } from './queryKeys';

/**
 * «Il tuo percorso» (piano allievi/005). Cache persistita come il resto (il foglio e le anteprime hanno i dati al
 * primo disegno): niente chiamate al tocco, la Home la legge e il foglio la ritrova pronta.
 * `null` = niente timeline per questa autoscuola o backend senza endpoint in produzione: gli ingressi spariscono.
 */
export const useMyTimeline = () => {
  const { activeCompanyId, autoscuolaRole } = useSession();
  const { phase } = useStudentPhase();
  const key = (phase ?? 'PRATICA') as StudentPhaseKey;
  return useQuery<TimelinePayload | null>({
    queryKey: queryKeys.timelineMe(activeCompanyId, key),
    queryFn: () => fetchMyTimeline(key),
    enabled: !!activeCompanyId && isStudentRole(autoscuolaRole) && !!phase,
    staleTime: STALE_TIMES.timeline,
  });
};

export const useStudentTimeline = (studentId: string | null | undefined) => {
  const { activeCompanyId } = useSession();
  return useQuery<TimelinePayload | null>({
    queryKey: queryKeys.timelineStudent(activeCompanyId, studentId ?? null),
    queryFn: () => fetchStudentTimeline(String(studentId)),
    enabled: !!activeCompanyId && !!studentId,
    staleTime: STALE_TIMES.timeline,
  });
};
