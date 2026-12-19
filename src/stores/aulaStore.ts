import type { AulaJoinResult } from '../types/regloApi';

/**
 * Reglo Aula (piano 025 §3): il foglio «Entra in aula» entra davvero (join) e chiude solo sulla risposta del server;
 * la pagina dal vivo che si apre dopo parte da questo risultato, senza ossi né una seconda chiamata. Un ingresso
 * senza risultato pronto (QR, link) fa il join dalla pagina.
 */
let joined: (AulaJoinResult & { at: number }) | null = null;

export const aulaStore = {
  setJoined(result: AulaJoinResult) {
    joined = { ...result, at: Date.now() };
  },
  /** Il risultato per QUESTO codice, se è fresco (meno di 30 s): lo si prende una volta sola. */
  takeJoined(code: string): AulaJoinResult | null {
    const j = joined;
    joined = null;
    if (!j || j.snapshot.code.toUpperCase() !== code.toUpperCase() || Date.now() - j.at > 30_000) return null;
    return { name: j.name, snapshot: j.snapshot };
  },
};
