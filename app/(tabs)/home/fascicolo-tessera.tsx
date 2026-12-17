import React from 'react';
import { StepRedoNotice } from '../../../src/fascicolo/redoNotice';
import { TaxCardStep } from '../../../src/fascicolo/steps/TaxCardStep';

/** REG-853 — passo «tessera sanitaria e codice fiscale» del fascicolo (m04–m06). REG-981: col motivo se rimandata. */
export default function DossierTaxCardScreen() {
  return (
    <StepRedoNotice step="tax">
      <TaxCardStep />
    </StepRedoNotice>
  );
}
