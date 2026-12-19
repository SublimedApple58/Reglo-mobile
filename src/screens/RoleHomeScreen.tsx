import React from 'react';
import { useIsRestoring } from '@tanstack/react-query';
import { useSession } from '../context/SessionContext';
import { isInstructor } from '../utils/roles';
import { useStudentPhase } from '../hooks/useStudentPhase';
import { AllievoAwaitingScreen } from './AllievoAwaitingScreen';
import { AllievoHomeScreen } from './AllievoHomeScreen';
import { AllievoTheoryHomeScreen } from './AllievoTheoryHomeScreen';
import { AllievoLicensedScreen } from './AllievoLicensedScreen';
import { IstruttoreHomeScreen } from './IstruttoreHomeScreen';
import { TitolareHomeScreen } from './TitolareHomeScreen';

export const RoleHomeScreen = () => {
  const { autoscuolaRole, status } = useSession();
  const { phase } = useStudentPhase();
  // Piano 023 M: finché la cache persistita non è ripristinata la fase non si sa e `useStudentPhase` dice
  // «PRATICA»: a freddo un allievo in teoria vedeva montarsi la Home pratica (skeleton suo, fetch suoi) e subito
  // dopo quella di teoria, che rifaceva skeleton e cascata (doppia entrata). Il ripristino dura pochi
  // millisecondi a splash appena chiuso: si aspetta lui, poi si monta UNA Home sola.
  const restoring = useIsRestoring();

  // Senza sessione o senza ruolo (uscita, avvio prima del rinvio dell'AuthGate)
  // non si monta nessuna home: prima cadeva su quella dell'allievo, con la
  // copertina che partiva a caricare un attimo prima di smontarsi
  // (docs/features/immagini-scambiate.md).
  if (status !== 'ready' || !autoscuolaRole) return null;

  if (autoscuolaRole === 'OWNER') return <TitolareHomeScreen />;
  if (isInstructor(autoscuolaRole)) return <IstruttoreHomeScreen />;
  if (restoring) return null;
  if (phase === 'AWAITING') return <AllievoAwaitingScreen />;
  if (phase === 'TEORIA') return <AllievoTheoryHomeScreen />;
  if (phase === 'PATENTATO') return <AllievoLicensedScreen />;
  return <AllievoHomeScreen />;
};
