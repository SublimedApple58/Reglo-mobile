/**
 * REG-857 — certificato medico (anteprima m10, plans/gestionale/anteprime-approvate/reg-844).
 * File puro: si prova con `npm run test:dossier`.
 *
 * Niente AI: l'allievo fotografa la ricevuta e scrive il protocollo con la
 * foto accanto (quando ci sarà il collegamento con la Motorizzazione lo cerca
 * Reglo: `lookupAvailable`). Il server (REG-851) vuole il protocollo
 * maiuscolo senza spazi, 4–40 caratteri tra lettere, cifre e `/ . -`; la
 * visita mai nel futuro; la scadenza la calcola lui.
 */
import type { MedicalCertificateView, MedicalDoctorType, StudentDocumentItem } from '../types/regloApi';

export type MedicalDraft = {
  /** `uri` = foto appena fatta (da caricare); `url` = quella già salvata. */
  receipt: { uri?: string; url?: string } | null;
  protocol: string;
  /** `YYYY-MM-DD` */
  visitAt: string | null;
  doctorType: MedicalDoctorType;
};

export const EMPTY_MEDICAL: MedicalDraft = { receipt: null, protocol: '', visitAt: null, doctorType: 'monocratic' };

export const DOCTOR_TYPES: Array<{ value: MedicalDoctorType; label: string }> = [
  { value: 'monocratic', label: 'Medico' },
  { value: 'commission', label: 'Commissione' },
];

/** Come lo salva il server: maiuscolo, senza spazi. */
export const normalizeProtocol = (value: string) => value.replace(/\s+/g, '').toUpperCase();

export const protocolValid = (value: string) => /^[A-Z0-9/.-]{4,40}$/.test(normalizeProtocol(value));

/** Dal server alla bozza: certificato della pratica e foto della ricevuta. */
export function draftFromServer(
  certificate: MedicalCertificateView | null | undefined,
  receipt: StudentDocumentItem | null | undefined,
): MedicalDraft {
  const url = receipt?.document?.front ?? null;
  return {
    receipt: url ? { url } : null,
    protocol: certificate?.protocol ?? '',
    visitAt: certificate?.visitAt ?? null,
    doctorType: certificate?.doctorType ?? 'monocratic',
  };
}

export const medicalComplete = (d: MedicalDraft, today: string) =>
  Boolean(d.receipt) && protocolValid(d.protocol) && !!d.visitAt && d.visitAt <= today;

/** Il PUT di «Salva». */
/** È cambiato qualcosa rispetto al certificato salvato? («Salva» del passo rimandato, come `identityChanged`.) */
export const medicalChanged = (d: MedicalDraft, saved: MedicalDraft) =>
  Boolean(d.receipt?.uri) ||
  normalizeProtocol(d.protocol) !== normalizeProtocol(saved.protocol) ||
  (d.visitAt ?? null) !== (saved.visitAt ?? null) ||
  d.doctorType !== saved.doctorType;

export const medicalPatch = (d: MedicalDraft, caseId?: string | null) => ({
  ...(caseId ? { caseId } : {}),
  protocol: normalizeProtocol(d.protocol),
  visitAt: d.visitAt,
  doctorType: d.doctorType,
});

/** La pratica da scrivere: con più pratiche aperte serve il suo id (la più recente). */
export const targetCaseId = (certificates: MedicalCertificateView[] | undefined) =>
  certificates && certificates.length > 1 ? certificates[0].caseId : null;

/** Anamnestico: l'allievo vede solo se manca (la spunta la mette la segreteria, REG-962). */
export const medicalHistoryMissing = (cases: Array<{ caseId: string; verifiedAt: string | null }> | undefined, caseId?: string | null) => {
  if (!cases?.length) return false;
  const current = (caseId && cases.find((c) => c.caseId === caseId)) || cases[0];
  return !current.verifiedAt;
};
