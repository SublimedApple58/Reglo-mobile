import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Confetti, DoneMoment } from '../../../src/components/fascicolo/Celebration';
import { CLAY } from '../../../src/theme/clay';
import * as Haptics from '../../../src/utils/haptics';

/** Quanto resta a schermo prima di tornare al fascicolo (un tocco chiude prima). */
const STAY_MS = 3800;

/**
 * m13 — il momento finale: la linea del fascicolo piena, il trofeo con i
 * coriandoli (10/12: Tiziano lo vuole vivo, non più l'auto da sola), «Fatto,
 * Sara» e cosa manca, senza bottoni. Si chiude da solo
 * dopo poco, o con un tocco, e torna al fascicolo. Lo apre `useDoneMoment`.
 */
export default function DossierDoneScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { nome, riga } = useLocalSearchParams<{ nome?: string; riga?: string }>();
  const closed = useRef(false);

  const close = () => {
    if (closed.current) return;
    closed.current = true;
    router.back();
  };

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    const t = setTimeout(close, STAY_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Pressable
      style={[s.root, { paddingTop: insets.top }]}
      onPress={close}
      accessibilityRole="button"
      accessibilityLabel={`${nome ? `Fatto, ${nome}` : 'Fatto'}. ${riga ?? ''} Tocca per tornare al fascicolo.`}
      testID="dossier-done-screen"
    >
      <StatusBar style="dark" />
      {/* Come i passi: barra alta 56 senza bottoni, poi la linea del fascicolo piena. */}
      <View style={s.bar} />
      <View style={s.track} />
      <DoneMoment title={nome ? `Fatto, ${nome}` : 'Fatto'} line={riga || "Il fascicolo è completo ed è arrivato all'autoscuola."} />
      <Confetti />
    </Pressable>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  bar: { height: 56 },
  track: { height: 2, marginHorizontal: 20, borderRadius: 1, backgroundColor: CLAY.ink },
});
