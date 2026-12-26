import React from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { StepRedoNotice } from '../../../src/fascicolo/redoNotice';
import { ExtraDocumentStep } from '../../../src/fascicolo/steps/ExtraDocumentStep';

const OTHER = /^other:[a-z0-9_]{2,40}$/;

/**
 * Un documento in più chiesto dall'autoscuola (`other:<chiave>`, REG-965) aperto dritto dalla home (26/12/2026):
 * lo stesso passo del percorso, col motivo della segreteria. Chiave non valida = l'elenco del fascicolo.
 */
export default function FascicoloAltroScreen() {
  const { requisito } = useLocalSearchParams<{ requisito?: string }>();
  const requirement = typeof requisito === 'string' ? requisito : '';
  if (!OTHER.test(requirement)) return <Redirect href="/(tabs)/home/fascicolo" />;
  return (
    <StepRedoNotice step={requirement}>
      <ExtraDocumentStep requirement={requirement} />
    </StepRedoNotice>
  );
}
