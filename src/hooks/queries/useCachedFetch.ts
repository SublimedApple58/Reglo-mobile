import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../context/SessionContext';
import { regloApi } from '../../services/regloApi';
import { queryKeys, STALE_TIMES } from './queryKeys';

/**
 * Letture «una tantum» (fogli che caricano al montaggio, picker aperti da un
 * tocco) che passano dalla cache persistita delle query: se il dato è fresco
 * arriva subito, senza rete né skeleton (piano 006 punto 4, «nessun fetch al
 * tocco»); altrimenti si scarica e la cache si aggiorna per la volta dopo.
 */
export const useCachedFetch = () => {
  const queryClient = useQueryClient();
  const { activeCompanyId } = useSession();

  const instructorSettings = useCallback(
    () =>
      queryClient.fetchQuery({
        queryKey: queryKeys.instructorSettings(activeCompanyId),
        queryFn: () => regloApi.getInstructorSettings(),
        staleTime: STALE_TIMES.instructorSettings,
      }),
    [queryClient, activeCompanyId],
  );

  const vehicles = useCallback(
    () =>
      queryClient.fetchQuery({
        queryKey: queryKeys.vehicles(activeCompanyId),
        queryFn: async () => (await regloApi.getVehicles()) ?? [],
        staleTime: STALE_TIMES.vehicles,
      }),
    [queryClient, activeCompanyId],
  );

  // Lettura sincrona della cache (per il primo disegno: il foglio parte già pieno, nemmeno un fotogramma di
  // scheletro); `undefined` se non c'è ancora niente.
  const peekInstructorSettings = useCallback(
    () => queryClient.getQueryData<Awaited<ReturnType<typeof regloApi.getInstructorSettings>>>(queryKeys.instructorSettings(activeCompanyId)),
    [queryClient, activeCompanyId],
  );
  const peekVehicles = useCallback(
    () => queryClient.getQueryData<Awaited<ReturnType<typeof regloApi.getVehicles>>>(queryKeys.vehicles(activeCompanyId)),
    [queryClient, activeCompanyId],
  );

  return { instructorSettings, vehicles, peekInstructorSettings, peekVehicles };
};
