/**
 * REG-966 — i documenti del profilo (anteprime 09–13, plans/gestionale/007):
 * dalle letture del fascicolo alle miniature della pagina «Documenti» e alle
 * pagine del visore a tutto schermo. File puro, niente React.
 *
 * Si mostra solo ciò che c'è (un documento mai caricato non ha miniatura):
 * il profilo si consulta, il fascicolo si compila altrove.
 */
import { formatDocumentNumber } from '../dossier/documentReading';
import type {
  MedicalCertificateView,
  StudentContractState,
  StudentDocumentItem,
  StudentDossierRedo,
} from '../types/regloApi';

export type ProfileDocPage = {
  url: string;
  /** «Fronte» / «Retro»; vuoto per un documento di una pagina sola. */
  label: string;
};

export type ProfileDoc = {
  /** La chiave del visore: `identity`, `health_card`, `other:<chiave>`, `signature`… */
  key: string;
  title: string;
  /** Sotto la miniatura: «Scade il …», «Visita del …», «Da rifare». */
  subtitle: string;
  /** La segreteria l'ha rimandato indietro: velo sulla miniatura e «Da rifare» in nero. */
  redo: boolean;
  /** Le immagini, nell'ordine del visore. Vuoto = foglio disegnato (certificato senza ricevuta), non si apre. */
  pages: ProfileDocPage[];
  /** `signature` = firma su fondo bianco; `paper` = foglio disegnato. */
  look: 'photo' | 'signature' | 'paper';
  /** Riga grigia del visore: «N. CA 00000 AA · scade il 30/12/2031». */
  detail: string | null;
};

/** `YYYY-MM-DD` o ISO → «30/12/2031». Le date senza ora non passano dal fuso. */
export function formatDay(value: string | null | undefined): string | null {
  if (!value) return null;
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (plain) return `${plain[3]}/${plain[2]}/${plain[1]}`;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Rome' });
}

const IDENTITY_TITLE: Record<string, string> = {
  identity_card: "Carta d'identità",
  paper_identity_card: "Carta d'identità",
  driving_license: 'Patente',
  passport: 'Passaporto',
};

/** La voce rimandata (`target` di «Chiedi di rifare») per ogni documento. */
const REDO_TARGET: Record<string, string> = {
  identity: 'identity',
  health_card: 'health_card',
  residence_permit: 'residence_permit',
  medical_receipt: 'medical_certificate',
};

const titleOf = (item: StudentDocumentItem) => {
  if (item.requirement.kind === 'identity' && item.requirement.holder === 'student') {
    return IDENTITY_TITLE[item.document?.documentType ?? ''] ?? item.requirement.label;
  }
  return item.requirement.label;
};

const pagesOf = (item: StudentDocumentItem): ProfileDocPage[] => {
  const d = item.document;
  if (!d) return [];
  const both = !!d.front && !!d.back;
  return [
    ...(d.front ? [{ url: d.front, label: both ? 'Fronte' : '' }] : []),
    ...(d.back ? [{ url: d.back, label: both ? 'Retro' : '' }] : []),
  ];
};

export function buildProfileDocs(input: {
  documents: readonly StudentDocumentItem[];
  certificates: readonly MedicalCertificateView[];
  contract: StudentContractState | null;
  signatureUrl: string | null | undefined;
  /** Tutte le richieste «Chiedi di rifare» aperte (voci + documenti in più). */
  redos: readonly StudentDossierRedo[];
}): ProfileDoc[] {
  const redoTargets = new Set(input.redos.map((r) => r.target));
  const out: ProfileDoc[] = [];
  const certificate = input.certificates.find((c) => c.visitAt || c.expiresAt) ?? null;
  let medicalDone = false;

  for (const item of input.documents) {
    const pages = pagesOf(item);
    const key = item.requirement.key;
    const isMedical = item.requirement.kind === 'medical_receipt';
    if (pages.length === 0 && !(isMedical && certificate)) continue;
    const redo = redoTargets.has(REDO_TARGET[key] ?? key);
    const d = item.document;
    const number = d?.number ? `N. ${formatDocumentNumber(d.number)}` : null;
    let subtitle: string;
    let detail: string | null;
    if (isMedical) {
      medicalDone = true;
      const visit = formatDay(certificate?.visitAt);
      const expires = formatDay(certificate?.expiresAt ?? d?.expiresAt);
      subtitle = visit ? `Visita del ${visit}` : expires ? `Scade il ${expires}` : 'Ricevuta caricata';
      detail = [certificate?.protocol ? `Protocollo ${certificate.protocol}` : null, expires ? `scade il ${expires}` : null]
        .filter(Boolean)
        .join(' · ') || null;
    } else {
      const expires = formatDay(d?.expiresAt);
      subtitle = expires ? `Scade il ${expires}` : item.status === 'review' ? 'In verifica' : 'Caricato';
      detail = [number, expires ? `scade il ${expires}` : null].filter(Boolean).join(' · ') || null;
    }
    out.push({
      key,
      title: titleOf(item),
      subtitle: redo ? 'Da rifare' : subtitle,
      redo,
      pages,
      look: pages.length ? 'photo' : 'paper',
      detail,
    });
  }

  // Certificato senza la voce della ricevuta (server che non la chiede): foglio disegnato.
  if (!medicalDone && certificate?.visitAt) {
    out.push({
      key: 'medical_certificate',
      title: 'Certificato medico',
      subtitle: `Visita del ${formatDay(certificate.visitAt)}`,
      redo: redoTargets.has('medical_certificate'),
      pages: [],
      look: 'paper',
      detail: null,
    });
  }

  if (input.signatureUrl) {
    const signed = formatDay(input.contract?.signedAt);
    out.push({
      key: 'signature',
      title: 'Firma',
      subtitle: redoTargets.has('signature') ? 'Da rifare' : signed ? `Firmata il ${signed}` : 'La tua firma',
      redo: redoTargets.has('signature'),
      pages: [{ url: input.signatureUrl, label: '' }],
      look: 'signature',
      detail: null,
    });
  }
  return out;
}

/** Il sottotitolo della riga «Documenti» nel Profilo: la prima cosa da rifare, o quanti sono. */
export function documentsRowSubtitle(docs: readonly ProfileDoc[]): { text: string; todo: boolean } {
  const redo = docs.find((d) => d.redo);
  if (redo) return { text: `${redo.title} da rifare`, todo: true };
  if (docs.length === 0) return { text: 'Nessun documento', todo: false };
  return { text: docs.length === 1 ? '1 documento' : `${docs.length} documenti`, todo: false };
}
