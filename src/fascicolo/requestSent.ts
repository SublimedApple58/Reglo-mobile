/**
 * Piano 018 — «Inviato, la segreteria ricontrolla». Il passo di una richiesta segna qui che la sua richiesta si è
 * chiusa salvando (`StepRedoNotice`); la Home, al ritorno, se era l'ultima mostra per un attimo la card «Inviato»
 * al posto della richiesta e poi la lascia andare. Fuori dai componenti: il passo e la Home non sono parenti.
 * Una disattivazione del fascicolo (niente salvataggio) non passa di qui: la card se ne va e basta.
 */
type Sent = { step: string; left: number; at: number };
let last: Sent | null = null;

/** Quanto vale il segno: il passo chiude subito dopo aver riletto il fascicolo. */
const FRESH_MS = 15_000;

export function markRequestSent(step: string, left: number, now = Date.now()) {
  last = { step, left, at: now };
}

/** L'ultima richiesta appena inviata (una volta sola), se non ne restano altre aperte. */
export function takeLastRequestSent(now = Date.now()): string | null {
  const s = last;
  last = null;
  if (!s || s.left > 0 || now - s.at > FRESH_MS) return null;
  return s.step;
}
