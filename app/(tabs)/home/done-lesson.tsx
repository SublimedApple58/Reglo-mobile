import React from 'react';
import { StudentDoneLessonSheet } from '../../../src/screens/StudentDoneLessonSheet';

/**
 * La guida fatta aperta dalla Home («Le tue ultime guide»): la stessa pagina
 * della tab Guide, nello stack della Home (la tab non cambia). Su iOS arriva
 * con lo zoom nativo dalla miniatura del percorso (§4.1).
 */
export default function HomeDoneLesson() {
  return <StudentDoneLessonSheet stack="home" />;
}
