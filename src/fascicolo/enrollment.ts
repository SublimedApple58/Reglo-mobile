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
  | 'permit' // permesso di soggiorno (solo se serve: cittadini extra-UE)
  | 'residence' // residenza e cittadinanza
  | 'photo' // la tua foto (profilo = fototessera)
  | 'signature' // la tua firma
  | 'medical' // certificato medico (si può rimandare)
  | 'guardian' // genitore, solo minorenni
  | 'contract'; // contratto e privacy

/**
 * Un passo del percorso: quelli fissi, più i documenti in più chiesti
 * dall'autoscuola (`other:<chiave>`), che entrano solo quando la segreteria li
 * rimanda indietro («Da sistemare»).
 */
export type EnrollStep = EnrollStepKey | `other:${string}`;

export const ENROLL_ORDER: readonly EnrollStepKey[] = [
  'tax',
  'document',
  'permit',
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
    case 'permit': {
      // Sta nella voce del documento d'identità, col suo campo.
      const doc = find(items, 'identity_document');
      return todo(doc) && open(doc).some((i) => i.field === 'residencePermit');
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

/**
 * I passi che valgono per questo allievo: il genitore c'è solo per i
 * minorenni; il permesso di soggiorno solo quando il fascicolo lo chiede
 * (finché non è da fare non si sa se serve, quindi non conta nella linea).
 */
const applies = (items: readonly Item[], step: EnrollStepKey) =>
  step === 'guardian' ? find(items, 'guardian') !== null : step === 'permit' ? due(items, 'permit') : true;

export type EnrollmentPlan = {
  /** I passi da fare, nell'ordine. */
  steps: EnrollStep[];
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
export const dossierStepCount = (minor: boolean | null) =>
  ENROLL_ORDER.filter((step) => step !== 'permit').length - (minor === false ? 1 : 0);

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

const RESUME_FROM: Record<EnrollStepKey, string> = {
  tax: 'dalla tessera sanitaria',
  document: 'dal documento',
  permit: 'dal permesso di soggiorno',
  residence: 'dalla residenza',
  photo: 'dalla foto',
  signature: 'dalla firma',
  medical: 'dal certificato medico',
  guardian: 'dal genitore',
  contract: 'dal contratto',
};

/** La riga di «Rieccoti»: da dove si riparte («Ripartiamo dalla foto.»). */
export const resumeFromLine = (steps: readonly EnrollStep[]) =>
  steps.length ? `Ripartiamo ${RESUME_FROM[steps[0] as EnrollStepKey] ?? 'dal documento'}.` : '';

/** La riga del benvenuto: quanto manca, detto semplice. */
export function welcomeLine(steps: number): string {
  if (steps <= 1) return 'Manca un ultimo passo.';
  if (steps <= 3) return 'Ancora pochi passi e hai finito.';
  return 'Mancano i documenti: cinque minuti.';
}

// ── Il cancello (REG-865): «In attesa di conferma» ───────────────────────────

/** Dove si apre `app/iscrizione`. */
export type EnrollmentOpening =
  | 'leave' // niente da fare qui: si entra nella home
  | 'welcome' // appena creato l'account
  | 'steps' // dritti ai passi (card in home)
  | 'fix' // solo i passi rimandati dalla segreteria
  | 'resume' // app chiusa a metà: «Rieccoti» e poi i passi
  | 'waiting' // «In attesa di conferma»
  | 'approved'; // la segreteria ha approvato mentre aspettava: la festa

/**
 * Dove aprire il percorso, dal fascicolo fresco e dal segno sul telefono.
 * Col cancello chiuso (`pending`) non si esce mai verso la home: finiti i
 * passi (o messi in pausa) si aspetta lì.
 */
export function enrollmentOpening(input: {
  enabled: boolean;
  /** `gate === 'pending_review'`. Server senza il campo = mai in attesa. */
  pending: boolean;
  /** Passi che toccano ancora all'allievo. */
  steps: number;
  /** Voci rimandate dalla segreteria. */
  fixes: number;
  /** REG-981: il via è stato tolto (`access.status === 'revoked'`): si apre sulla schermata di blocco. */
  revoked?: boolean;
  /** Piano 018: fascicolo di sole richieste (`scope: "requests"`): il percorso non esiste, si torna alla home. */
  requests?: boolean;
  marker: { fresh?: boolean; quiet?: boolean; fix?: boolean; awaiting?: boolean; paused?: boolean } | null;
}): EnrollmentOpening {
  const { marker } = input;
  if (!input.enabled || input.requests) return 'leave';
  if (marker?.fix && input.fixes > 0) return 'fix';
  // Via tolto: niente benvenuto né «Rieccoti», si sta sulla schermata di blocco (la scena d'attesa la mostra).
  if (input.pending && input.revoked) return 'waiting';
  if (marker?.fresh && input.steps > 0) return 'welcome';
  if (marker?.quiet && input.steps > 0) return 'steps';
  if (!input.pending) {
    // Aspettava l'approvazione ed è arrivata (anche ad app chiusa): la festa.
    if (marker?.awaiting) return 'approved';
    // Chi non ha il cancello e ha chiuso l'app a metà dei passi riparte da lì.
    return marker && !marker.paused && !marker.quiet && !marker.fix && input.steps > 0 ? 'resume' : 'leave';
  }
  // Cancello chiuso. App chiusa a metà dei passi (senza «Continua dopo»): si riparte da lì.
  if (marker && !marker.paused && !marker.awaiting && input.steps > 0) return 'resume';
  return 'waiting';
}

/** A che punto è l'attesa, per la schermata «In attesa di conferma». */
export type WaitingStage = 'fix' | 'complete' | 'review';
export const waitingStage = (steps: number, fixes: number): WaitingStage =>
  fixes > 0 ? 'fix' : steps > 0 ? 'complete' : 'review';

/**
 * Piano 008 — la fase dell'intestazione a tre tratti (Documenti o Firme e
 * certificato) e quanto è piena per il passo a schermo. Il passo sta a metà
 * del suo tratto: «tessera» ~10%, «firma» ~90% (valori vicini all'anteprima).
 */
const PHASE_DOCS: readonly EnrollStepKey[] = ['tax', 'document', 'permit', 'residence', 'photo', 'signature'];
const PHASE_SIGN: readonly EnrollStepKey[] = ['medical', 'guardian', 'contract'];

export function enrollmentPhase(steps: readonly EnrollStep[], step: EnrollStep | undefined): { phase: 1 | 2; fill: number } {
  const key = (step ?? 'tax') as EnrollStepKey;
  const second = PHASE_SIGN.includes(key);
  // Permesso e genitore contano solo se sono nel percorso di questo allievo.
  const list = (second ? PHASE_SIGN : PHASE_DOCS).filter(
    (k) => (k !== 'permit' && k !== 'guardian') || steps.includes(k),
  );
  const at = list.indexOf(key);
  if (at < 0) return { phase: 1, fill: 0.5 };
  return { phase: second ? 2 : 1, fill: (at + 0.5) / list.length };
}
