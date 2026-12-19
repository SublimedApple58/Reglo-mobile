import React from 'react';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { aulaCodeFromScan } from '../../../src/aula/aulaCode';
import { hasCameraModule } from '../../../src/utils/hasCameraModule';
import * as Haptics from '../../../src/utils/haptics';
import { ab } from '../../../src/theme/v2';

const liveHref = (code: string): Href => ({ pathname: '/(tabs)/home/aula', params: { code } }) as Href;

/**
 * Il QR dello schermo dell'aula letto dall'app (Tiziano 19/12/2026): lo STESSO scanner del QR dell'istruttore
 * (`InstructorQrScanner`), a tutto schermo. Il QR porta `…/aula-live/CODICE`: preso il codice, la pagina dal vivo
 * entra e fa il join; un QR che non è dell'aula non chiude niente (si legge il prossimo). «Inserisci il codice a
 * mano» riapre il foglio «Entra in aula».
 */
export default function AulaQrScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  if (!hasCameraModule()) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { InstructorQrScanner } = require('../../../src/components/InstructorQrScanner') as typeof import('../../../src/components/InstructorQrScanner');
  return (
    <InstructorQrScanner
      paddingTop={insets.top + ab(4)}
      paddingBottom={Math.max(ab(24), insets.bottom + 8)}
      hint="Inquadra il QR sullo schermo dell'aula"
      onClose={() => router.back()}
      onManual={() => {
        router.back();
        router.push('/(tabs)/home/aula-entra' as Href);
      }}
      onScanned={(data) => {
        const code = aulaCodeFromScan(data);
        if (!code) return false;
        void Haptics.selectionAsync();
        router.back();
        router.push(liveHref(code));
        return true;
      }}
    />
  );
}
