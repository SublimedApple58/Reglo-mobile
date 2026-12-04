/**
 * REG-819 — il motore del percorso unico: UNA funzione pura che decide i passi.
 *
 * Qualunque sia l'ingresso (registrazione da solo, «Primo accesso» col
 * telefono, sessione aperta con qualcosa da completare) l'app costruisce una
 * sola lista ordinata di passi, in base a cosa sta facendo l'allievo, alle
 * impostazioni della sua autoscuola e a cosa ha già fatto. Niente React qui:
 * si prova con `npm run test:flow`.
 *
 * Piano: `plans/onboarding/001-onboarding-unico.md`.
 */

/** Il catalogo dei passi: ogni schermata esiste una volta sola. */
export type FlowStepKey =
  | 'code' // codice di invito
  | 'school' // «È la tua autoscuola?»
  | 'login-phone' // numero con cui l'autoscuola ha iscritto l'allievo
  | 'name'
  | 'email'
  | 'phone'
  | 'password'
  | 'birth'
  | 'license'
  | 'transmission'
  | 'availability'
  | 'confirm'; // «Tutto giusto?»: sempre l'ultimo, una volta sola

export type FlowStep = {
  key: FlowStepKey;
  /** false = si può rimandare («Configura in seguito»). */
  required: boolean;
};

/** Step dovuti secondo il server (`onboarding.steps` di `/api/mobile/me`). */
export type ServerStepKey = 'name' | 'email' | 'phone' | 'license' | 'availability';

export type FlowInput =
  | {
      entry: 'signup';
      /** L'autoscuola lascia scegliere la patente all'allievo (REG-424). */
      asksLicensePath: boolean;
      /** Si parte dalle guide: le disponibilità non si rimandano. */
      availabilityRequired: boolean;
      /**
       * REG-837 — false = l'allievo non prenoterà dall'app (decide l'autoscuola
       * o prenota solo nei casi speciali): il passo si salta. Assente = da chiedere.
       */
      availabilityDue?: boolean;
    }
  | {
      entry: 'first-access';
      availabilityRequired: boolean;
      /**
       * false = le disponibilità ci sono già (le ha scritte l'autoscuola) o non
       * servono più: il passo si salta. Assente = da chiedere.
       */
      availabilityDue?: boolean;
    }
  | {
      entry: 'session';
      serverSteps: ReadonlyArray<{ key: string; required: boolean }>;
    };

const must = (key: FlowStepKey): FlowStep => ({ key, required: true });

const SERVER_KEYS: readonly ServerStepKey[] = ['name', 'email', 'phone', 'license', 'availability'];

/**
 * I passi del percorso, nell'ordine. Con un passo solo non c'è riepilogo (è
 * una schermata, non un percorso).
 */
export function buildSteps(input: FlowInput): FlowStep[] {
  if (input.entry === 'signup') {
    return [
      must('code'),
      must('school'),
      must('name'),
      must('email'),
      must('phone'),
      must('password'),
      must('birth'),
      ...(input.asksLicensePath ? [must('license'), must('transmission')] : []),
      ...(input.availabilityDue === false ? [] : [{ key: 'availability' as const, required: input.availabilityRequired }]),
      must('confirm'),
    ];
  }

  if (input.entry === 'first-access') {
    return [
      must('login-phone'),
      must('name'),
      must('email'),
      must('password'),
      must('birth'),
      ...(input.availabilityDue === false ? [] : [{ key: 'availability' as const, required: input.availabilityRequired }]),
      must('confirm'),
    ];
  }

  // Sessione aperta: decide il server cosa manca. Gli step che questa versione
  // non conosce si saltano (li richiederà a un'app aggiornata); l'ordine è il
  // nostro, non quello della risposta.
  const due = new Map<ServerStepKey, boolean>();
  for (const step of input.serverSteps) {
    if ((SERVER_KEYS as readonly string[]).includes(step.key)) due.set(step.key as ServerStepKey, step.required);
  }
  const steps: FlowStep[] = [];
  for (const key of SERVER_KEYS) {
    if (!due.has(key)) continue;
    const required = due.get(key) ?? true;
    if (key === 'license') steps.push({ key: 'license', required }, { key: 'transmission', required });
    else steps.push({ key, required });
  }
  // Patente e cambio sono due schermate ma una domanda sola: da soli non
  // fanno un percorso da riepilogare.
  const questions = steps.filter((s) => s.key !== 'transmission').length;
  if (questions > 1) steps.push(must('confirm'));
  return steps;
}

/**
 * REG-837 — in registrazione le disponibilità vanno chieste? Lo dice il server
 * col codice di invito: `due` per l'autoscuola e, quando la patente la sceglie
 * l'allievo, `dueByLicense` per la patente scelta (prima della scelta vale
 * `due`: il percorso può solo accorciarsi). `undefined` = server precedente,
 * si chiede come sempre.
 */
export function signupAvailabilityDue(
  availability: { due?: boolean; dueByLicense?: Record<string, boolean> } | null | undefined,
  licenseCategory: string | null | undefined,
): boolean | undefined {
  if (!availability) return undefined;
  const byLicense = licenseCategory ? availability.dueByLicense?.[licenseCategory] : undefined;
  return byLicense ?? availability.due;
}

/** Avanzamento di un passo: la linea è piena all'ultimo. `null` = un passo solo, niente linea. */
export function progressOf(steps: readonly FlowStep[], index: number): number | null {
  if (steps.length <= 1) return null;
  const i = Math.min(Math.max(index, 0), steps.length - 1);
  return (i + 1) / steps.length;
}

/** Il passo `index` fa coppia con quello dopo (patente → cambio): non si separano. */
export function pairedWithNext(steps: readonly FlowStep[], index: number): boolean {
  return steps[index]?.key === 'license' && steps[index + 1]?.key === 'transmission';
}

/**
 * Dove riprendere dopo un'uscita: il primo passo non ancora fatto. Il
 * riepilogo non si considera mai «fatto».
 */
export function resumeIndex(steps: readonly FlowStep[], done: ReadonlySet<FlowStepKey>): number {
  const i = steps.findIndex((s) => s.key === 'confirm' || !done.has(s.key));
  return i < 0 ? Math.max(steps.length - 1, 0) : i;
}

/**
 * Rientro da una bozza salvata: dove riaprire il percorso.
 *
 * `at` è il passo a cui l'allievo era arrivato. Se un passo PRIMA di quello
 * va rifatto (`redo`: la password non si salva mai sul telefono) si riapre lì
 * e, fatto quello, si salta dritti a `then` invece di ripassare da tutto.
 * Un passo che non esiste più (i passi li decide il server) = si riparte da capo.
 */
export function resumePlan(
  steps: readonly FlowStep[],
  at: FlowStepKey | null | undefined,
  redo: readonly FlowStepKey[] = [],
): { index: number; then: number | null } {
  const target = at ? steps.findIndex((s) => s.key === at) : -1;
  if (target <= 0) return { index: 0, then: null };
  const first = steps.findIndex((s, i) => i < target && redo.includes(s.key));
  return first < 0 ? { index: target, then: null } : { index: first, then: target };
}

/** Passi che restano da `index` in poi, riepilogo escluso (è una conferma, non una domanda). */
export function remainingSteps(steps: readonly FlowStep[], index: number): number {
  return steps.slice(Math.max(index, 0)).filter((s) => s.key !== 'confirm').length;
}

const WORDS = ['zero', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci'];

/**
 * La riga del momento di pausa: «Ultimo passo.», «Ultimi due passi.»,
 * «Ti mancano cinque passi.». Vuota se non manca niente.
 */
export function remainingLabel(count: number): string {
  if (count <= 0) return '';
  if (count === 1) return 'Ultimo passo.';
  const word = WORDS[count] ?? String(count);
  return count <= 3 ? `Ultimi ${word} passi.` : `Ti mancano ${word} passi.`;
}
