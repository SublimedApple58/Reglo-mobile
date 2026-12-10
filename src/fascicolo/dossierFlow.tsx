import React, { createContext, useContext, useMemo } from 'react';
import { useRouter, type Href } from 'expo-router';
import type { SharedValue } from 'react-native-reanimated';

/**
 * Flusso unico (10/12/2026) — i passi del fascicolo vivono in due posti:
 * aperti da soli da «Il tuo fascicolo» (una voce, poi si torna indietro) e in
 * fila nel secondo tempo della registrazione (`EnrollmentFlow`). Il passo non
 * sa dove si trova: chiede a `useDossierExit` cosa fare quando ha finito.
 */
export type DossierSheet = 'luogo' | 'contratto-testo' | 'firma';

export type DossierFlowValue = {
  /** La linea comune: sostituisce il valore fisso del passo. */
  progress: number;
  /** Da dove parte la linea quando il passo entra (il valore del passo prima). */
  fromProgress: number;
  /** +1 si arriva andando avanti, −1 tornando indietro. */
  enterDirection: 1 | -1;
  /** 0 → 1 mentre il passo esce verso il prossimo: il guscio resta, il contenuto va via. */
  leaving: SharedValue<number>;
  /** Verso dell'uscita: +1 verso il passo dopo, −1 verso quello prima. */
  leaveDirection: SharedValue<number>;
  /** Passo salvato: avanti. */
  done: () => void;
  /** Passo rimandato («Più tardi»): avanti lo stesso. */
  later: () => void;
  /** Al passo prima. Assente sul primo. */
  back?: () => void;
  /** La X: «Continua dopo». */
  close: () => void;
  /**
   * «Da sistemare» (REG-865): il motivo per cui la segreteria ha rimandato
   * questo passo. Il guscio lo mostra in cima alla prima schermata del passo.
   */
  notice?: { title: string; text: string | null } | null;
  /** I fogli del passo, registrati nello stack del percorso. */
  sheet: (name: DossierSheet) => Href;
};

const Ctx = createContext<DossierFlowValue | null>(null);
export const DossierFlowProvider = Ctx.Provider;
export const useDossierFlow = () => useContext(Ctx);

const HOME_SHEETS: Record<DossierSheet, string> = {
  luogo: '/(tabs)/home/fascicolo-luogo',
  'contratto-testo': '/(tabs)/home/fascicolo-contratto-testo',
  firma: '/(tabs)/home/fascicolo-firma',
};

/**
 * Le uscite di un passo. Da solo: tutto torna indietro (com'era). Nel
 * percorso: `done` va al passo dopo, `leave` a quello prima, `close` chiede
 * «Continua dopo».
 */
export function useDossierExit() {
  const router = useRouter();
  const flow = useDossierFlow();
  return useMemo(() => {
    const goBack = () => router.back();
    return {
      inFlow: flow !== null,
      done: flow ? flow.done : goBack,
      later: flow ? flow.later : goBack,
      /** «Indietro» dalla prima schermata del passo (assente = niente freccia). */
      leave: flow ? flow.back : goBack,
      close: flow ? flow.close : goBack,
      sheet: (name: DossierSheet): Href => (flow ? flow.sheet(name) : (HOME_SHEETS[name] as Href)),
    };
  }, [flow, router]);
}
