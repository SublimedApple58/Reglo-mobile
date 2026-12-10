import React from 'react';
import { PERMIT_KEY } from '../../../src/fascicolo/extraDocument';
import { ExtraDocumentStep } from '../../../src/fascicolo/steps/ExtraDocumentStep';

/** Flusso unico (10/12/2026) — il permesso di soggiorno aperto da solo da «Il tuo fascicolo». */
export default function DossierPermitScreen() {
  return <ExtraDocumentStep requirement={PERMIT_KEY} />;
}
