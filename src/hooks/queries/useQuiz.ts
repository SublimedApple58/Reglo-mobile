import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useSession } from '../../context/SessionContext';
import { regloApi } from '../../services/regloApi';
import type {
  ExamSchedeProgressResponse,
  QuizChapterProgress,
  QuizChapterSchedeProgress,
  QuizChapterSchedeResponse,
  QuizSessionResult,
  QuizStudentStats,
} from '../../types/regloApi';

/**
 * Teoria e Quiz dell'allievo (piano 014): tutti i dati passano da react-query con la cache persistita, così
 * ogni pagina del quiz si apre già piena (prima l'animazione, poi l'aggiornamento in dissolvenza) e la Home
 * precarica ciò che si apre dalle sue card prima del tocco.
 */
export const quizKeys = {
  chapters: (c: string | null) => ['quiz', c, 'chapters'] as const,
  stats: (c: string | null) => ['quiz', c, 'stats'] as const,
  chaptersSchede: (c: string | null) => ['quiz', c, 'chapters-schede'] as const,
  chapterSchede: (c: string | null, chapterId: string) => ['quiz', c, 'chapter-schede', chapterId] as const,
  examSchede: (c: string | null) => ['quiz', c, 'exam-schede'] as const,
  result: (c: string | null, sessionId: string) => ['quiz', c, 'result', sessionId] as const,
};

const STALE = 30_000;

export const useQuizChapters = () => {
  const { activeCompanyId: c } = useSession();
  return useQuery<QuizChapterProgress[]>({ queryKey: quizKeys.chapters(c), queryFn: () => regloApi.getQuizChapters(), enabled: !!c, staleTime: STALE });
};

export const useQuizStats = () => {
  const { activeCompanyId: c } = useSession();
  return useQuery<QuizStudentStats>({ queryKey: quizKeys.stats(c), queryFn: () => regloApi.getQuizStudentStats(), enabled: !!c, staleTime: STALE });
};

export const useChaptersSchede = () => {
  const { activeCompanyId: c } = useSession();
  return useQuery<QuizChapterSchedeProgress[]>({
    queryKey: quizKeys.chaptersSchede(c),
    queryFn: () => regloApi.getChaptersWithSchedeProgress(),
    enabled: !!c,
    staleTime: STALE,
  });
};

export const useChapterSchede = (chapterId: string | null | undefined) => {
  const { activeCompanyId: c } = useSession();
  return useQuery<QuizChapterSchedeResponse>({
    queryKey: quizKeys.chapterSchede(c, chapterId ?? ''),
    queryFn: () => regloApi.getChapterSchede(chapterId as string),
    enabled: !!c && !!chapterId,
    staleTime: STALE,
  });
};

export const useExamSchede = () => {
  const { activeCompanyId: c } = useSession();
  return useQuery<ExamSchedeProgressResponse>({ queryKey: quizKeys.examSchede(c), queryFn: () => regloApi.getExamSchedeProgress(), enabled: !!c, staleTime: STALE });
};

export const useQuizResult = (sessionId: string | null | undefined) => {
  const { activeCompanyId: c } = useSession();
  return useQuery<QuizSessionResult>({
    queryKey: quizKeys.result(c, sessionId ?? ''),
    queryFn: () => regloApi.getQuizSessionResult(sessionId as string),
    enabled: !!c && !!sessionId,
    // Un risultato finito non cambia più.
    staleTime: Infinity,
  });
};

/** Precarica (senza rifare ciò che è fresco) ciò che si apre dalla Home: schede d'esame, argomenti, un capitolo. */
export function useQuizPrefetch() {
  const qc = useQueryClient();
  const { activeCompanyId: c } = useSession();
  return useCallback(
    (what: { kind: 'exam' } | { kind: 'topics' } | { kind: 'chapter'; id: string } | { kind: 'result'; id: string }) => {
      if (!c) return;
      prefetch(qc, c, what);
    },
    [qc, c],
  );
}

function prefetch(qc: QueryClient, c: string, what: { kind: 'exam' } | { kind: 'topics' } | { kind: 'chapter'; id: string } | { kind: 'result'; id: string }) {
  const opts = { staleTime: STALE };
  if (what.kind === 'exam') qc.prefetchQuery({ queryKey: quizKeys.examSchede(c), queryFn: () => regloApi.getExamSchedeProgress(), ...opts });
  else if (what.kind === 'topics') qc.prefetchQuery({ queryKey: quizKeys.chaptersSchede(c), queryFn: () => regloApi.getChaptersWithSchedeProgress(), ...opts });
  else if (what.kind === 'chapter') qc.prefetchQuery({ queryKey: quizKeys.chapterSchede(c, what.id), queryFn: () => regloApi.getChapterSchede(what.id), ...opts });
  else qc.prefetchQuery({ queryKey: quizKeys.result(c, what.id), queryFn: () => regloApi.getQuizSessionResult(what.id), staleTime: Infinity });
}

/** Dopo una prova: numeri, schede e argomenti si rileggono (in dissolvenza, la cache resta a schermo). */
export function useQuizInvalidate() {
  const qc = useQueryClient();
  const { activeCompanyId: c } = useSession();
  return useCallback(() => {
    qc.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'quiz' && q.queryKey[1] === c && q.queryKey[2] !== 'result' });
  }, [qc, c]);
}
