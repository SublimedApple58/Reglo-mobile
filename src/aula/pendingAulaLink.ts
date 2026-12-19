/**
 * Reglo Aula, universal link (piano 025 fase 6, B2 del piano 010): `https://app.reglo.it/aula-live/CODICE` aperto
 * dalla fotocamera di sistema o da un messaggio. Come il link dell'istruttore (`pendingInstructorLink.ts`): il link
 * si tiene qui finché la sessione non è pronta (anche dopo un login), poi l'AuthGate apre la pagina dal vivo
 * (con codice) o il foglio «Entra in aula» (`/aula-live` senza codice). File puro (niente React Native).
 */
import { aulaLinkCode } from './aulaCode';

export type PendingAulaLink = { code: string | null };

let pending: PendingAulaLink | null = null;
const listeners = new Set<() => void>();

/** Avvisa chi aspetta (AuthGate) quando arriva un link con l'app già aperta. */
export function subscribePendingAulaLink(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setPendingAulaLink(link: PendingAulaLink) {
  pending = link;
  listeners.forEach((l) => l());
}

export function takePendingAulaLink(): PendingAulaLink | null {
  const link = pending;
  pending = null;
  return link;
}

/**
 * Il link dell'Aula da un path/URL di sistema, o null. Per gli universal link expo-router passa l'URL intero
 * (`https://app.reglo.it/aula-live/ABC123`); per lo schema dell'app il percorso dopo `://` (`/aula-live/ABC123`,
 * che arriva da `…reglo-mobile:///aula-live/ABC123`).
 */
export function aulaLinkFromSystemPath(path: string): PendingAulaLink | null {
  if (!/aula-live/i.test(path)) return null;
  // Universal link: si accettano solo quelli di app.reglo.it.
  if (/^https?:\/\//i.test(path) && !/^https?:\/\/app\.reglo\.it(\/|$)/i.test(path)) return null;
  return aulaLinkCode(path);
}
