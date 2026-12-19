import { requireOptionalNativeModule } from 'expo-modules-core';

/**
 * true se il binario contiene expo-camera. `InstructorQrScanner` lo importa: senza il modulo nativo l'app cade,
 * quindi lo si carica (con `require`) solo dopo questo controllo. Lo usano il QR dell'istruttore (REG-451) e il QR
 * di Reglo Aula (piano 025).
 */
export function hasCameraModule(): boolean {
  try {
    return !!requireOptionalNativeModule('ExpoCamera');
  } catch {
    return false;
  }
}
