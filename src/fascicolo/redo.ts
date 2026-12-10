import type { StudentDossierItem, StudentDossierRedo } from '../types/regloApi';
import { ENROLL_ORDER, type EnrollStepKey } from './enrollment';

/**
 * «Da sistemare» (10/12/2026, REG-865) — la segreteria rimanda indietro una
 * voce del fascicolo con uno o più motivi e una nota. L'allievo la rifà nel
 * passo di sempre e la voce torna «In verifica»: non c'è niente di nuovo da
 * chiamare, il server chiude la richiesta quando il contenuto cambia.
 * Contratto: `/tmp/hiro-contratto-rifiuto.md` → `../reglo/docs/features/`.
 * File puro: `npm run test:dossier`.
 */

/** La voce rimandata → il passo che la rifà. Il permesso di soggiorno non ha ancora un passo suo. */
const STEP_OF: Record<string, EnrollStepKey> = {
  photo: 'photo',
  signature: 'signature',
  identity: 'document',
  health_card: 'tax',
  medical_certificate: 'medical',
};

/** Come si chiama la cosa da rifare, nella card e nelle frasi. */
const WHAT: Record<EnrollStepKey, string> = {
  tax: 'La tessera sanitaria',
  document: "Il documento d'identità",
  residence: 'La residenza',
  photo: 'La foto',
  signature: 'La firma',
  medical: 'Il certificato medico',
  guardian: 'Il genitore',
  contract: 'Il contratto',
};

export type DossierFix = {
  step: EnrollStepKey;
  /** «La foto» */
  what: string;
  /** «Il viso non si vede bene · Occhiali scuri o cappello»; vuoto se c'è solo la nota. */
  reason: string;
  note: string | null;
  requestedBy: string | null;
};

const toFix = (step: EnrollStepKey, redo: StudentDossierRedo): DossierFix => ({
  step,
  what: WHAT[step],
  reason: redo.reasons.map((r) => r.label.trim()).filter(Boolean).join(' · '),
  note: redo.note?.trim() || null,
  requestedBy: redo.requestedBy?.trim() || null,
});

/** Le cose da sistemare, nell'ordine dei passi. Una per passo (la richiesta più recente). */
export function dossierFixes(items: readonly Pick<StudentDossierItem, 'redo'>[]): DossierFix[] {
  const byStep = new Map<EnrollStepKey, { fix: DossierFix; at: string }>();
  for (const item of items) {
    for (const redo of item.redo ?? []) {
      const step = STEP_OF[redo.target];
      if (!step) continue;
      const seen = byStep.get(step);
      if (!seen || redo.requestedAt > seen.at) byStep.set(step, { fix: toFix(step, redo), at: redo.requestedAt });
    }
  }
  return ENROLL_ORDER.filter((step) => byStep.has(step)).map((step) => byStep.get(step)!.fix);
}

/** Il riquadro del motivo dentro il passo: cosa non va, e la nota di chi l'ha chiesto. */
export function fixNotice(fix: DossierFix): { title: string; text: string | null } {
  const who = fix.requestedBy ? `${fix.requestedBy}, dall'autoscuola` : "Dall'autoscuola";
  if (!fix.reason) return { title: 'Da rifare', text: fix.note ? `${who}: ${fix.note}` : `Te lo chiede ${fix.requestedBy ? `${fix.requestedBy}, dall'autoscuola` : "l'autoscuola"}.` };
  return {
    title: fix.reason,
    text: fix.note ? `${who}: ${fix.note}` : `Te lo chiede ${fix.requestedBy ? `${fix.requestedBy}, dall'autoscuola` : "l'autoscuola"}.`,
  };
}

/** La nota di chi l'ha chiesto, com'è scritta: «Anna: «Senza occhiali da sole, grazie.»». */
export const fixNoteLine = (fix: DossierFix) =>
  fix.note && fix.reason ? `${fix.requestedBy ?? "L'autoscuola"}: «${fix.note}»` : null;

const CTA_VERB: Partial<Record<EnrollStepKey, string>> = { medical: 'Sistema' };
const CTA_WHAT: Record<EnrollStepKey, string> = {
  tax: 'la tessera',
  document: 'il documento',
  residence: 'la residenza',
  photo: 'la foto',
  signature: 'la firma',
  medical: 'il certificato',
  guardian: 'il genitore',
  contract: 'il contratto',
};

/** La CTA della card: dice cosa si fa («Rifai la foto», «Rifai la foto e la firma»). */
export function fixCta(fixes: readonly DossierFix[]): string {
  const verb = (f: DossierFix) => CTA_VERB[f.step] ?? 'Rifai';
  if (fixes.length === 1) return `${verb(fixes[0])} ${CTA_WHAT[fixes[0].step]}`;
  if (fixes.length === 2 && verb(fixes[0]) === verb(fixes[1])) {
    return `${verb(fixes[0])} ${CTA_WHAT[fixes[0].step]} e ${CTA_WHAT[fixes[1].step]}`;
  }
  return 'Sistema tutto';
}

/** La riga della card in home sotto il nome della cosa: il motivo, o la nota se c'è solo quella. */
export const fixLine = (fix: DossierFix) => fix.reason || fix.note || "L'autoscuola ti chiede di rifarla.";

/** La riga del piccolo momento finale. */
export const fixedLine = (count: number) =>
  count > 1 ? "L'autoscuola ricontrolla tutto." : "L'autoscuola lo ricontrolla.";
