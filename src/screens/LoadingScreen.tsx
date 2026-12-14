import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { hideSplash } from '../utils/splash';

/**
 * Caricamento iniziale come Airbnb (piano 007, approvato da Tiziano il 14/12/2026).
 *
 * Copia 1:1 dell'avvio di Airbnb misurato sull'iPhone di Tiziano (logo 69 × 74 pt su 390, grigio #DDDDDD, centrato,
 * fermo, bianco puro): qui il logo Reglo 2D piatto, stessa forma, in grigio `#DDDDDD`, largo `LOGO_SIZE` = 70 pt.
 * È lo STESSO file e la STESSA misura della splash nativa (`app.json`: `image` `assets/splash/reglo-splash-airbnb.png`,
 * `imageWidth` 70): la splash si toglie quando questa immagine è disegnata (`hideSplash` sull'`onLoad`), quindi il
 * passaggio non si vede. Quando l'app è pronta `AuthGate` (`app/_layout.tsx`) fa uscire questa schermata con una
 * dissolvenza veloce (200 ms) e sotto c'è già l'app. Niente animazioni, niente colore.
 */
export const LOGO_SIZE = 70;
const LOGO = require('../../assets/splash/reglo-splash-airbnb.png');

export const LoadingScreen = () => (
  <View style={s.root} accessibilityLabel="Caricamento" accessible>
    <StatusBar style="dark" />
    <Image source={LOGO} style={s.logo} resizeMode="contain" onLoad={hideSplash} onError={hideSplash} />
  </View>
);

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE },
});
