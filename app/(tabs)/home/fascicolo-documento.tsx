import React from 'react';
import { StepRedoNotice } from '../../../src/fascicolo/redoNotice';
import { IdentityDocumentStep } from '../../../src/fascicolo/steps/IdentityDocumentStep';

/** REG-854 — passo «documento d'identità» del fascicolo (m07). REG-981: col motivo se la segreteria l'ha rimandato. */
export default function DossierDocumentScreen() {
  return (
    <StepRedoNotice step="document">
      <IdentityDocumentStep />
    </StepRedoNotice>
  );
}
