import React from 'react';
import { Stack } from 'expo-router';
import { sheetScreenListeners } from '../../src/utils/sheetHaptics';
import { FORM_SHEET, SCROLL_SHEET } from '../../src/utils/sheetPresentation';

/**
 * Flusso unico (10/12/2026) — il secondo tempo della registrazione, fuori
 * dalle tab come `app/onboarding`: una rotta sola (`index` = `EnrollmentFlow`),
 * i passi del fascicolo scorrono dentro. L'AuthGate porta qui finché c'è il
 * segno «iscrizione in corso» e riporta alla home quando si spegne. I fogli
 * dei passi vanno registrati in questo stack (stesse schermate della home).
 * Vedi docs/features/flusso-unico.md.
 */
export default function EnrollmentLayout() {
  return (
    <Stack
      screenListeners={sheetScreenListeners}
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' } }}
    >
      <Stack.Screen name="index" options={{ gestureEnabled: false }} />
      {/* «Luogo di nascita» del passo della tessera. */}
      <Stack.Screen name="luogo" options={SCROLL_SHEET} />
      {/* Il testo di contratto e informativa. */}
      <Stack.Screen name="contratto-testo" options={FORM_SHEET} />
      {/* «Vedi il fascicolo» dall'attesa (piano 008, tavola 9). */}
      <Stack.Screen name="fascicolo" options={FORM_SHEET} />
      {/* Il pad della firma, a tutto schermo. */}
      <Stack.Screen name="firma" options={{ presentation: 'fullScreenModal', headerShown: false }} />
    </Stack>
  );
}
