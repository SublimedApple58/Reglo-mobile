import type { StudentDossierOutstanding, StudentDossierPayload } from '../types/regloApi';
import type { DossierHomeState } from '../screens/allievoHome/homeModel';
import { dossierFixes, extraRedos, fixCta, fixSentence } from './redo';
import { dossierRequests, requestsHomeState } from './requests';

/**
 * REG-981 — il fascicolo dopo il via (decisioni di Tiziano, 17/12/2026). Il via si dà anche a fascicolo
 * incompleto: l'allievo entra e la home gli dice cosa manca. La segreteria può togliere il via: l'app si ferma sul
 * fascicolo (schermata di blocco) finché non torna. Contratto: `reglo/plans/gestionale/reg-981-contratto-api.md`.
 * File puro: `npm run test:dossier`.
 */

export type DossierAccessState = 'off' | 'waiting_go' | 'inside' | 'revoked';

/** Dove sta l'allievo. Server senza `access` (precedenti a REG-981): lo dice solo il cancello. */
export function dossierAccess(payload: StudentDossierPayload | null | undefined): DossierAccessState {
  if (!payload || !payload.enabled) return 'off';
  if (payload.access) return payload.access.status;
  return payload.gate === 'pending_review' ? 'waiting_go' : 'inside';
}

/** La voce del fascicolo → il passo che la fa (`field` scioglie le voci che hanno due passi). */
export function stepOfItem(key: string, field: string | null): string {
  switch (key) {
    case 'personal_data':
      return field === 'citizenship' ? 'residence' : 'tax';
    case 'tax_code':
      return 'tax';
    case 'identity_document':
      return field === 'residencePermit' ? 'permit' : 'document';
    case 'residence':
      return 'residence';
    case 'photo_signature':
      return field === 'signature' ? 'signature' : 'photo';
    case 'medical_certificate':
      return 'medical';
    case 'guardian':
      return 'guardian';
    case 'contract':
      return 'contract';
    default:
      return key;
  }
}

/** Il motivo senza il punto finale: in home sta fra virgolette, su una riga. */
const quoteText = (sentence: string) => sentence.replace(/\.$/, '');

/**
 * Cosa mostra la home a un allievo dentro (`inside`). Le voci che aspettano altri (`waiting`, la firma del
 * genitore) non sono cose da fare per lui: niente card. Le rimandate usano le frasi di sempre: titolo
 * `fixCta` («Rifai la foto»), motivo `fixSentence` (quello della segreteria, o la sua nota).
 */
export function homeStateOf(o: StudentDossierOutstanding | null | undefined): DossierHomeState | null {
  if (!o || (o.todo.length === 0 && o.redo.length === 0)) return null;
  const fixes = dossierFixes([], o.redo);
  return {
    redo: fixes.length ? { step: String(fixes[0].step), title: fixCta(fixes), reason: quoteText(fixSentence(fixes[0])) } : null,
    // `key` = la voce del fascicolo: due voci possono aprire lo stesso passo (dati anagrafici e codice fiscale → `tax`).
    missing: o.todo.map((t) => ({ key: `todo:${t.key}`, step: stepOfItem(t.key, t.field), label: t.title })),
  };
}

type EnabledDossier = Extract<StudentDossierPayload, { enabled: true }>;

/**
 * Cosa resta da fare: `outstanding` del server; se manca (server precedenti a REG-981) lo si ricava dalle voci,
 * con le stesse regole (le rimandate non stanno anche fra le mancanti, le voci in verifica non ci sono).
 */
export function outstandingOf(payload: EnabledDossier): StudentDossierOutstanding {
  if (payload.outstanding) return payload.outstanding;
  const redo: StudentDossierOutstanding['redo'] = [
    ...payload.items.flatMap((i) => (i.redo ?? []).map((r) => ({ ...r, key: i.key }))),
    ...extraRedos(payload.extraDocuments).map((r) => ({ ...r, key: r.target as `other:${string}` })),
  ];
  const todo = payload.items
    .filter((i) => i.state === 'todo' && !(i.redo ?? []).length)
    .map((i) => ({ key: i.key, title: i.title, field: i.fields[0] ?? null }));
  const waiting = payload.items.filter((i) => i.state === 'waiting').map((i) => ({ key: i.key, title: i.title }));
  return { any: redo.length + todo.length + waiting.length > 0, todo, redo, waiting };
}

/** Lo stato della home dal fascicolo letto: solo a via dato e con qualcosa da fare. */
export function homeDossierState(payload: StudentDossierPayload | null | undefined): DossierHomeState | null {
  if (!payload || !payload.enabled || dossierAccess(payload) !== 'inside') return null;
  // Piano 018: già iscritto «da non disturbare» = solo le richieste della segreteria, mai «Ti mancano X».
  if (payload.scope === 'requests') return requestsHomeState(dossierRequests(outstandingOf(payload)));
  return homeStateOf(outstandingOf(payload));
}

/**
 * C'è davvero qualcosa da rifare? Solo allora «Una cosa da rifare» apre il percorso (`/iscrizione`, modo `fix`).
 * Fascicolo spento per l'app (modulo spento o già iscritto «da non disturbare», REG-872) o tutto già rifatto: il
 * percorso si aprirebbe per un attimo sullo skeleton e si richiuderebbe da solo (26/12/2026).
 */
export function hasDossierFixes(payload: StudentDossierPayload | null | undefined): boolean {
  // Piano 018: con le sole richieste (`scope: "requests"`) il percorso non esiste: si apre il passo a sé.
  if (!payload || !payload.enabled || payload.scope === 'requests') return false;
  return dossierFixes(payload.items, extraRedos(payload.extraDocuments)).length > 0;
}

/** `key` = la voce (unica, per React); `step` = il passo che apre, che due voci possono avere in comune. */
export type PausedItem = { key: string; step: string; title: string; detail: string };

export type PausedState = {
  /** Una voce sola: l'icona è la voce e il titolo dice cosa fare. Più voci: il timbro e le righe. */
  items: PausedItem[];
  title: string;
  /** La nota della segreteria fra virgolette; senza nota, con una voce rimandata sola, il suo motivo; se no niente. */
  line: string | null;
  /** La CTA della barra in fondo: apre la prima voce. */
  cta: string;
};

const CTA_ONE: Record<string, string> = {
  photo: 'Fai la foto',
  signature: 'Firma',
  medical: 'Carica il certificato',
  residence: 'Scrivi la residenza',
  document: 'Fotografa il documento',
  permit: 'Fotografa il permesso',
  tax: 'Fotografa la tessera',
  guardian: 'Aggiungi il genitore',
  contract: 'Firma il contratto',
};

/**
 * La schermata di blocco (via tolto). Prima le voci rimandate, poi quelle mai fatte. Nessuna voce da fare
 * (tutto rifatto, in verifica o in mano al genitore) = null: si aspetta il via come chi non l'ha mai avuto.
 */
export function pausedState(payload: StudentDossierPayload | null | undefined): PausedState | null {
  if (!payload || !payload.enabled || dossierAccess(payload) !== 'revoked') return null;
  const o = outstandingOf(payload);
  const fixes = dossierFixes([], o.redo);
  const items: PausedItem[] = [
    ...fixes.map((f) => ({ key: `redo:${String(f.step)}`, step: String(f.step), title: fixCta([f]), detail: fixSentence(f) })),
    ...o.todo
      .map((t) => ({ key: `todo:${t.key}`, step: stepOfItem(t.key, t.field), title: t.title, detail: 'Da fare' }))
      .filter((t) => !fixes.some((f) => String(f.step) === t.step)),
  ];
  if (items.length === 0) return null;
  const one = items.length === 1 ? items[0] : null;
  const note = payload.access?.revokeNote?.trim() || null;
  const line = note ? `«${note}»` : one && fixes.length ? `«${quoteText(fixSentence(fixes[0]))}»` : null;
  // Una voce rimandata: titolo «Rifai la foto e riparti», CTA «Fai la foto» (giro 3 approvato). Una voce mai fatta:
  // il titolo è già l'azione («Carica il certificato e riparti»), la CTA non la ripete.
  const redoOne = one !== null && fixes.length === 1;
  return {
    items,
    title: one
      ? `${redoOne ? one.title : (CTA_ONE[one.step] ?? 'Completa il fascicolo')} e riparti`
      : `Sistema ${items.length} cose e riparti`,
    line,
    cta: redoOne ? (CTA_ONE[one.step] ?? 'Comincia') : 'Comincia',
  };
}
