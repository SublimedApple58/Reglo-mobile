import React from 'react';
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

  // Senza sessione o senza ruolo (uscita, avvio prima del rinvio dell'AuthGate)
  // non si monta nessuna home: prima cadeva su quella dell'allievo, con la
  // copertina che partiva a caricare un attimo prima di smontarsi
  // (docs/features/immagini-scambiate.md).
  if (status !== 'ready' || !autoscuolaRole) return null;

  if (autoscuolaRole === 'OWNER') return <TitolareHomeScreen />;
  if (isInstructor(autoscuolaRole)) return <IstruttoreHomeScreen />;
  if (phase === 'AWAITING') return <AllievoAwaitingScreen />;
  if (phase === 'TEORIA') return <AllievoTheoryHomeScreen />;
  if (phase === 'PATENTATO') return <AllievoLicensedScreen />;
  return <AllievoHomeScreen />;
};
