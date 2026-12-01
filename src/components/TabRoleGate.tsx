import React from 'react';
import { Redirect } from 'expo-router';
import { useSession } from '../context/SessionContext';
import { homeRouteFor, tabAllowedFor, type GuardedTab } from '../utils/roles';

/**
 * REG-821 — guardia di ruolo di una tab: da chiamare nel layout della tab,
 * dopo gli altri hook. Se il ruolo non può starci restituisce il rimando alla
 * sua home (da rendere al posto dello stack, così le schermate non montano e
 * non parte nessuna chiamata); altrimenti `null`.
 */
export function useTabRoleGate(tab: GuardedTab): React.ReactElement | null {
  const { autoscuolaRole } = useSession();
  if (tabAllowedFor(tab, autoscuolaRole)) return null;
  // Senza ruolo (uscita in corso) non si mostra niente: ci pensa l'AuthGate.
  if (!autoscuolaRole) return <></>;
  return <Redirect href={homeRouteFor(autoscuolaRole)} />;
}
