import { useQuery } from '@tanstack/react-query';
import { useSession } from '../../context/SessionContext';
import { regloApi } from '../../services/regloApi';
import type { AutoscuolaInstructor, InstructorHoursRange, InstructorsOverview } from '../../types/regloApi';
import { queryKeys, STALE_TIMES } from './queryKeys';

/**
 * Piano titolare/001 fase 2: istruttori dell'autoscuola (anche i non attivi), in cache persistita: elenco e scheda si
 * aprono subito coi dati dell'ultima volta e si aggiornano in sottofondo.
 */
export const useInstructorsList = () => {
  const { activeCompanyId } = useSession();
  return useQuery<AutoscuolaInstructor[]>({
    queryKey: queryKeys.instructors(activeCompanyId),
    queryFn: async () => (await regloApi.getInstructors()) ?? [],
    enabled: !!activeCompanyId,
    staleTime: STALE_TIMES.instructorBlocks,
  });
};

/** Email e malattie/ferie (dalle ultime due settimane) di tutti gli istruttori, una lettura sola. */
export const useInstructorsOverview = () => {
  const { activeCompanyId } = useSession();
  return useQuery<InstructorsOverview>({
    queryKey: queryKeys.instructorsOverview(activeCompanyId),
    queryFn: async () => (await regloApi.getInstructorsOverview()) ?? { emails: {}, blocks: [] },
    enabled: !!activeCompanyId,
    staleTime: STALE_TIMES.instructorBlocks,
  });
};

/** Ore di guida di TUTTI gli istruttori nel periodo (il titolare non passa `instructorId`). */
export const useTeamHours = (from: string, to: string) => {
  const { activeCompanyId } = useSession();
  return useQuery<InstructorHoursRange[]>({
    queryKey: queryKeys.teamHours(activeCompanyId, { from, to }),
    queryFn: async () => (await regloApi.getInstructorHoursRange({ from, to })) ?? [],
    enabled: !!activeCompanyId && !!from && !!to,
    staleTime: STALE_TIMES.instructorHours,
  });
};
