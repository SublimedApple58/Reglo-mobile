import React from 'react';
import { StepRedoNotice } from '../../../src/fascicolo/redoNotice';
import { SignatureStep } from '../../../src/fascicolo/steps/SignatureStep';

/**
 * «Rifai la firma» aperta dalla home (26/12/2026): il passo della firma a tutto schermo, lo stesso del percorso,
 * col motivo della segreteria sotto il riquadro. `fascicolo-firma` resta il pad orizzontale di Profilo › Firma
 * (lo apre «Foto e firma»), che il motivo non lo mostra.
 */
export default function FascicoloFirmaPassoScreen() {
  return (
    <StepRedoNotice step="signature">
      <SignatureStep />
    </StepRedoNotice>
  );
}
