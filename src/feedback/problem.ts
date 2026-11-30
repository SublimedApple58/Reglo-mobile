import { RegloApiError } from '../services/apiClient';

/**
 * IL punto che decide come si dà una brutta notizia (design-system §5.7).
 * Le schermate non scelgono più da sole fra testo rosso, Alert e toast:
 * passano l'errore qui e mostrano quello che esce.
 *
 * - `blocking`: non si può andare avanti in questo flusso → si chiudono i fogli
 *   e si apre il Foglio di notizia (`openNews`).
 * - `refused`: il server ha detto di no ma si può riprovare o cambiare una
 *   scelta → Avviso (`showNotice`), il foglio resta aperto.
 * - `network`: niente rete o tempo scaduto → Avviso, sempre con lo stesso testo.
 *
 * Gli errori di un campo restano sotto il campo (`ClayField error`) e le
 * domande sì/no restano un `Alert` nativo: non passano da qui.
 */
export type ProblemKind = 'blocking' | 'refused' | 'network';

export type Problem = {
  kind: ProblemKind;
  /** `code` del server, se c'è (es. `WEEKLY_LIMIT_REACHED`). */
  code: string | null;
  /** Frase pronta da mostrare. */
  message: string;
};

export const NETWORK_MESSAGE = 'Sei senza connessione. Riprova tra poco.';
export const TIMEOUT_MESSAGE = 'Ci sta mettendo troppo. Riprova tra poco.';

/** Rifiuti del server che chiudono il flusso: riprovare non serve. */
const BLOCKING_CODES = new Set(['WEEKLY_LIMIT_REACHED', 'LESSON_CREDITS_REQUIRED']);

export function problemCode(err: unknown): string | null {
  const code = (err as { payload?: { code?: unknown } } | null)?.payload?.code;
  return typeof code === 'string' && code ? code : null;
}

/**
 * @param fallback frase per un rifiuto senza messaggio utile del server
 *   (es. «Prenotazione non riuscita. Riprova.»).
 */
export function describeProblem(err: unknown, fallback = 'Non è andata. Riprova tra poco.'): Problem {
  const code = problemCode(err);
  const status = err instanceof RegloApiError ? err.status : undefined;
  const raw = err instanceof Error ? err.message : '';

  // Nessuna risposta dal server: `fetch` fallito (TypeError) o tempo scaduto.
  if (status === undefined) {
    return { kind: 'network', code, message: /tempo massimo/i.test(raw) ? TIMEOUT_MESSAGE : NETWORK_MESSAGE };
  }
  const message = raw && raw !== 'Request failed' && status < 500 ? raw : fallback;
  return { kind: code && BLOCKING_CODES.has(code) ? 'blocking' : 'refused', code, message };
}
