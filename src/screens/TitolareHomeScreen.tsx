import React from 'react';

import { IstruttoreHomeScreen } from './IstruttoreHomeScreen';

/**
 * Home del titolare/owner (ruolo OWNER, senza profilo istruttore).
 *
 * È la STESSA Agenda dell'istruttore in modalità `ownerMode`: scope fisso
 * «tutti gli istruttori» (il giorno della scuola). Dal 26/11 (REG-794
 * rilascio 2) agisce sulle guide come sul web. Dal piano 018 (17/12/2026) è
 * la sua prima tab (via «Oggi»), con campanella, riga di stato della scuola e
 * il «+» che chiede per quale istruttore.
 *
 * Stesso pattern del `VehiclesScreen` unificato Owner+Instructor.
 */
export const TitolareHomeScreen = () => {
  return <IstruttoreHomeScreen ownerMode />;
};
