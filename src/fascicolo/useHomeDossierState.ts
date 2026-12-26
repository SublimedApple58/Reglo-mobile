import { useEffect, useMemo, useRef, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import type { StudentDossierPayload } from '../types/regloApi';
import type { DossierHomeState } from '../screens/allievoHome/homeModel';
import { homeDossierState } from './access';
import { takeLastRequestSent } from './requestSent';

/** Quanto resta «Inviato» prima che la card se ne vada (cambio di testo in dissolvenza, poi via). */
const SENT_MS = 1800;

/** La card «Inviato» al posto dell'ultima richiesta (piano 018, domanda 5: niente momento a pagina intera). */
export const sentState = (step: string): DossierHomeState => ({
  requests: true,
  // L'etichetta non è più «Te lo chiede la segreteria»: la cosa è fatta.
  redo: { step, title: 'Inviato', reason: 'La segreteria lo ricontrolla', label: 'Fatto', ask: 'sent' },
  missing: [],
});

/**
 * Lo stato del fascicolo per la Home (`homeDossierState`) più, piano 018, «Inviato»: salvata l'ultima richiesta
 * della segreteria, al ritorno in Home la card dice «Inviato» per un attimo e poi se ne va. Si decide quando la Home
 * torna in primo piano (il passo rilegge il fascicolo mentre è ancora aperto sopra la Home).
 */
export function useHomeDossierState(payload: StudentDossierPayload | null | undefined): DossierHomeState | null {
  const base = useMemo(() => homeDossierState(payload), [payload]);
  const focused = useIsFocused();
  const [sent, setSent] = useState<DossierHomeState | null>(null);
  // C'erano delle richieste: se spariscono salvando, al ritorno si dice «Inviato».
  const hadRequests = useRef(false);
  if (base?.requests) hadRequests.current = true;

  useEffect(() => {
    if (base) {
      setSent(null);
      return;
    }
    if (!focused || !hadRequests.current) return;
    hadRequests.current = false;
    const step = takeLastRequestSent();
    if (!step) return;
    setSent(sentState(step));
    const t = setTimeout(() => setSent(null), SENT_MS);
    // Uscendo dalla Home prima della fine «Inviato» non resta appeso.
    return () => {
      clearTimeout(t);
      setSent(null);
    };
  }, [base, focused]);

  return base ?? sent;
}
