import React from 'react';
import { Alert } from 'react-native';
import { TextLink } from '../../components/v2';
import { useSession } from '../../context/SessionContext';

/**
 * «Esci» sotto la CTA di un onboarding bloccante: l'unica altra uscita oltre a
 * completare (come il vecchio PhoneGate). Chiede conferma. Link sottolineato v2.
 */
export function OnboardingExit() {
  const { signOut } = useSession();
  const confirm = () =>
    Alert.alert("Esci dall'account", 'Vuoi davvero uscire?', [
      { text: 'Annulla', style: 'cancel' },
      { text: 'Esci', style: 'destructive', onPress: () => signOut().catch(() => undefined) },
    ]);
  return <TextLink action="Esci" onPress={confirm} testID="onboarding-exit" />;
}
