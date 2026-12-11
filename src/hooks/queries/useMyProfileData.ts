import { useCallback, useEffect, useMemo, useRef } from 'react';
import { AppState } from 'react-native';
import { useQueries } from '@tanstack/react-query';
import { useSession } from '../../context/SessionContext';
import { regloApi } from '../../services/regloApi';
import { contractQueryKey } from '../../fascicolo/steps/ContractStep';
import { extraRedos } from '../../fascicolo/redo';
import { buildProfileDocs, documentsRowSubtitle, type ProfileDoc } from '../../profile/profileDocs';
import type { PersonalDataView, StudentContractState, StudentDossierRedo } from '../../types/regloApi';
import { useEnabledDossier } from './useMyDossier';

/**
 * REG-966 fase 3 — i dati del Profilo allievo, in un solo caricamento: le
 * letture del fascicolo in parallelo, SOLO col modulo Gestionale acceso (a
 * modulo spento le route rispondono 403 e il profilo non le mostra).
 *
 * Stesse chiavi dei passi del fascicolo (`personal-data`, `student-documents`,
 * `medical-certificate`, `student-contract`): dopo un passo rifatto la cache è
 * già quella nuova, e il visore legge da qui senza aspettare niente.
 *
 * Gli indirizzi delle immagini durano 5 minuti: si rileggono al ritorno in
 * primo piano e quando un'immagine non si carica (`retryImages`).
 */
export function useMyProfileData() {
  const { activeCompanyId, user } = useSession();
  const { dossier, loading: dossierLoading } = useEnabledDossier();
  const enabled = !!activeCompanyId && !!dossier;

  const [personal, documents, certificate, contract] = useQueries({
    queries: [
      {
        queryKey: ['personal-data', activeCompanyId],
        queryFn: () => regloApi.getMyPersonalData(),
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: ['student-documents', activeCompanyId],
        queryFn: () => regloApi.getMyDocuments(),
        enabled,
        // Indirizzi di 5 minuti: si riparte sempre da una lettura fresca.
        refetchOnMount: 'always' as const,
      },
      {
        queryKey: ['medical-certificate', activeCompanyId],
        queryFn: () => regloApi.getMyMedicalCertificate(),
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: contractQueryKey(activeCompanyId),
        queryFn: () => regloApi.getMyContract(),
        enabled,
        staleTime: 5 * 60_000,
      },
    ],
  });

  const redos = useMemo<StudentDossierRedo[]>(
    () => (dossier ? [...dossier.items.flatMap((i) => i.redo ?? []), ...extraRedos(dossier.extraDocuments)] : []),
    [dossier],
  );

  const docs = useMemo<ProfileDoc[]>(
    () =>
      dossier
        ? buildProfileDocs({
            documents: documents.data?.items ?? [],
            certificates: certificate.data?.certificates ?? [],
            contract: (contract.data as StudentContractState | undefined) ?? null,
            signatureUrl: user?.signatureUrl,
            redos,
          })
        : [],
    [dossier, documents.data, certificate.data, contract.data, user?.signatureUrl, redos],
  );

  const refetchDocuments = documents.refetch;
  // Un'immagine fallita (indirizzo scaduto): una rilettura sola alla volta, al massimo ogni 10 s.
  const lastRetry = useRef(0);
  const retryImages = useCallback(() => {
    const now = Date.now();
    if (now - lastRetry.current < 10_000) return;
    lastRetry.current = now;
    void refetchDocuments();
  }, [refetchDocuments]);

  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') void refetchDocuments();
    });
    return () => sub.remove();
  }, [enabled, refetchDocuments]);

  return {
    /** Modulo Gestionale acceso (c'è il fascicolo). */
    gestionale: !!dossier,
    /** Il fascicolo non è ancora arrivato: non si sa se mostrare la card. */
    deciding: dossierLoading,
    /** Le letture del profilo non sono ancora arrivate: skeleton. */
    loading: enabled && (personal.isLoading || documents.isLoading || certificate.isLoading || contract.isLoading),
    personal: (personal.data as PersonalDataView | undefined) ?? null,
    contract: (contract.data as StudentContractState | undefined) ?? null,
    docs,
    documentsRow: documentsRowSubtitle(docs),
    retryImages,
  };
}
