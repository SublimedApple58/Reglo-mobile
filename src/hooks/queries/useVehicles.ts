import { useQuery } from '@tanstack/react-query';
import { useSession } from '../../context/SessionContext';
import { regloApi } from '../../services/regloApi';
import type { AutoscuolaVehicle } from '../../types/regloApi';
import { queryKeys, STALE_TIMES } from './queryKeys';

/** Mezzi dell'autoscuola, in cache persistita: «Veicoli» si apre già piena (piano 006 punto 4). */
export const useVehicles = () => {
  const { activeCompanyId } = useSession();

  return useQuery<AutoscuolaVehicle[]>({
    queryKey: queryKeys.vehicles(activeCompanyId),
    queryFn: async () => (await regloApi.getVehicles()) ?? [],
    enabled: !!activeCompanyId,
    staleTime: STALE_TIMES.vehicles,
  });
};
