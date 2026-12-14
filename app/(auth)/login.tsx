import React from 'react';
import { AuthWelcomeScreen } from '../../src/screens/AuthWelcomeScreen';

// Benvenuto su iOS e Android (piano 004 fase 7): «Accedi» apre `login-sheet`
// (form sheet su iOS, pagina spinta su Android).
export default function LoginRoute() {
  return <AuthWelcomeScreen />;
}
