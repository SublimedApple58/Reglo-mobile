import { useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFlow } from './FlowContext';
import type { FlowStepKey } from './steps';

/**
 * REG-819 — bozza locale del percorso: se l'allievo chiude l'app a metà, alla
 * riapertura ritrova i dati già scritti e riparte dal passo dov'era.
 *
 * Resta SOLO sul telefono, per 30 giorni, e non contiene mai la password: ogni
 * ingresso decide cosa salvare (`pick`). Si cancella a percorso finito.
 */
const PREFIX = 'reglo.flow.draft.';
const VERSION = 1;
// 30 giorni (erano 7): col flusso unico si può fare una parte oggi e il resto più avanti.
const TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SAVE_DELAY_MS = 250;

export type StoredFlow<T> = {
  /** Il passo a cui l'allievo era arrivato. */
  at: FlowStepKey;
  data: T;
};

type Envelope<T> = StoredFlow<T> & { v: number; savedAt: number };

export async function loadFlowDraft<T>(key: string): Promise<StoredFlow<T> | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Envelope<T>;
    if (parsed.v !== VERSION || !parsed.at || Date.now() - parsed.savedAt > TTL_MS) {
      await AsyncStorage.removeItem(PREFIX + key);
      return null;
    }
    return { at: parsed.at, data: parsed.data };
  } catch {
    return null;
  }
}

export const clearFlowDraft = (key: string) => AsyncStorage.removeItem(PREFIX + key).catch(() => undefined);

const saveFlowDraft = <T,>(key: string, stored: StoredFlow<T>) =>
  AsyncStorage.setItem(PREFIX + key, JSON.stringify({ ...stored, v: VERSION, savedAt: Date.now() } satisfies Envelope<T>)).catch(
    () => undefined,
  );

/**
 * Dentro un `FlowProvider`: salva la bozza a ogni passo e a ogni modifica
 * (con un filo di ritardo). `pick` toglie quello che non va salvato; `extra`
 * cambia quando cambia qualcosa fuori dalla bozza che `pick` legge (es.
 * l'autoscuola del codice). `enabled: false` sospende (percorso finito).
 */
export function FlowPersist<D, T>({
  storageKey,
  pick,
  extra,
  enabled = true,
}: {
  storageKey: string;
  pick: (draft: D) => T;
  extra?: unknown;
  enabled?: boolean;
}) {
  const { draft, step } = useFlow<D>();
  const pickRef = useRef(pick);
  pickRef.current = pick;
  const first = useRef(true);
  useEffect(() => {
    // All'apertura non c'è niente di nuovo da salvare (e la bozza ritrovata non va toccata).
    if (first.current) {
      first.current = false;
      return;
    }
    if (!enabled || !step) return;
    const t = setTimeout(() => saveFlowDraft(storageKey, { at: step.key, data: pickRef.current(draft) }), SAVE_DELAY_MS);
    return () => clearTimeout(t);
  }, [draft, step, extra, enabled, storageKey]);
  return null;
}
