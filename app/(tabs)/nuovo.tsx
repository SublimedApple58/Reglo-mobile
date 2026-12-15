import { useEffect } from 'react';
import { View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useRouter } from 'expo-router';

/**
 * Tab «+» dell'istruttore su iOS (`role="search"`, staccata a destra). Il tocco
 * lo prende il menu nativo (`TabPlusMenu`) e questa schermata non si vede mai.
 * Rete di sicurezza (binario senza il modulo `tab-menu`): se la tab prende il
 * fuoco si torna all'Agenda e si apre il foglio «Nuovo» di sempre.
 */
export default function NuovoTab() {
  const focused = useIsFocused();
  const router = useRouter();
  useEffect(() => {
    if (!focused) return;
    router.navigate('/(tabs)/home');
    const t = setTimeout(() => router.push('/(tabs)/home/add-action'), 400);
    return () => clearTimeout(t);
  }, [focused, router]);
  return <View style={{ flex: 1, backgroundColor: '#FFFFFF' }} />;
}
