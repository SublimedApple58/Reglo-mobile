import type { Href } from 'expo-router';
import type { StudentDossierItem, StudentDossierItemKey } from '../types/regloApi';

/**
 * REG-877 — link diretto a ogni voce e a ogni campo del fascicolo:
 *   /home/fascicolo/<voce>?campo=<campo>
 * È la destinazione degli avvisi «correggi questo dato» (003 #20): la push
 * porta `data.voce` e `data.campo`, la rotta `fascicolo/[voce]` li risolve.
 *
 * Una voce si apre solo se ha già la sua schermata. Oggi: foto e firma (le
 * schermate di sempre), codice fiscale e dati anagrafici (tessera, REG-853), documento d'identità
 * (REG-854), residenza e cittadinanza (REG-855), foto e firma (REG-856), certificato medico (REG-857), genitore (REG-860), contratto e privacy (REG-858). Le altre arrivano con i passi REG-853…860: finché non
 * ci sono la riga non ha freccia e non si tocca, e il link porta alla
 * schermata del fascicolo con quella voce in vista.
 */

/** Nomi della voce nell'URL (italiano, stabili: li usano le push). */
export const DOSSIER_SLUG: Record<StudentDossierItemKey, string> = {
  personal_data: 'dati-anagrafici',
  tax_code: 'codice-fiscale',
  identity_document: 'documento',
  residence: 'residenza',
  photo_signature: 'foto-e-firma',
  medical_certificate: 'certificato-medico',
  contract: 'contratto',
  guardian: 'genitore',
};

const SLUG_TO_KEY = Object.fromEntries(
  Object.entries(DOSSIER_SLUG).map(([key, slug]) => [slug, key]),
) as Record<string, StudentDossierItemKey>;

export const dossierKeyFromSlug = (slug: string | undefined | null): StudentDossierItemKey | null =>
  (slug && (SLUG_TO_KEY[slug] ?? (slug in DOSSIER_SLUG ? (slug as StudentDossierItemKey) : null))) || null;

/** Il link pubblico di una voce (e di un suo campo). */
export const dossierLink = (key: StudentDossierItemKey, field?: string | null): Href =>
  (field
    ? { pathname: '/(tabs)/home/fascicolo/[voce]', params: { voce: DOSSIER_SLUG[key], campo: field } }
    : { pathname: '/(tabs)/home/fascicolo/[voce]', params: { voce: DOSSIER_SLUG[key] } }) as Href;

/**
 * La schermata che compila un campo, se esiste già. Foto e firma: le schermate
 * di oggi (foto del profilo, pad della firma), aperte dalla home.
 */
export function dossierScreenFor(key: StudentDossierItemKey, field?: string | null): Href | null {
  // REG-853: codice fiscale e dati anagrafici dalla tessera sanitaria (la
  // cittadinanza arriva col passo della residenza, REG-855).
  if (key === 'tax_code' || (key === 'personal_data' && field !== 'citizenship')) return '/(tabs)/home/fascicolo-tessera' as Href;
  // REG-855: residenza e cittadinanza.
  if (key === 'residence' || (key === 'personal_data' && field === 'citizenship')) return '/(tabs)/home/fascicolo-residenza' as Href;
  // REG-854: documento d'identità; il permesso di soggiorno ha il suo passo (10/12).
  if (key === 'identity_document') {
    return (field === 'residencePermit' ? '/(tabs)/home/fascicolo-permesso' : '/(tabs)/home/fascicolo-documento') as Href;
  }
  // REG-856: foto e firma nel loro passo (che apre le schermate di sempre).
  if (key === 'photo_signature') return '/(tabs)/home/fascicolo-foto-firma' as Href;
  // REG-857: certificato medico (si può rimandare).
  if (key === 'medical_certificate') return '/(tabs)/home/fascicolo-certificato' as Href;
  // REG-860: genitore dei minorenni (nome; il link lo condivide l'allievo).
  if (key === 'guardian') return '/(tabs)/home/fascicolo-genitore' as Href;
  // REG-858: contratto e privacy (casella di conferma, niente codice).
  if (key === 'contract') return '/(tabs)/home/fascicolo-contratto' as Href;
  return null;
}

/** Il primo campo da sistemare di una voce (per «Inizia» e per il tocco sulla riga). */
export const firstOpenField = (item: StudentDossierItem): string | null =>
  item.issues.find((i) => i.severity !== 'notice' && i.field)?.field ?? item.fields[0] ?? null;

/** La voce si apre? (ha una schermata e c'è qualcosa da fare). */
export const dossierItemOpens = (item: StudentDossierItem) =>
  item.state !== 'done' && dossierScreenFor(item.key, firstOpenField(item)) !== null;

/**
 * La card protagonista della schermata: la prima voce da fare che si può
 * aprire. Se nessuna si apre ancora, niente card (restano le righe).
 */
export const dossierHero = (items: StudentDossierItem[]) =>
  items.find((i) => i.state === 'todo' && dossierItemOpens(i)) ?? null;

/** Testi della card protagonista (anteprima m02). */
export const DOSSIER_HERO_COPY: Record<StudentDossierItemKey, { title: string; line: string }> = {
  personal_data: { title: 'I tuoi dati', line: 'Nome, cognome, nascita e cittadinanza' },
  tax_code: { title: 'Il codice fiscale', line: 'Inquadra la tessera sanitaria' },
  identity_document: { title: "Il documento d'identità", line: 'Fotografa il davanti e il dietro' },
  residence: { title: 'La residenza', line: "L'indirizzo dove abiti" },
  photo_signature: { title: 'La foto e la firma', line: 'Una foto del viso e la tua firma' },
  medical_certificate: { title: 'Il certificato medico', line: 'Fotografa la ricevuta che ti dà il medico' },
  contract: { title: 'Il contratto', line: 'Leggilo e firmalo' },
  guardian: { title: 'Il genitore', line: 'Il suo nome: gli mandi un link' },
};
