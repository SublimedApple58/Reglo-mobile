import type { AutoscuolaAppointmentWithRelations } from '../types/regloApi';
import { createSheetSeedStore } from './sheetSeedStore';

/**
 * Il foglio «Allievi» dell'esame (proposta A, 13/12/2026): la lista con gli
 * esiti. Il foglio dell'esame lo riaggiorna a ogni cambio (esito, aggiunta,
 * rimozione), così la lista aperta resta vera.
 */
export const examStudentsSheetStore = createSheetSeedStore<{
  appts: AutoscuolaAppointmentWithRelations[];
  started: boolean;
  readOnly: boolean;
  luck: string | null;
  onPick: (a: AutoscuolaAppointmentWithRelations) => void;
  onAdd: () => void;
}>();
