import React from 'react';
import { useExamSchede } from '../hooks/queries/useQuiz';
import { SchedePage } from './quiz/SchedePage';
import { QUIZ_ART } from './quiz/quizUi';

/**
 * Le schede d'esame (piano 014): nasce con lo zoom dalla card protagonista «Simulazione d'esame» della Home.
 * Ogni scheda è una simulazione a tempo (30 domande, 20 minuti, superata con al massimo 3 errori).
 */
export function ExamSchedeListScreen() {
  const q = useExamSchede();
  return (
    <SchedePage
      art={QUIZ_ART.exam}
      title="Simulazione d'esame"
      line="Come l'esame vero: 30 domande in 20 minuti, superi con al massimo 3 errori."
      schede={q.data?.schede ?? null}
      summary={q.data?.summary ?? null}
      questionsLine="30 domande · 20 minuti"
      startFor={(s) => ({ kind: 'exam', schedaId: s.id, n: s.schedaNumber })}
      testID="exam-schede"
    />
  );
}

export default ExamSchedeListScreen;
