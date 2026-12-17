import React from 'react';
import { PERMIT_KEY } from '../../../src/fascicolo/extraDocument';
import { StepRedoNotice } from '../../../src/fascicolo/redoNotice';
import { ExtraDocumentStep } from '../../../src/fascicolo/steps/ExtraDocumentStep';

/** Flusso unico (10/12/2026) — il permesso di soggiorno aperto da solo da «Il tuo fascicolo». REG-981: col motivo. */
export default function DossierPermitScreen() {
  return (
    <StepRedoNotice step="permit">
      <ExtraDocumentStep requirement={PERMIT_KEY} />
    </StepRedoNotice>
  );
}
