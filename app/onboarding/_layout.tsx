import React from 'react';
import { Stack } from 'expo-router';
import { sheetScreenListeners } from '../../src/utils/sheetHaptics';
import { FORM_SHEET } from '../../src/utils/sheetPresentation';

/**
 * REG-819 — onboarding dell'allievo a sessione aperta sul percorso unico: una
 * rotta sola (`index`), i passi scorrono dentro il guscio. L'AuthGate porta
 * qui finché `/me` ha degli step e riporta alla home quando non ce ne sono
 * più. Fondo bianco dichiarato: dietro non deve spuntare il grigio del tema.
 * Vedi docs/features/onboarding-allievo.md.
 */
export default function OnboardingLayout() {
  return (
    <Stack
      screenListeners={sheetScreenListeners}
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' } }}
    >
      <Stack.Screen name="index" options={{ gestureEnabled: false }} />
      {/* Foglio «Un orario preciso» delle disponibilità. */}
      <Stack.Screen name="student-day" options={FORM_SHEET} />
      {/* «Prefisso» del campo telefono: a sessione aperta deve stare in questo stack. */}
      <Stack.Screen name="country-picker" options={FORM_SHEET} />
    </Stack>
  );
}
