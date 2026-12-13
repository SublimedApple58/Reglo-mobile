import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { V2, V2_GUTTER, V2_HEADER_INSET, V2_TYPE, ab } from '../../theme/v2';
import { useTabBarOverlap } from '../tabBarSpace';
import { HeaderFade } from './HeaderFade';

/**
 * Pagina di una tab come quelle di Airbnb (Profilo, Preferiti, Esplora; §V2.0):
 * fondo bianco, comandi tondi in alto a destra (`actions`, es. campanella),
 * titolo grande 32 bold a 66 pt sotto l'area sicura, riga grigia opzionale,
 * poi il contenuto. Il titolo scorre via col contenuto; sotto l'ora resta una
 * fascia bianca che sfuma (`HeaderFade`). Ritorno al tocco della tab e «tira per aggiornare» restano
 * quelli di sistema.
 */
export function TabPage({
  title,
  subtitle,
  actions,
  refreshing,
  onRefresh,
  children,
  testID,
}: {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  children: React.ReactNode;
  testID?: string;
}) {
  const insets = useSafeAreaInsets();
  // Fondo: la barra (la pagina ci scorre sotto) e 32 d'aria, come Airbnb.
  const barOverlap = useTabBarOverlap();
  return (
    <View style={s.root} testID={testID}>
      <ScrollView
        style={s.root}
        contentContainerStyle={{ paddingTop: insets.top + 66, paddingBottom: Math.max(insets.bottom, barOverlap) + ab(32) }}
        contentInsetAdjustmentBehavior="never"
        refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={V2.ink3} progressViewOffset={insets.top} /> : undefined}
      >
        {actions ? <View style={[s.actions, { top: insets.top + 6 }]}>{actions}</View> : null}
        <View style={s.head}>
          <Text style={s.title} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? typeof subtitle === 'string' ? <Text style={s.subtitle}>{subtitle}</Text> : subtitle : null}
        </View>
        {children}
      </ScrollView>
      <View pointerEvents="none" style={[s.band, { height: insets.top }]} />
      <HeaderFade top={insets.top} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  band: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: V2.bg },
  actions: { position: 'absolute', right: V2_HEADER_INSET, flexDirection: 'row', gap: 12, zIndex: 1 },
  head: { paddingHorizontal: V2_GUTTER, marginBottom: 28, gap: 4 },
  title: { ...V2_TYPE.largeTitle },
  subtitle: { ...V2_TYPE.callout },
});
