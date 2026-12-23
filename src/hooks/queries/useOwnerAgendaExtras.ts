import { useMemo } from 'react';
import { useAgendaBootstrap } from './useAgendaBootstrap';
import { findCancelledBlocks, type CancelledBlock } from '../../owner/cancelledLessons';
import type { AgendaBootstrapParams } from '../../types/regloApi';

const EMPTY_BLOCKS: CancelledBlock[] = [];
const EMPTY_NOTES: Record<string, string> = {};

/**
 * Titolare (piano titolare/001 fase 7): ciò che l'agenda web mostra in più all'ufficio, per le prossime 4 settimane.
 * Una richiesta sola, lo stesso bootstrap dell'Agenda con `officeNotes=1` (la chiave resta sotto 'agenda-bootstrap',
 * così ogni invalidazione dell'Agenda la rilegge): guide annullate da sostituire e note del giorno per data.
 */
export function useOwnerAgendaExtras(enabled: boolean) {
  const params = useMemo<AgendaBootstrapParams | null>(() => {
    if (!enabled) return null;
    const from = new Date();
    from.setHours(0, 0, 0, 0);
    const to = new Date(from);
    to.setDate(to.getDate() + 28);
    return { from: from.toISOString(), to: to.toISOString(), limit: 400, officeNotes: '1' };
  }, [enabled]);
  const q = useAgendaBootstrap(params);
  const blocks = useMemo(() => (q.data ? findCancelledBlocks(q.data.appointments) : EMPTY_BLOCKS), [q.data]);
  const notes = useMemo(() => {
    if (!q.data?.dayNotes?.length) return EMPTY_NOTES;
    return Object.fromEntries(q.data.dayNotes.map((n) => [n.date, n.text]));
  }, [q.data]);
  return { blocks, notes, refetch: q.refetch, ready: !!q.data };
}
