/**
 * REG-981 «Blocca app»: il server rifiuta le azioni con cui l'allievo prende una guida (prenotazione, slot liberi,
 * posti liberati, scambi, guide di gruppo) con `{ success: false, code: "APP_BLOCKED" }` (contratto
 * `reglo/plans/gestionale/reg-981-contratto-api.md` §6). L'app allora rilegge il fascicolo e va sul blocco.
 * File puro (niente React Native): `npm run test:dossier`.
 */

/** Il codice del server: si legge SOLO da `code`, mai dal `message` (è testo per l'allievo, può cambiare). */
export const APP_BLOCKED = 'APP_BLOCKED';

/**
 * Le chiamate che restano aperte anche con l'app bloccata: il fascicolo e il suo caricamento (è da lì che
 * l'allievo rientra). Da qui un APP_BLOCKED non deve mai far rileggere il fascicolo: rileggerlo rifarebbe la
 * stessa chiamata, e così via in loop.
 */
const DOSSIER_PATHS = ['/api/autoscuole/me/fascicolo', '/api/students/me/', '/api/documents/'];

const normalize = (path: string) => {
  const noQuery = path.split('?')[0];
  const withSlash = noQuery.startsWith('/') ? noQuery : `/${noQuery}`;
  return withSlash.startsWith('/api/') ? withSlash : `/api${withSlash}`;
};

export const isDossierPath = (path: string) => {
  const p = normalize(path);
  return DOSSIER_PATHS.some((d) => (d.endsWith('/') ? p.startsWith(d) : p === d || p.startsWith(`${d}/`)));
};

/** La risposta dice «app bloccata» ed è una chiamata che può farlo (non il fascicolo né i suoi documenti). */
export function isAppBlockedResponse(path: string, json: unknown): boolean {
  if (!json || typeof json !== 'object') return false;
  if ((json as { code?: unknown }).code !== APP_BLOCKED) return false;
  return !isDossierPath(path);
}

/** Al massimo un avviso ogni tanto: più rifiuti di fila (es. slot e giorni insieme) = una sola rilettura. */
export const APP_BLOCKED_COOLDOWN_MS = 5_000;

export function createAppBlockedGate(cooldownMs = APP_BLOCKED_COOLDOWN_MS) {
  let last = -Infinity;
  return (now: number) => {
    if (now - last < cooldownMs) return false;
    last = now;
    return true;
  };
}
