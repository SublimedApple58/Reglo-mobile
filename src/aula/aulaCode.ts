/**
 * Reglo Aula dal vivo (piano 025 §2.8): il codice del quiz in aula e le parole degli errori.
 * File puro (niente React Native).
 *
 * Il codice è di 6 caratteri, maiuscole e numeri senza quelli ambigui (niente I, O, 0, 1: `generateJoinCode` del
 * web). Si scrive come si vuole: qui si tiene solo ciò che può esserci, maiuscolo, e si mostra con lo spazio dopo il
 * terzo («K7M 4QX»), come il codice di verifica di Airbnb.
 */

export const AULA_CODE_LENGTH = 6;

/** Ciò che l'allievo scrive → il codice pulito (al più 6 caratteri). */
export function cleanAulaCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, AULA_CODE_LENGTH);
}

/** «K7M4QX» → «K7M 4QX». */
export function formatAulaCode(code: string): string {
  return code.length > 3 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
}

/**
 * Il codice da un link dell'Aula (B2 del piano 010, stesso parsing per universal link e scanner): percorsi
 * `/aula-live`, `/aula-live/CODICE`, `/en/aula-live/CODICE`, `/it/aula-live/CODICE`; il codice è l'ultimo segmento.
 * - `{ code }`: c'è un codice valido;
 * - `{ code: null }`: è un link dell'Aula senza codice (→ «Entra in aula»);
 * - `null`: non è un link dell'Aula (o è `cover-render`, solo sviluppo).
 */
export function aulaLinkCode(url: string): { code: string | null } | null {
  const path = url.trim().replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/i, '').split(/[?#]/)[0];
  const parts = path.split('/').filter(Boolean);
  const at = parts.findIndex((p) => p.toLowerCase() === 'aula-live');
  if (at < 0 || at > 1 || (at === 1 && !/^(en|it)$/i.test(parts[0]))) return null;
  const rest = parts.slice(at + 1);
  if (!rest.length) return { code: null };
  const last = decodeURIComponent(rest[rest.length - 1]);
  if (last.toLowerCase() === 'cover-render') return null;
  const code = cleanAulaCode(last);
  return code.length === AULA_CODE_LENGTH ? { code } : null;
}

/**
 * Il codice da ciò che il QR dell'aula contiene: il link pubblico `https://app.reglo.it/aula-live/CODICE` o, per
 * sicurezza, il codice nudo. `null` se il QR è un'altra cosa (es. la card dell'istruttore).
 */
export function aulaCodeFromScan(data: string): string | null {
  const text = data.trim();
  if (/^[A-Za-z0-9]{6}$/.test(text)) return text.toUpperCase();
  return aulaLinkCode(text)?.code ?? null;
}

/** Il `code` di un errore dell'API (`RegloApiError.payload.code`), o null. */
export function aulaErrorCode(err: unknown): string | null {
  const payload = (err as { payload?: unknown } | null)?.payload;
  const code = (payload as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : null;
}

/** Il codice non c'è, è scaduto o il quiz è finito: per la pagina dal vivo è «Questo quiz è chiuso». */
export function isAulaClosedError(err: unknown): boolean {
  const code = aulaErrorCode(err);
  return code === 'SESSION_NOT_FOUND' || code === 'SESSION_ENDED';
}

/**
 * La riga sotto il campo del foglio «Entra in aula», decisa SOLO dal `code` (mai dal testo del server, tranne
 * «Blocca app», il cui messaggio dice cosa fare).
 */
export function aulaJoinErrorLine(err: unknown): string {
  const code = aulaErrorCode(err);
  switch (code) {
    case 'SESSION_NOT_FOUND':
    case 'SESSION_ENDED':
    case 'BAD_REQUEST':
      return 'Questo codice non c\'è o il quiz è chiuso.';
    case 'OTHER_COMPANY':
      return 'Questo codice è di un\'altra autoscuola.';
    case 'APP_BLOCKED': {
      const message = (err as { message?: unknown } | null)?.message;
      return typeof message === 'string' && message ? message : 'L\'autoscuola ha bloccato l\'app: completa il fascicolo per rientrare.';
    }
    case 'NAME_TAKEN':
      return 'In questo quiz c\'è già qualcuno col tuo nome. Chiedi all\'istruttore.';
    case 'AULA_CLOSED':
    case 'COMPANY_MAINTENANCE':
      return 'Reglo Aula è in manutenzione. Riprova fra poco.';
    case 'SERVICE_NOT_ACTIVE':
      return 'Reglo Aula non è attiva per la tua autoscuola.';
    case 'NOT_A_STUDENT':
      return 'Nei quiz in aula entrano solo gli allievi.';
    default:
      return 'Non riesco a entrare. Controlla la connessione e riprova.';
  }
}
