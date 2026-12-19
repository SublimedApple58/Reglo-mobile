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

/** Il codice non c'è, è scaduto o il quiz è finito: la pagina dal vivo smette di chiedere lo stato. */
export function isAulaClosedError(err: unknown): boolean {
  const code = aulaErrorCode(err);
  return code === 'SESSION_NOT_FOUND' || code === 'SESSION_ENDED';
}

/**
 * Cosa fare dopo un errore: un altro codice (foglio «Entra in aula»), riprovare, aprire il fascicolo (app bloccata)
 * o uscire.
 */
export type AulaErrorAction = 'code' | 'retry' | 'dossier' | 'done';

export type AulaErrorCopy = {
  /** Il titolo della pagina dal vivo. */
  title: string;
  /** La riga: sotto il titolo nella pagina, sotto il campo nel foglio. */
  line: string;
  action: AulaErrorAction;
  /**
   * L'icona del momento a tutta pagina, riusata dall'app (un concetto = una sola icona): clessidra quando il tempo
   * è passato (come «Tempo scaduto» dell'offerta di posto), barriera quando l'ingresso è chiuso (come manutenzione e
   * «Posto già preso»). Mai il telefono dell'Aula con la spunta verde: è l'icona del quiz che va.
   */
  art: AulaErrorArt;
};

export type AulaErrorArt = 'time' | 'stop';

const BLOCKED_LINE = 'L\'autoscuola ha bloccato l\'app: completa il fascicolo per rientrare.';

/**
 * Le parole di un errore dell'Aula, decise SOLO dal `code` (contratto 010 §B1), mai dal testo del server: unica
 * eccezione «Blocca app», il cui messaggio è scritto per l'allievo. Stesse parole nel foglio e nella pagina.
 */
export function aulaErrorCopy(err: unknown): AulaErrorCopy {
  switch (aulaErrorCode(err)) {
    case 'SESSION_NOT_FOUND':
    case 'BAD_REQUEST':
      // 404 = codice inesistente o scaduto (i codici durano 6 ore).
      return {
        title: 'Codice scaduto',
        line: 'Questo codice non c\'è più o è sbagliato. Controlla quello sullo schermo dell\'aula.',
        action: 'code',
        art: 'time',
      };
    case 'SESSION_ENDED':
      return {
        title: 'Questo quiz è finito',
        line: 'Il quiz è già chiuso. Per il prossimo, scrivi il codice nuovo che vedi in aula.',
        action: 'code',
        art: 'time',
      };
    case 'OTHER_COMPANY':
      return {
        title: 'È di un\'altra autoscuola',
        line: 'Questo quiz è di un\'altra autoscuola. Controlla il codice sullo schermo della tua aula.',
        action: 'code',
        art: 'stop',
      };
    case 'APP_BLOCKED': {
      const message = (err as { message?: unknown } | null)?.message;
      return {
        title: 'L\'app è bloccata',
        line: typeof message === 'string' && message ? message : BLOCKED_LINE,
        action: 'dossier',
        art: 'stop',
      };
    }
    case 'NAME_TAKEN':
      return {
        title: 'Il tuo nome è già in aula',
        line: 'In questo quiz c\'è già qualcuno col tuo nome. Chiedi all\'istruttore.',
        action: 'done',
        art: 'stop',
      };
    case 'AULA_CLOSED':
    case 'COMPANY_MAINTENANCE':
      return { title: 'Reglo Aula è in manutenzione', line: 'Riprova fra qualche minuto.', action: 'retry', art: 'stop' };
    case 'SERVICE_NOT_ACTIVE':
      return { title: 'Reglo Aula non è attiva', line: 'La tua autoscuola non usa i quiz in aula.', action: 'done', art: 'stop' };
    case 'NOT_A_STUDENT':
      return { title: 'Solo per gli allievi', line: 'Nei quiz in aula entrano solo gli allievi.', action: 'done', art: 'stop' };
    default:
      return { title: 'Non riesci a entrare', line: 'Controlla la connessione e riprova.', action: 'retry', art: 'stop' };
  }
}

/** La riga sotto il campo del foglio «Entra in aula». */
export function aulaJoinErrorLine(err: unknown): string {
  return aulaErrorCopy(err).line;
}
