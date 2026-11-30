import type { StudentEvaluationLevel } from '../utils/evaluationSheet';

/** Seed del foglio «Come stai andando» (`guide/level`): le voci già calcolate dalla tab Guide. */
let current: StudentEvaluationLevel[] | null = null;

export const guideLevelStore = {
  set(items: StudentEvaluationLevel[]) {
    current = items;
  },
  get: () => current,
};
