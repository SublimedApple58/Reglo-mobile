import React from 'react';
import { FormSheet } from '../../src/components/SheetScaffold';
import { useEnabledDossier } from '../../src/hooks/queries/useMyDossier';
import { WaitingDossierRows } from '../../src/screens/enrollment/WaitingRoom';

/**
 * Piano 008, tavola 9 — «Vedi il fascicolo» dall'attesa: le righe del
 * fascicolo (Da fare, Fatti), che non stanno più sulla pagina. Form sheet unico
 * (FORM_SHEET + FormSheet): scorre da sé; stessa query dell'attesa.
 */
export default function WaitingDossierSheet() {
  const { dossier } = useEnabledDossier();
  return (
    <FormSheet title="Il tuo fascicolo" testID="waiting-dossier-sheet">
      <WaitingDossierRows items={dossier?.items ?? []} extraDocuments={dossier?.extraDocuments ?? []} />
    </FormSheet>
  );
}
