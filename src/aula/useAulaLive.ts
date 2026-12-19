import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, InteractionManager } from 'react-native';
import { regloApi } from '../services/regloApi';
import { aulaStore } from '../stores/aulaStore';
import { aulaErrorCode, isAulaClosedError } from './aulaCode';
import type { AulaJoinResult, AulaLiveSnapshot } from '../types/regloApi';

/**
 * Reglo Aula dal vivo (piano 025 §2.9; contratto 010 §C): entra (o riparte dal join del foglio), chiede lo stato ogni
 * 1,5 s SOLO con l'app in primo piano mandando il `rev` (204 = niente di nuovo: nessun disegno), segnala la presenza
 * (`AppState`) e manda le risposte. A quiz finito smette di chiedere.
 *
 * Niente lavoro React quando non cambia niente: un 204 non tocca lo stato.
 */
export type AulaLivePhase = 'joining' | 'ready' | 'closed' | 'error';

export type AulaLive = {
  phase: AulaLivePhase;
  name: string | null;
  snapshot: AulaLiveSnapshot | null;
  error: unknown;
  /** LIVE: risponde alla domanda aperta. EXAM: `questionId` obbligatorio. Lancia se il server rifiuta. */
  answer: (value: boolean, questionId?: string) => Promise<void>;
  retry: () => void;
};

const POLL_MS = 1_500;

export function useAulaLive(code: string): AulaLive {
  const [initial] = useState<AulaJoinResult | null>(() => aulaStore.takeJoined(code));
  const [phase, setPhase] = useState<AulaLivePhase>(initial ? 'ready' : 'joining');
  const [name, setName] = useState<string | null>(initial?.name ?? null);
  const [snapshot, setSnapshot] = useState<AulaLiveSnapshot | null>(initial?.snapshot ?? null);
  const [error, setError] = useState<unknown>(null);
  const [round, setRound] = useState(0);
  const rev = useRef<string | null>(initial?.snapshot.rev ?? null);
  const ended = useRef(initial?.snapshot.status === 'ENDED');
  const joined = useRef(!!initial);

  const apply = useCallback((s: AulaLiveSnapshot) => {
    rev.current = s.rev;
    ended.current = s.status === 'ENDED';
    setSnapshot(s);
  }, []);

  const fail = useCallback((err: unknown) => {
    // Le parole le decide `aulaErrorCopy` dal `code`; «closed» = il codice non vale più (nessun «Riprova»).
    setError(err);
    setPhase(isAulaClosedError(err) ? 'closed' : 'error');
  }, []);

  // Join (dietro la transizione: la pagina entra subito con gli ossi).
  useEffect(() => {
    if (joined.current) return;
    let alive = true;
    const task = InteractionManager.runAfterInteractions(() => {
      regloApi
        .aulaJoin(code)
        .then((r) => {
          if (!alive) return;
          joined.current = true;
          setName(r.name);
          apply(r.snapshot);
          setPhase('ready');
        })
        .catch((err) => alive && fail(err));
    });
    return () => {
      alive = false;
      task.cancel();
    };
  }, [code, round, apply, fail]);

  // Stato ogni 1,5 s in primo piano; presenza a ogni cambio di AppState.
  useEffect(() => {
    if (phase !== 'ready') return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let active = AppState.currentState === 'active';
    let inFlight = false;

    const tick = async () => {
      timer = null;
      if (!alive || !active || ended.current || inFlight) return;
      inFlight = true;
      try {
        const s = await regloApi.aulaState(code, rev.current);
        if (alive && s) apply(s);
      } catch (err) {
        if (!alive) return;
        const c = aulaErrorCode(err);
        if (c === 'NOT_JOINED') {
          // Il posto si è perso (es. chiavi rifatte): si rientra con lo stesso account.
          regloApi.aulaJoin(code).then((r) => alive && apply(r.snapshot)).catch(() => {});
        } else if (isAulaClosedError(err) || c === 'APP_BLOCKED' || c === 'OTHER_COMPANY' || c === 'USER_NOT_AUTHENTICATED') {
          if (!ended.current) fail(err);
          return;
        }
        // Rete o server: si riprova al prossimo giro.
      } finally {
        inFlight = false;
      }
      if (alive && active && !ended.current) timer = setTimeout(tick, POLL_MS);
    };

    timer = setTimeout(tick, POLL_MS);
    const sub = AppState.addEventListener('change', (next) => {
      const now = next === 'active';
      if (now === active) return;
      active = now;
      if (ended.current) return;
      regloApi.aulaPresence(code, !now).catch(() => {});
      if (now && !timer) void tick();
      if (!now && timer) {
        clearTimeout(timer);
        timer = null;
      }
    });
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      sub.remove();
    };
  }, [phase, code, apply, fail]);

  const answer = useCallback(
    async (value: boolean, questionId?: string) => {
      await regloApi.aulaAnswer(code, questionId ? { answer: value, questionId } : { answer: value });
    },
    [code],
  );

  const retry = useCallback(() => {
    joined.current = false;
    setError(null);
    setPhase('joining');
    setRound((r) => r + 1);
  }, []);

  return { phase, name, snapshot, error, answer, retry };
}
