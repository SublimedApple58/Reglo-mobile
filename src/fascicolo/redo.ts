import type { StudentDossierExtraDocument, StudentDossierItem, StudentDossierRedo } from '../types/regloApi';
import { ENROLL_ORDER, type EnrollStep, type EnrollStepKey } from './enrollment';

/**
 * «Da sistemare» (10/12/2026, REG-865) — la segreteria rimanda indietro una
 * voce del fascicolo con uno o più motivi e una nota. L'allievo la rifà nel
 * passo di sempre e la voce torna «In verifica»: non c'è niente di nuovo da
 * chiamare, il server chiude la richiesta quando il contenuto cambia.
 * Contratto: `/tmp/hiro-contratto-rifiuto.md` → `../reglo/docs/features/`.
 * File puro: `npm run test:dossier`.
 */

/** La voce rimandata → il passo che la rifà. I documenti in più (`other:<chiave>`) hanno il passo con la loro chiave. */
const STEP_OF: Record<string, EnrollStepKey> = {
  photo: 'photo',
  signature: 'signature',
  identity: 'document',
  residence_permit: 'permit',
  health_card: 'tax',
  medical_certificate: 'medical',
};

/** Come si chiama la cosa da rifare, nella card e nelle frasi. */
const WHAT: Record<EnrollStepKey, string> = {
  tax: 'La tessera sanitaria',
  document: "Il documento d'identità",
  permit: 'Il permesso di soggiorno',
  residence: 'La residenza',
  photo: 'La foto',
  signature: 'La firma',
  medical: 'Il certificato medico',
  guardian: 'Il genitore',
  contract: 'Il contratto',
};

export type DossierFix = {
  step: EnrollStep;
  /** «La foto» */
  what: string;
  /** «Il viso non si vede bene · Occhiali scuri o cappello»; vuoto se c'è solo la nota. */
  reason: string;
  note: string | null;
  requestedBy: string | null;
};

const isOther = (step: string): step is `other:${string}` => /^other:[a-z0-9_]{2,40}$/.test(step);

const toFix = (step: EnrollStep, redo: StudentDossierRedo): DossierFix => ({
  step,
  // I documenti in più si chiamano come li ha chiamati l'autoscuola.
  what: isOther(step) ? redo.label?.trim() || 'Il documento' : WHAT[step],
  reason: redo.reasons.map((r) => r.label.trim()).filter(Boolean).join(' · '),
  note: redo.note?.trim() || null,
  requestedBy: redo.requestedBy?.trim() || null,
});

/**
 * Il titolo della riga di una voce rimandata: se nella voce del documento
 * d'identità è stato rimandato solo il permesso di soggiorno, la riga si chiama così.
 */
export const redoRowTitle = (item: Pick<StudentDossierItem, 'title' | 'redo'>) => {
  const targets = (item.redo ?? []).map((r) => r.target);
  return targets.length > 0 && targets.every((t) => t === 'residence_permit') ? 'Permesso di soggiorno' : item.title;
};

/**
 * Le richieste aperte sui documenti in più (REG-965, `extraDocuments` del
 * fascicolo): solo quelli ancora da ricaricare, col nome dato dall'autoscuola.
 */
export const extraRedos = (extra: readonly StudentDossierExtraDocument[] | null | undefined): StudentDossierRedo[] =>
  (extra ?? [])
    .filter((d) => d.state === 'todo' && d.redo)
    .map((d) => ({ ...d.redo!, target: d.redo!.target || d.requirement, label: d.label }));

/**
 * Le cose da sistemare, nell'ordine dei passi. Una per passo (la richiesta più
 * recente). `extra` = le richieste sui documenti in più (`other:<chiave>`),
 * che non hanno una voce nel fascicolo: vanno in fondo, nell'ordine di arrivo.
 */
export function dossierFixes(
  items: readonly Pick<StudentDossierItem, 'redo'>[],
  extra: readonly StudentDossierRedo[] = [],
): DossierFix[] {
  const byStep = new Map<EnrollStep, { fix: DossierFix; at: string }>();
  const all = [...items.flatMap((item) => item.redo ?? []), ...extra];
  for (const redo of all) {
    const step: EnrollStep | undefined = isOther(redo.target) ? redo.target : STEP_OF[redo.target];
    if (!step) continue;
    const seen = byStep.get(step);
    if (!seen || redo.requestedAt > seen.at) byStep.set(step, { fix: toFix(step, redo), at: redo.requestedAt });
  }
  const others = [...byStep.entries()]
    .filter(([step]) => isOther(step))
    .sort((a, b) => a[1].at.localeCompare(b[1].at))
    .map(([, v]) => v.fix);
  return [...ENROLL_ORDER.filter((step) => byStep.has(step)).map((step) => byStep.get(step)!.fix), ...others];
}

/**
 * Il riquadro del motivo dentro il passo: cosa non va e, sotto, la nota della
 * segreteria così com'è. Niente «Anna, dall'autoscuola:» davanti (Tiziano,
 * 10/12: suona male): che lo chiede l'autoscuola lo dice già la schermata.
 */
export function fixNotice(fix: DossierFix): { title: string; text: string | null } {
  if (!fix.reason) return { title: fix.note ?? 'Da rifare', text: null };
  return { title: fix.reason, text: fix.note };
}

/** La nota della segreteria sotto il motivo, nella card. Se c'è solo la nota è già la riga del motivo: non si ripete. */
export const fixNoteLine = (fix: DossierFix) => (fix.note && fix.reason ? fix.note : null);

const CTA_VERB: Partial<Record<EnrollStepKey, string>> = { medical: 'Sistema' };
const CTA_WHAT: Record<EnrollStepKey, string> = {
  tax: 'la tessera',
  document: 'il documento',
  permit: 'il permesso',
  residence: 'la residenza',
  photo: 'la foto',
  signature: 'la firma',
  medical: 'il certificato',
  guardian: 'il genitore',
  contract: 'il contratto',
};

/** La CTA della card: dice cosa si fa («Rifai la foto», «Rifai la foto e la firma»). */
export function fixCta(fixes: readonly DossierFix[]): string {
  const verb = (f: DossierFix) => (isOther(f.step) ? 'Rifai' : (CTA_VERB[f.step] ?? 'Rifai'));
  // Un documento in più ha un nome suo, spesso lungo: nella CTA è «il documento».
  const what = (f: DossierFix) => (isOther(f.step) ? 'il documento' : CTA_WHAT[f.step]);
  if (fixes.length === 1) return `${verb(fixes[0])} ${what(fixes[0])}`;
  if (fixes.length === 2 && verb(fixes[0]) === verb(fixes[1]) && what(fixes[0]) !== what(fixes[1])) {
    return `${verb(fixes[0])} ${what(fixes[0])} e ${what(fixes[1])}`;
  }
  return 'Sistema tutto';
}

/** La riga della card in home sotto il nome della cosa: il motivo, o la nota se c'è solo quella. */
export const fixLine = (fix: DossierFix) => fix.reason || fix.note || "L'autoscuola ti chiede di rifarla.";

/** La riga del piccolo momento finale. */
export const fixedLine = (count: number) =>
  count > 1 ? "L'autoscuola ricontrolla tutto." : "L'autoscuola lo ricontrolla.";
