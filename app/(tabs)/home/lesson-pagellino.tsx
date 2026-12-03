import React from 'react';
import { LessonDetailsSheet } from './manage-lesson-details';
import { lessonPagellinoStore } from '../../../src/stores/lessonDetailsStore';

/**
 * REG-828: il pagellino di una guida in un foglio a parte, aperto dal foglio
 * «Guida» (che resta aperto sotto). Stesso componente, store dedicato.
 */
export default function LessonPagellinoScreen() {
  return <LessonDetailsSheet store={lessonPagellinoStore} />;
}
