import React from 'react';
import { StepRedoNotice } from '../../../src/fascicolo/redoNotice';
import { MedicalCertificateStep } from '../../../src/fascicolo/steps/MedicalCertificateStep';

/** REG-857 — passo «certificato medico» del fascicolo (m10). REG-981: col motivo se la segreteria l'ha rimandato. */
export default function DossierMedicalScreen() {
  return (
    <StepRedoNotice step="medical">
      <MedicalCertificateStep />
    </StepRedoNotice>
  );
}
