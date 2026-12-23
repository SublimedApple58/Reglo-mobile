import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../context/SessionContext';
import { regloApi } from '../../services/regloApi';
import type { BroadcastRole, CompanyStaff, SalaQuizInfo, VoiceOverview, StudentOwnerPatch, StudentOwnerState, StudentsBootstrapLite } from '../../types/regloApi';
import { isOwner } from '../../utils/roles';
import { queryKeys } from './queryKeys';

/** Piano titolare/001 fase 3: lo stato dell'allievo che il titolare può cambiare (solo titolare). */
export const useStudentOwner = (studentId: string | null | undefined) => {
  const { activeCompanyId, autoscuolaRole } = useSession();
  return useQuery<StudentOwnerState>({
    queryKey: queryKeys.studentOwner(activeCompanyId, studentId ?? null),
    queryFn: () => regloApi.getStudentOwnerState(studentId!),
    enabled: !!activeCompanyId && !!studentId && isOwner(autoscuolaRole),
    staleTime: 30 * 1000,
  });
};

/**
 * Salva UN campo e mette in cache lo stato che rimanda il server (niente aggiornamenti ottimistici: la riga cambia
 * quando risponde il server). Invalida anche gli allievi, così lista e scheda si riallineano.
 */
export const useSaveStudentOwner = (studentId: string | null | undefined) => {
  const qc = useQueryClient();
  const { activeCompanyId } = useSession();
  return useCallback(
    async (patch: StudentOwnerPatch) => {
      if (!studentId) return null;
      const next = await regloApi.updateStudentOwner(studentId, patch);
      qc.setQueryData(queryKeys.studentOwner(activeCompanyId, studentId), next);
      void qc.invalidateQueries({ queryKey: ['students-tab'] });
      void qc.invalidateQueries({ queryKey: ['instructor-settings'] });
      return next;
    },
    [qc, activeCompanyId, studentId],
  );
};

/**
 * Piano titolare/001 fase 4: le persone che riceverebbero un comunicato, per destinatario. È il dry-run di
 * `POST /broadcast` (conta, non invia). La tab Tu la precarica, così il foglio ha il numero dal primo fotogramma.
 */
export const useBroadcastAudience = (enabled = true) => {
  const { activeCompanyId, autoscuolaRole } = useSession();
  return useQuery<Record<'all' | BroadcastRole, number> | null>({
    queryKey: queryKeys.broadcastAudience(activeCompanyId),
    queryFn: async () => {
      const d = await regloApi.sendBroadcast({ title: '', body: '', role: null, dryRun: true });
      return d?.counts ?? null;
    },
    enabled: enabled && !!activeCompanyId && isOwner(autoscuolaRole),
    staleTime: 5 * 60 * 1000,
  });
};

/** Fase 7 (Segretaria): stato della linea e richiamate; la tab Tu la precarica per sapere se mostrare la riga. */
export const useVoiceOverview = (enabled = true) => {
  const { activeCompanyId, autoscuolaRole } = useSession();
  return useQuery<VoiceOverview>({
    queryKey: queryKeys.voiceOverview(activeCompanyId),
    queryFn: () => regloApi.getVoiceOverview(),
    enabled: enabled && !!activeCompanyId && isOwner(autoscuolaRole),
    staleTime: 60 * 1000,
  });
};

/**
 * Sala quiz (titolare): postazioni collegate e `available` (modulo Teoria), che decide se la voce c'è nelle
 * Impostazioni dell'account. La tab Tu la precarica; aperto il foglio del codice si rilegge ogni 5 s.
 */
export const useSalaQuiz = (enabled = true, poll = false) => {
  const { activeCompanyId, autoscuolaRole } = useSession();
  return useQuery<SalaQuizInfo>({
    queryKey: queryKeys.salaQuiz(activeCompanyId),
    queryFn: () => regloApi.getSalaQuiz(),
    enabled: enabled && !!activeCompanyId && isOwner(autoscuolaRole),
    staleTime: 60 * 1000,
    refetchInterval: poll ? 5000 : false,
  });
};

/** Fase 7 (Utenti): staff e inviti in attesa; la tab Tu la precarica come il comunicato. */
export const useCompanyStaff = (enabled = true) => {
  const { activeCompanyId, autoscuolaRole } = useSession();
  return useQuery<CompanyStaff>({
    queryKey: queryKeys.companyStaff(activeCompanyId),
    queryFn: () => regloApi.getCompanyStaff(),
    enabled: enabled && !!activeCompanyId && isOwner(autoscuolaRole),
    staleTime: 2 * 60 * 1000,
  });
};

/**
 * La GET della lista Allievi del web, per cancellazioni tardive, contesto quiz e patenti predefinite. È grossa
 * (porta anche tutti gli allievi): non si salva sul telefono, resta in memoria finché serve.
 */
export const useStudentsBootstrap = (enabled = true) => {
  const { activeCompanyId, autoscuolaRole } = useSession();
  return useQuery<StudentsBootstrapLite>({
    queryKey: queryKeys.studentsBootstrap(activeCompanyId),
    queryFn: async () => {
      const d = await regloApi.getStudentsBootstrap();
      return { late: d?.late ?? [], quiz: d?.quiz ?? null, instructors: d?.instructors ?? [], settings: d?.settings ?? null };
    },
    enabled: enabled && !!activeCompanyId && isOwner(autoscuolaRole),
    staleTime: 60 * 1000,
    meta: { persist: false },
  });
};
