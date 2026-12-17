/**
 * REG-862 / piano 009 — «La tua foto» dal fascicolo («Foto e firma»): il passo
 * della foto a tutto schermo, lo stesso dell'iscrizione. Il foglio «Modifica
 * profilo» (foto, nome, cellulare, WhatsApp) che stava qui è tolto dal
 * fascicolo (Tiziano 15/12/2026): quei dati stanno nel Profilo.
 * REG-981: aperta da «Rifai la foto» in home porta il motivo della segreteria.
 */
import React from 'react';
import { StepRedoNotice } from '../../../src/fascicolo/redoNotice';
import { PhotoStep } from '../../../src/fascicolo/steps/PhotoStep';

export default function FascicoloFotoScreen() {
  return (
    <StepRedoNotice step="photo">
      <PhotoStep />
    </StepRedoNotice>
  );
}
