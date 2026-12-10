import type { StudentDossierItem, StudentDossierItemKey } from '../types/regloApi';

/**
 * Flusso unico (10/12/2026) — il secondo tempo della registrazione: «I tuoi
 * documenti». Col modulo Gestionale acceso, dopo «Tutto giusto?» l'allievo
 * continua con i passi del fascicolo, uno dopo l'altro, sulla stessa linea di
 * avanzamento. File puro: si prova con `npm run test:dossier`.
 *
 * I passi li decide il fascicolo del server (cosa tocca ancora all'allievo):
 * quelli già fatti non si rifanno, così la ripresa funziona anche da un altro
 * telefono. «Foto e firma» è una voce sola del fascicolo ma due schermate
 * (una protagonista per schermata).
 */
export type EnrollStepKey =
  | 'tax' // tessera sanitaria e codice fiscale
  | 'document' // documento d'identità
  | 'residence' // residenza e cittadinanza
  | 'photo' // la tua foto (profilo = fototessera)
  | 'signature' // la tua firma
  | 'medical' // certificato medico (si può rimandare)
  | 'guardian' // genitore, solo minorenni
  | 'contract'; // contratto e privacy

export const ENROLL_ORDER: readonly EnrollStepKey[] = [
  'tax',
  'document',
  'residence',
  'photo',
  'signature',
  'medical',
  'guardian',
  'contract',
];

type Item = Pick<StudentDossierItem, 'key' | 'state' | 'issues'>;

const find = (items: readonly Item[], key: StudentDossierItemKey) => items.find((i) => i.key === key) ?? null;
const todo = (item: Item | null) => item?.state === 'todo';
const open = (item: Item | null) => (item?.issues ?? []).filter((i) => i.severity !== 'notice');

/** Il passo tocca ancora all'allievo? */
function due(items: readonly Item[], step: EnrollStepKey): boolean {
  const personal = find(items, 'personal_data');
  // La cittadinanza si scrive nel passo della residenza; il resto dell'anagrafica nella tessera.
  const personalFields = open(personal).map((i) => i.field);
  const citizenshipOpen = todo(personal) && personalFields.includes('citizenship');
  const otherPersonalOpen = todo(personal) && (personalFields.length === 0 || personalFields.some((f) => f !== 'citizenship'));
  const photoSignature = find(items, 'photo_signature');
  const mediaFields = open(photoSignature).map((i) => i.field);
  switch (step) {
    case 'tax':
      return todo(find(items, 'tax_code')) || otherPersonalOpen;
    case 'document': {
      const doc = find(items, 'identity_document');
      const fields = open(doc).map((i) => i.field);
      // Il permesso di soggiorno non ha ancora il suo passo: da solo non apre questo.
      return todo(doc) && (fields.length === 0 || fields.some((f) => f !== 'residencePermit'));
    }
    case 'residence':
      return todo(find(items, 'residence')) || citizenshipOpen;
    case 'photo':
      return todo(photoSignature) && mediaFields.includes('photo');
    case 'signature':
      return todo(photoSignature) && mediaFields.includes('signature');
    case 'medical':
      return todo(find(items, 'medical_certificate'));
    case 'guardian':
      return todo(find(items, 'guardian'));
    case 'contract':
      return todo(find(items, 'contract'));
  }
}

/** I passi che valgono per questo allievo (il genitore c'è solo per i minorenni). */
const applies = (items: readonly Item[], step: EnrollStepKey) => step !== 'guardian' || find(items, 'guardian') !== null;

export type EnrollmentPlan = {
  /** I passi da fare, nell'ordine. */
  steps: EnrollStepKey[];
  /** Quanti passi dei documenti sono già fatti (la linea parte da lì). */
  doneBefore: number;
};

export function enrollmentPlan(items: readonly Item[]): EnrollmentPlan {
  const valid = ENROLL_ORDER.filter((step) => applies(items, step));
  const steps = valid.filter((step) => due(items, step));
  return { steps, doneBefore: valid.length - steps.length };
}

/**
 * Quanti passi dei documenti aspettano dopo «Tutto giusto?», quando il
 * fascicolo ancora non esiste. Finché non si sa l'età si conta il percorso più
 * lungo: la linea può solo accorciarsi.
 */
export const dossierStepCount = (minor: boolean | null) => ENROLL_ORDER.length - (minor === false ? 1 : 0);

/** Minorenne oggi? `null` = data non ancora scritta. */
export function isMinor(birthDate: string | null | undefined, today: Date = new Date()): boolean | null {
  const m = birthDate ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate) : null;
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const eighteenth = new Date(y + 18, mo - 1, d);
  return today < eighteenth;
}

/**
 * La linea comune: i passi di «Chi sei» già fatti (`offset`), quelli dei
 * documenti già fatti, e dove si è adesso. Piena solo sull'ultimo passo.
 */
export function enrollmentProgress(input: { offset: number; doneBefore: number; total: number; index: number }): number {
  const all = input.offset + input.doneBefore + input.total;
  if (all <= 0) return 1;
  const at = input.offset + input.doneBefore + Math.min(Math.max(input.index, 0), Math.max(input.total - 1, 0)) + 1;
  return Math.min(at / all, 1);
}

/** La riga del benvenuto: quanto manca, detto semplice. */
export function welcomeLine(steps: number): string {
  if (steps <= 1) return 'Manca un ultimo passo.';
  if (steps <= 3) return 'Ancora pochi passi e hai finito.';
  return 'Ora i tuoi documenti: pochi minuti e hai finito.';
}
