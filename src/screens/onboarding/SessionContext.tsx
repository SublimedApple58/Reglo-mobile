import React, { createContext, useContext } from 'react';
import { useFlow } from '../../flow';
import type { StudentAvailabilityBand, StudentRangeRules } from '../../types/regloApi';
import type { SignupDraft } from '../signup/SignupContext';

/**
 * REG-819 — onboarding a sessione aperta sul percorso unico (`src/flow`):
 * l'allievo iscritto con email e password al primo login, oppure quello già
 * attivo a cui manca un pezzo (cellulare, patente, disponibilità). I passi li
 * decide il server (`onboarding.steps` di `/me`) e li ordina `buildSteps`.
 * Si salva tutto alla fine, in un colpo (`POST me/onboarding`).
 */
export type SessionDraft = Pick<
  SignupDraft,
  'firstName' | 'lastName' | 'phone' | 'licenseCategory' | 'transmission' | 'days'
>;

/** Quello che i passi leggono ma che non è bozza (arriva dal server o dalla sessione). */
type Ctx = {
  /** Fasce e regole dell'autoscuola; `null` finché non arrivano. */
  bands: StudentAvailabilityBand[] | null;
  rules: StudentRangeRules | null;
  school: string | null;
  email: string;
  /** Salva tutto e chiude (lancia se non riesce). `welcome` = col momento «Eccoti». */
  submit: (options?: { welcome?: boolean }) => Promise<void>;
};

export const SessionFlowContext = createContext<Ctx | null>(null);

export function useSessionFlowData() {
  const ctx = useContext(SessionFlowContext);
  if (!ctx) throw new Error('useSessionFlowData fuori dall\'onboarding');
  return ctx;
}

export const useSessionFlow = () => useFlow<SessionDraft>();
