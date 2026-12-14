import React from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { sheetScreenListeners } from '../../src/utils/sheetHaptics';
import { FORM_SHEET } from '../../src/utils/sheetPresentation';

export default function AuthLayout() {
  return (
    <Stack screenListeners={sheetScreenListeners} screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" />
      {/* «Accedi»: form sheet v2 su iOS; su Android pagina spinta (i form sheet di Android tagliano il fondo). */}
      <Stack.Screen name="login-sheet" options={Platform.OS === 'ios' ? FORM_SHEET : { contentStyle: { backgroundColor: '#FFFFFF' } }} />
      {/* «Password dimenticata» sopra «Accedi» (iOS). */}
      <Stack.Screen name="password-reset-sheet" options={FORM_SHEET} />
      {/* REG-819 — «Primo accesso» sul percorso unico: una rotta sola, come la registrazione. */}
      <Stack.Screen name="first-access" options={{ contentStyle: { backgroundColor: '#FFFFFF' } }} />
      {/* «Prefisso» del campo telefono (`PhoneField`): form sheet con ricerca. */}
      <Stack.Screen name="country-picker" options={FORM_SHEET} />
      {/* «Password dimenticata» su Android: pagina spinta. */}
      <Stack.Screen name="password-reset" options={{ contentStyle: { backgroundColor: '#FFFFFF' } }} />
      {/* REG-819 — registrazione sul percorso unico: una rotta sola, i passi scorrono dentro il guscio. */}
      <Stack.Screen name="signup" options={{ contentStyle: { backgroundColor: '#FFFFFF' } }} />
      {/* Foglio di un giorno delle disponibilità (passo «Quando puoi fare guida?» di registrazione e Primo accesso). */}
      <Stack.Screen name="student-day" options={FORM_SHEET} />
    </Stack>
  );
}
