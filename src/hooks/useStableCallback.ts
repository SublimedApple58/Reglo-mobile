import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * Un gestore con identità FISSA che chiama sempre l'ultima versione di `fn` (piano 021 fase 2, 19/12/2026).
 *
 * Le viste pesanti dell'Agenda (`SchoolDayColumns`, `WeeklyAgendaView`) ricevono gestori che la schermata ricrea a
 * ogni disegno (es. `openLessonDrawer`): passati così rompevano il memo di colonne, settimane e blocchi, e ogni
 * ridisegno della schermata (un caricamento, «La mia / Tutti») ridisegnava tutta la griglia. Con questo le viste
 * passano ai figli sempre lo stesso gestore. Da chiamare solo in risposta a un evento, mai durante il render.
 */
export function useStableCallback<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R;
export function useStableCallback<A extends unknown[], R>(
  fn: ((...args: A) => R) | undefined,
): ((...args: A) => R) | undefined;
export function useStableCallback<A extends unknown[], R>(fn: ((...args: A) => R) | undefined) {
  const ref = useRef(fn);
  useLayoutEffect(() => {
    ref.current = fn;
  });
  const stable = useCallback((...args: A) => ref.current!(...args), []);
  return fn ? stable : undefined;
}
