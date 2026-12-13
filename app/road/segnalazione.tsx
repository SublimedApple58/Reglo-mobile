import React from 'react';
import { RoadMarkerSheetV2 } from '../../src/screens/RoadMarkerSheetV2';

/**
 * Foglio «Segnalazione» di Road. v2 (13/12/2026): lo stesso foglio sia durante
 * la guida (tocco sul pin) sia a guida finita (storico, scheda allievo, foglio
 * «Percorso»): titolo, icona 3D, «Com'è andata», Tipo, Nota, «Sposta sulla
 * mappa», «Dove», firma (REG-832) ed «Elimina segnalazione» nel piede. Sopra
 * Road di notte il foglio e le righe v2 si fanno scuri (`SheetNightContext`).
 * Prima, in guida, c'era una versione clay a sé.
 */
export default function SegnalazioneSheet() {
  return <RoadMarkerSheetV2 />;
}
