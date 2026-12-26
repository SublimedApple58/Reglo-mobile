import { useEffect } from 'react';
import { useRouter, type Href } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { useSession } from '../context/SessionContext';
import { regloApi } from '../services/regloApi';
import type { StudentDossierPayload } from '../types/regloApi';
import { doneMomentLine, firstWord, shouldShowDoneMoment, studentOpenCount } from './doneMoment';

/**
 * m13 — apre il momento finale quando l'ultima voce dell'allievo diventa fatta
 * (si torna dal passo e il fascicolo fresco non ha più niente da fare).
 *
 * Conta solo la schermata in primo piano: il passo aggiorna il fascicolo prima
 * di chiudersi, e il momento non deve aprirsi sopra il passo. Il conteggio
 * precedente sta fuori dai componenti (home e «Il tuo fascicolo» possono
 * essere montate insieme: si apre una volta sola).
 */
const lastOpen = new Map<string, number>();

/**
 * Flusso unico (10/12): il percorso della registrazione ha il suo finale. Quando
 * ne esce dice alla home a che punto è il fascicolo, così il momento non si
 * ripete (né scatta per quello che è stato fatto lì dentro).
 */
export const noteDossierOpenCount = (companyId: string, open: number) => {
  lastOpen.set(companyId, open);
};

export function useDoneMoment(data: StudentDossierPayload | undefined) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { activeCompanyId, user } = useSession();
  const focused = useIsFocused();

  useEffect(() => {
    if (!focused || !activeCompanyId || !data || !data.enabled) return;
    // Piano 018: le sole richieste della segreteria non hanno il momento «fascicolo completo» (Tiziano 26/12):
    // dopo l'ultima la card dice «Inviato» (`useHomeDossierState`). Il conteggio non vale per il fascicolo di poi.
    if (data.scope === 'requests') {
      lastOpen.delete(activeCompanyId);
      return;
    }
    const now = studentOpenCount(data.items);
    const before = lastOpen.get(activeCompanyId);
    lastOpen.set(activeCompanyId, now);
    if (!shouldShowDoneMoment(before, now)) return;

    const items = data.items;
    const open = async () => {
      let guardian: string | null = null;
      if (items.some((i) => i.key === 'guardian' && i.state === 'waiting')) {
        // Lo stesso dato del passo genitore (di solito già in cache).
        const g = await queryClient
          .fetchQuery({ queryKey: ['student-guardian', activeCompanyId], queryFn: () => regloApi.getMyGuardian(), staleTime: 60_000 })
          .catch(() => null);
        guardian = firstWord(g?.guardian?.name);
      }
      router.push({
        pathname: '/(tabs)/home/fascicolo-fatto',
        params: { nome: firstWord(user?.name) ?? '', riga: doneMomentLine(items, guardian) },
      } as Href);
    };
    void open();
  }, [focused, activeCompanyId, data, queryClient, router, user?.name]);
}
