import React from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/v2';
import { OnboardingExit } from './onboarding/OnboardingExit';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../theme/v2';

/**
 * Ruolo autoscuola non configurato: momento a pagina intera v2 (piano 004
 * fase 7), titolo 25/600, una frase, la CTA nera e «Esci» sottolineato.
 */
export const RoleBlockedScreen = () => {
  const insets = useSafeAreaInsets();
  const handleContact = () => {
    Alert.alert('Contatta admin', 'Funzione non ancora attiva.');
  };

  return (
    <View style={[s.root, { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 16) }]}>
      <StatusBar style="dark" />
      <View style={s.body}>
        <Text style={s.title}>Accesso non abilitato</Text>
        <Text style={s.message}>
          Il tuo ruolo nell&apos;autoscuola non è configurato. Chiedi all&apos;amministratore di sbloccare l&apos;accesso.
        </Text>
      </View>
      <View style={s.foot}>
        <Button label="Contatta admin" onPress={handleContact} />
        <OnboardingExit />
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg, paddingHorizontal: V2_GUTTER },
  body: { flex: 1, justifyContent: 'center' },
  title: { ...V2_TYPE.title, textAlign: 'center' },
  message: { ...V2_TYPE.callout, textAlign: 'center', marginTop: ab(8) },
  foot: { gap: ab(4) },
});
