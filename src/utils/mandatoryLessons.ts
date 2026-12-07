/**
 * Guide obbligatorie: quante ore servono (REG-838, una sola regola a minuti).
 *
 * L'obbligo è di `REQUIRED_DRIVING_HOURS` ore guidate nel percorso in corso:
 * ogni guida completata vale i suoi minuti, il totale si mostra a mezz'ore.
 *
 * I numeri del percorso in corso e la scritta «Obbligatoria» li dà il server
 * (`getStudentsDrivingProgress`, flag `mandatoryLesson`): l'app non li
 * ricalcola, così agenda, scheda allievo web e app dicono la stessa cosa. Qui
 * restano la formattazione e il conto dei percorsi chiusi (che il server non
 * restituisce), con la stessa regola di `reglo/lib/autoscuole/mandatory-lessons.ts`:
 * le due copie vanno cambiate insieme.
 */

/** Ore di guida obbligatorie. Quando diventano 8, si cambia qui. */
export const REQUIRED_DRIVING_HOURS = 6;

export const REQUIRED_DRIVING_MINUTES = REQUIRED_DRIVING_HOURS * 60;

/** Il contatore avanza a mezz'ore. */
export const DRIVING_STEP_MINUTES = 30;

/**
 * Tolleranza sul gradino: le guide Road finiscono all'orario reale arrotondato
 * ai 5 minuti, quindi un'ora guidata può valere 55'. Senza tolleranza
 * risulterebbe mezz'ora.
 */
const STEP_TOLERANCE_MINUTES = 5;

/** Minuti di una guida; nessuna fine (o fine prima dell'inizio) = 0. */
export const lessonMinutes = (lesson: { startsAt: string; endsAt?: string | null }): number => {
  if (!lesson.endsAt) return 0;
  const ms = new Date(lesson.endsAt).getTime() - new Date(lesson.startsAt).getTime();
  return Number.isFinite(ms) && ms > 0 ? Math.round(ms / 60000) : 0;
};

/** Minuti totali portati a mezz'ore piene (con la tolleranza Road). */
export const creditedMinutes = (totalMinutes: number): number =>
  Math.floor((Math.max(0, totalMinutes) + STEP_TOLERANCE_MINUTES) / DRIVING_STEP_MINUTES) *
  DRIVING_STEP_MINUTES;

/** Minuti dell'obbligo in ore all'italiana: 150 → "2,5", 360 → "6". */
export const formatDrivingHours = (minutes: number): string => {
  const hours = Math.round((minutes / 60) * 10) / 10;
  return String(hours).replace('.', ',');
};

/** «Manca mezz'ora», «Manca 1 ora», «Mancano 3,5 ore». */
export const drivingHoursRemainingLabel = (minutes: number): string => {
  if (minutes === 30) return 'Manca mezz’ora';
  if (minutes === 60) return 'Manca 1 ora';
  return `Mancano ${formatDrivingHours(minutes)} ore`;
};
