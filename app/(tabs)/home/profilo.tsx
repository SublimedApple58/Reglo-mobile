import React from 'react';
import { SettingsScreen } from '../../../src/screens/SettingsScreen';

/**
 * REG-966 fase 3 — il profilo dell'allievo in attesa, aperto dal volto in alto
 * a destra della home. In attesa la tab Profilo non c'è: è la stessa pagina,
 * spinta nello stack della Home, senza guide, disponibilità e QR.
 */
export default function ProfiloAttesaRoute() {
  return <SettingsScreen awaiting />;
}
