import { useCallback } from 'react';
import { InteractionManager } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../context/SessionContext';
import { regloApi } from '../../services/regloApi';
import type { TheoryLessonAttendance } from '../../types/regloApi';
import { isStudent } from '../../utils/roles';
import { queryKeys } from './queryKeys';

/** Le presenze cambiano dal QR dell'Aula mentre la lezione è in corso: dati freschi per 1 minuto. */
const STALE = 60 * 1000;

/**
 * REG-1004 — presenti di una lezione teorica. La riga «Presenti» del foglio della
 * lezione e il foglio «Presenti» leggono la stessa query (in cache persistita):
 * l'agenda la prefetcha per le teoriche del giorno (`usePrefetchTheoryAttendance`),
 * quindi al tocco il dato c'è già.
 */
export const useTheoryAttendance = (blockId: string | null | undefined) => {
  const { activeCompanyId } = useSession();
  return useQuery({
    queryKey: queryKeys.theoryAttendance(activeCompanyId, blockId ?? null),
    queryFn: () => regloApi.getTheoryAttendance(blockId as string),
    enabled: !!activeCompanyId && !!blockId,
    staleTime: STALE,
  });
};

/** Prefetch a schermo fermo delle teoriche caricate in agenda (niente fetch al tocco). */
export const usePrefetchTheoryAttendance = () => {
  const qc = useQueryClient();
  const { activeCompanyId } = useSession();
  return useCallback(
    (blockIds: ReadonlyArray<string>) => {
      if (!activeCompanyId || blockIds.length === 0) return;
      const ids = [...new Set(blockIds)].slice(0, 20);
      InteractionManager.runAfterInteractions(() => {
        for (const id of ids) {
          void qc.prefetchQuery({
            queryKey: queryKeys.theoryAttendance(activeCompanyId, id),
            queryFn: () => regloApi.getTheoryAttendance(id),
            staleTime: STALE,
          });
        }
      });
    },
    [qc, activeCompanyId],
  );
};

/** Dopo la PUT: la risposta è l'elenco aggiornato, va in cache senza rileggere. */
export const useSetTheoryAttendance = () => {
  const qc = useQueryClient();
  const { activeCompanyId } = useSession();
  return useCallback(
    (blockId: string, data: TheoryLessonAttendance, studentIds: ReadonlyArray<string>) => {
      qc.setQueryData(queryKeys.theoryAttendance(activeCompanyId, blockId), data);
      // La scheda allievo di chi è entrato o uscito dall'elenco si rilegge alla prossima apertura.
      for (const id of studentIds) {
        void qc.invalidateQueries({ queryKey: queryKeys.studentTheoryLessons(activeCompanyId, id) });
      }
    },
    [qc, activeCompanyId],
  );
};

/** Scheda allievo dello staff: le lezioni di teoria seguite, dalla più recente. */
export const useStudentTheoryLessons = (studentId: string | null | undefined) => {
  const { activeCompanyId, autoscuolaRole } = useSession();
  return useQuery({
    queryKey: queryKeys.studentTheoryLessons(activeCompanyId, studentId ?? null),
    queryFn: () => regloApi.getStudentTheoryLessons(studentId as string),
    enabled: !!activeCompanyId && !!studentId && !isStudent(autoscuolaRole),
    staleTime: 2 * 60 * 1000,
  });
};

/** Allievo: le sue lezioni di teoria (Profilo › «Lezioni di teoria»), letta all'apertura del Profilo. */
export const useMyTheoryLessons = (active = true) => {
  const { activeCompanyId, autoscuolaRole } = useSession();
  return useQuery({
    queryKey: queryKeys.myTheoryLessons(activeCompanyId),
    queryFn: () => regloApi.getMyTheoryLessons(),
    enabled: active && !!activeCompanyId && isStudent(autoscuolaRole),
    staleTime: 2 * 60 * 1000,
  });
};
