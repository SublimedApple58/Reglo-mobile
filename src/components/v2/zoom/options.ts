import { Platform } from 'react-native';

/**
 * Opzioni della rotta del dettaglio (`<Stack.Screen options={ZOOM_DETAIL_OPTIONS} />`).
 * iOS: push normale, la transizione la sostituisce lo zoom nativo e i gesti di
 * ritorno sono quelli di sistema. Android: rotta trasparente senza animazione
 * di sistema, lo zoom lo disegna `ZoomDetail`.
 */
export const ZOOM_DETAIL_OPTIONS =
  Platform.OS === 'ios'
    ? ({ presentation: 'card', headerShown: false } as const)
    : ({
        presentation: 'transparentModal',
        animation: 'none',
        gestureEnabled: false,
        contentStyle: { backgroundColor: 'transparent' },
      } as const);
