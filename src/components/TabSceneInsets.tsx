import React, { useContext, useMemo } from 'react';
import { initialWindowMetrics, SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { TabSceneContext } from './tabBarSpace';

/**
 * iOS, tab bar nativa (13/12/2026): dentro la scena di una tab la safe area in
 * basso comprende già la barra (83 su iPhone 16 Pro invece di 34). Tutto il
 * resto dell'app ragiona con la safe area della FINESTRA più l'altezza della
 * barra (`useTabBarOverlap`, lo spazio delle pagine negli stack, i piedi dei
 * fogli): con 83 la barra veniva contata due volte e in fondo restavano ~49 pt
 * vuoti (Agenda, Road, Disponibilità, Notifiche, fogli…). Qui la safe area in
 * basso torna quella della finestra per tutto ciò che sta dentro la tab.
 * Va attorno allo stack di ogni tab (e alle tab senza stack).
 */
export function TabSceneInsets({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { kind } = useContext(TabSceneContext);
  const windowBottom = initialWindowMetrics?.insets.bottom ?? insets.bottom;
  const value = useMemo(
    () => (kind === 'native' && insets.bottom !== windowBottom ? { ...insets, bottom: windowBottom } : insets),
    [kind, insets, windowBottom],
  );
  return <SafeAreaInsetsContext.Provider value={value}>{children}</SafeAreaInsetsContext.Provider>;
}
