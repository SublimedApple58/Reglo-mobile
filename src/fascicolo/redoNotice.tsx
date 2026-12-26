import React, { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import { useMyDossier } from '../hooks/queries/useMyDossier';
import { useDossierFlow } from './dossierFlow';
import { dossierFixes, extraRedos, fixSentence, stepOfTarget } from './redo';
import { isRequestsScope, requestsOf } from './requests';
import { markRequestSent } from './requestSent';
import type { StudentDossierPayload } from '../types/regloApi';

/**
 * REG-981 — il motivo della segreteria anche fuori dal percorso. Nel percorso (`EnrollmentFlow`) il passo lo riceve
 * da `flow.notice`; aperto da solo (dalla home, «Rifai la foto», o da «Il tuo fascicolo») lo legge da qui: la rotta
 * avvolge il passo in `StepRedoNotice` con la sua chiave e il motivo viene dal fascicolo in cache. Il primo motivo
 * trovato resta fermo finché il passo è aperto: salvando, la richiesta si chiude e il passo non deve cambiare forma.
 *
 * Piano 018: con le sole richieste della segreteria (`scope: "requests"`) il passo è una richiesta a sé: il motivo
 * è la frase della cosa da rifare o la nota (o la frase del server) della cosa da caricare; il passo non mostra la
 * linea del percorso (tavola approvata da Tiziano, 26/12/2026). Quando la richiesta si chiude col salvataggio (il
 * passo rilegge il fascicolo prima di chiudersi) la Home lo sa (`markRequestSent`) e, se era l'ultima, dice
 * «Inviato» per un attimo.
 */
type Notice = { text: string | null; request: boolean };
const Ctx = createContext<Notice | null>(null);

/**
 * Il motivo della segreteria per un passo: la frase della cosa da rifare, o la nota (o la frase del server) della
 * cosa da caricare. Lo usano il passo aperto da solo (`StepRedoNotice`) e il percorso breve delle richieste.
 */
export function requestNoticeOf(data: StudentDossierPayload | null | undefined, step: string): Notice | null {
  if (!data || !data.enabled) return null;
  // Con le sole richieste le cose da rifare stanno in `outstanding.redo` (come le legge `dossierRequests`).
  const redo = [...extraRedos(data.extraDocuments), ...(data.outstanding?.redo ?? [])];
  const fix = dossierFixes(data.items, redo).find((f) => f.step === step);
  const request = isRequestsScope(data);
  if (fix) return { text: fixSentence(fix), request };
  // Una cosa da caricare chiesta dalla segreteria: la sua nota, o la frase pronta del server.
  const asked = (data.outstanding?.todo ?? []).find(
    (t) => t.requestedAt && (t.target ? stepOfTarget(t.target) : t.key) === step,
  );
  if (asked) return { text: asked.note?.trim() || asked.message?.trim() || null, request };
  return request && requestsOf(data).some((r) => r.step === step) ? { text: null, request } : null;
}

export function StepRedoNotice({ step, children }: { step: string; children: React.ReactNode }) {
  const { data } = useMyDossier();
  const now = useMemo<Notice | null>(() => requestNoticeOf(data, step), [data, step]);
  const kept = useRef<Notice | null>(null);
  if (kept.current === null && now) kept.current = now;

  // La richiesta di questo passo si è chiusa mentre il passo era aperto (il salvataggio rilegge il fascicolo).
  const open = !!now?.request;
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      return;
    }
    if (!wasOpen.current) return;
    wasOpen.current = false;
    markRequestSent(step, requestsOf(data).length);
  }, [open, data, step]);

  return <Ctx.Provider value={kept.current}>{children}</Ctx.Provider>;
}

/** Il motivo della voce rimandata per il passo a schermo: dal percorso, se no dalla rotta. */
export function useRedoNotice(): string | null {
  const flow = useDossierFlow();
  const standalone = useContext(Ctx);
  return flow ? flow.notice ?? null : standalone?.text ?? null;
}

/** Piano 018: il passo è aperto come richiesta a sé della segreteria (niente linea del percorso). */
export function useIsRequestStep(): boolean {
  const flow = useDossierFlow();
  const standalone = useContext(Ctx);
  return !flow && !!standalone?.request;
}
