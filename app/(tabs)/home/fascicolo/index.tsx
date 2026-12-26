import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { FascicoloScreen } from '../../../../src/screens/FascicoloScreen';
import { useMyDossier } from '../../../../src/hooks/queries/useMyDossier';
import { isRequestsScope } from '../../../../src/fascicolo/requests';
import { V2 } from '../../../../src/theme/v2';

/**
 * REG-862 — «Il tuo fascicolo» (dalla card della home).
 * Piano 018: con le sole richieste della segreteria (già iscritto «da non disturbare») l'elenco non esiste: un
 * link vecchio porta alla Home, dove ci sono le richieste.
 */
export default function FascicoloRoute() {
  const router = useRouter();
  const { data } = useMyDossier();
  const requests = isRequestsScope(data);
  useEffect(() => {
    if (!requests) return;
    if (router.canGoBack()) router.back();
    else router.navigate('/(tabs)/home');
  }, [requests, router]);
  if (requests) return <View style={{ flex: 1, backgroundColor: V2.bg }} />;
  return <FascicoloScreen />;
}
