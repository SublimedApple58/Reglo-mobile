import React, { createContext, useContext, useMemo, useRef } from 'react';
import { useEnabledDossier } from '../hooks/queries/useMyDossier';
import { useDossierFlow } from './dossierFlow';
import { dossierFixes, extraRedos, fixSentence } from './redo';

/**
 * REG-981 — il motivo della segreteria anche fuori dal percorso. Nel percorso (`EnrollmentFlow`) il passo lo riceve
 * da `flow.notice`; aperto da solo (dalla home, «Rifai la foto», o da «Il tuo fascicolo») lo legge da qui: la rotta
 * avvolge il passo in `StepRedoNotice` con la sua chiave e il motivo viene dal fascicolo in cache. Il primo motivo
 * trovato resta fermo finché il passo è aperto: salvando, la richiesta si chiude e il passo non deve cambiare forma.
 */
const Ctx = createContext<string | null>(null);

export function StepRedoNotice({ step, children }: { step: string; children: React.ReactNode }) {
  const { dossier } = useEnabledDossier();
  const now = useMemo(() => {
    if (!dossier) return null;
    const fix = dossierFixes(dossier.items, extraRedos(dossier.extraDocuments)).find((f) => f.step === step);
    return fix ? fixSentence(fix) : null;
  }, [dossier, step]);
  const kept = useRef<string | null>(null);
  if (kept.current === null && now) kept.current = now;
  return <Ctx.Provider value={kept.current}>{children}</Ctx.Provider>;
}

/** Il motivo della voce rimandata per il passo a schermo: dal percorso, se no dalla rotta. */
export function useRedoNotice(): string | null {
  const flow = useDossierFlow();
  const standalone = useContext(Ctx);
  return flow ? flow.notice ?? null : standalone;
}
