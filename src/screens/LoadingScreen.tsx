import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { StatusBar } from 'expo-status-bar';
import { onSplashHidden } from '../utils/splash';

/**
 * Velo d'avvio sotto la splash nativa (16/12/2026).
 *
 * Di norma non si vede mai: la splash nativa resta sopra finché l'app è pronta e disegnata, poi sfuma direttamente
 * sull'app (`AuthGate` in `app/_layout.tsx` chiama `hideSplash`). Il velo serve solo a coprire l'app mentre si
 * prepara. Se l'avvio va per le lunghe e la splash se ne va per la rete di sicurezza (3 s, `src/utils/splash.ts`),
 * qui compare il logo Reglo grigio, la stessa immagine e misura della splash (70 pt), in dissolvenza. Niente
 * rotelle, niente animazioni in loop.
 */
export const LOGO_SIZE = 70;
const LOGO = require('../../assets/splash/reglo-splash-airbnb.png');

export const LoadingScreen = () => {
  const [late, setLate] = useState(false);
  useEffect(() => onSplashHidden(() => setLate(true)), []);
  return (
    <View style={s.root} accessibilityLabel="Caricamento" accessible>
      <StatusBar style="dark" />
      {late ? (
        <Animated.Image
          source={LOGO}
          style={s.logo}
          resizeMode="contain"
          entering={FadeIn.duration(250).reduceMotion(ReduceMotion.Never)}
        />
      ) : null}
    </View>
  );
};

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE },
});
