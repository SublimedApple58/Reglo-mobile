import React from 'react';
import { Redirect } from 'expo-router';
import { useSession } from '../src/context/SessionContext';
import { homeRouteFor } from '../src/utils/roles';

/**
 * Prima rotta all'avvio. Va DRITTA dove l'`AuthGate` porterebbe comunque
 * (login, scelta autoscuola, onboarding, home), senza passare dalla home.
 *
 * Bug «immagini scambiate» (30/11/2026): prima si andava sempre alla home, e
 * l'`AuthGate` rimandava subito al login o all'onboarding. La home dell'allievo
 * restava montata per un istante con la copertina ancora in caricamento; su iOS
 * la vista nativa dell'immagine veniva riusata per il logo del login o per
 * l'icona dell'onboarding e la copertina, arrivata in ritardo, ci finiva sopra.
 * Vedi docs/features/immagini-scambiate.md.
 */
export default function Index() {
  const { autoscuolaRole, status, onboarding } = useSession();
  if (status === 'loading') return null;
  if (status === 'unauthenticated') return <Redirect href="/(auth)/login" />;
  if (status === 'company_select') return <Redirect href="/(auth)/company-select" />;
  // Senza ruolo l'`AuthGate` rilegge `/me` (o esce): niente home nel frattempo.
  if (!autoscuolaRole) return null;
  if (onboarding?.steps.length) return <Redirect href="/onboarding" />;
  // Titolari su «Oggi» (REG-794), gli altri sulla home.
  return <Redirect href={homeRouteFor(autoscuolaRole)} />;
}
