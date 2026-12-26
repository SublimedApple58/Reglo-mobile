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

/** Piano 018: la voce chiesta (`target` del contratto) → il suo passo; `other:<chiave>` ha il passo suo. */
export const stepOfTarget = (target: string): EnrollStep | null =>
  isOther(target) ? target : (STEP_OF[target] ?? null);

/**
 * Piano 018: il nome breve di una voce nel riepilogo di più richieste («Foto · Firma · Certificato medico»).
 * Un documento in più si chiama come l'ha chiamato l'autoscuola (`label`), o «Documento».
 */
export const stepShortName = (step: string, label?: string | null): string => {
  if (isOther(step)) return label?.trim() || 'Documento';
  const what = WHAT[step as EnrollStepKey];
  if (!what) return 'Documento';
  const bare = what.replace(/^(La |Il |Lo |L')/, '');
  return bare.charAt(0).toUpperCase() + bare.slice(1);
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

/**
 * REG-981 — i motivi rapidi della segreteria, se il server manda solo il codice. Stesse frasi del server
 * (`reglo/lib/autoscuole/fascicolo/redo.ts`): per voce, perché lo stesso codice (`expired`) si dice diverso.
 */
const DOCUMENT_REASONS: Record<string, string> = {
  unreadable: 'Non si legge',
  expired: 'La scadenza è passata',
  back_missing: 'Manca il retro',
  cut_off: "L'immagine è tagliata",
  wrong_document: 'È un altro documento',
};
const REASONS: Record<string, Record<string, string>> = {
  photo: {
    face_not_visible: 'Il viso non si vede bene',
    background_not_plain: 'Lo sfondo non è chiaro',
    dark_glasses: 'Occhiali scuri o cappello',
    blurry: 'La foto è sfocata o scura',
  },
  signature: { not_readable: 'La firma non si legge', outside_box: 'La firma esce dal riquadro' },
  identity: DOCUMENT_REASONS,
  residence_permit: DOCUMENT_REASONS,
  health_card: DOCUMENT_REASONS,
  medical_certificate: {
    receipt_unreadable: 'La ricevuta non si legge',
    protocol_mismatch: 'Il protocollo non corrisponde',
    expired: 'È scaduto',
    anamnestic_missing: 'Manca il certificato anamnestico',
  },
};

/**
 * La frase di un motivo: quella del server se c'è, altrimenti dal dizionario dell'app. Un codice che l'app non
 * conosce non si mostra (meglio nessun motivo che un `face_not_visible` a schermo): resta la nota o la frase di riserva.
 */
export function reasonLabel(target: string, reason: StudentDossierRedo['reasons'][number]): string {
  const code = typeof reason === 'string' ? reason : reason.code;
  const label = typeof reason === 'string' ? null : reason.label?.trim();
  if (label) return label;
  const dict = isOther(target) ? DOCUMENT_REASONS : REASONS[target];
  return dict?.[code] ?? '';
}

const toFix = (step: EnrollStep, redo: StudentDossierRedo): DossierFix => ({
  step,
  // I documenti in più si chiamano come li ha chiamati l'autoscuola.
  what: isOther(step) ? redo.label?.trim() || 'Il documento' : WHAT[step],
  reason: redo.reasons.map((r) => reasonLabel(redo.target, r)).filter(Boolean).join(' · '),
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

const asSentence = (text: string) => {
  const t = text.trim();
  return /[.!?…]$/.test(t) ? t : `${t}.`;
};

/**
 * La frase della segreteria, una sola, in tipografia: i motivi e sotto la nota,
 * scritti di seguito come li direbbe una persona («L'immagine è tagliata. Il
 * retro è tagliato in basso.»). Niente riquadri, niente titolo e sottotitolo,
 * niente «Anna, dall'autoscuola:» davanti (Tiziano, 10/12). Sta nella card
 * «Da sistemare» e nel passo, sotto la foto da rifare.
 */
export function fixSentence(fix: DossierFix): string {
  const parts = [...fix.reason.split(' · '), fix.note ?? ''].map((p) => p.trim()).filter(Boolean);
  return parts.length ? parts.map(asSentence).join(' ') : "L'autoscuola ti chiede di rifarla.";
}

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

/** La riga del piccolo momento finale. */
export const fixedLine = (count: number) =>
  count > 1 ? "L'autoscuola ricontrolla tutto." : "L'autoscuola lo ricontrolla.";
