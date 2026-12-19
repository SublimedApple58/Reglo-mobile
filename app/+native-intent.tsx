import {
  instructorCodeFromSystemPath,
  setPendingInstructorLinkCode,
} from '../src/utils/pendingInstructorLink';
import { aulaLinkFromSystemPath, setPendingAulaLink } from '../src/aula/pendingAulaLink';

/**
 * Riscrive i link di sistema prima che expo-router li risolva.
 * REG-451: `…://associa-istruttore?code=X` (dalla pagina web del QR istruttore)
 * → atterra sulla home e l'AuthGate apre il flusso di associazione appena la
 * sessione è pronta (anche dopo un login).
 * Piano 025 fase 6: `https://app.reglo.it/aula-live/CODICE` (universal link del QR dell'aula) → stessa strada:
 * home, poi l'AuthGate apre la pagina dal vivo (o «Entra in aula» se il link non ha il codice).
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    const code = instructorCodeFromSystemPath(path);
    if (code) {
      setPendingInstructorLinkCode(code);
      return '/(tabs)/home';
    }
    const aula = aulaLinkFromSystemPath(path);
    if (aula) {
      setPendingAulaLink(aula);
      return '/(tabs)/home';
    }
  } catch {
    // mai bloccare l'apertura dell'app per un link malformato
  }
  return path;
}
