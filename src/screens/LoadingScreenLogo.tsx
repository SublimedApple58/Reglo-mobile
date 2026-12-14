import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { hideSplash } from '../utils/splash';

/**
 * Caricamento come Airbnb (proposta del 14/12/2026 notte, piano 007 fase 8 giro 3), NON ancora montato.
 *
 * Copia 1:1 dell'avvio di Airbnb misurato sull'iPhone di Tiziano: bianco puro, il logo (lì 69 × 74 pt su 390, grigio
 * #DDDDDD) piccolo, centrato e FERMO. Qui il logo Reglo 2D piatto, stessa forma, in grigio `#DDDDDD`, largo
 * `LOGO_SIZE` = 70 pt. È lo STESSO file e la STESSA misura della splash nativa (`app.json`: `image`
 * `assets/splash/reglo-splash-airbnb.png`, `imageWidth` 70): la splash si toglie quando questa immagine è disegnata,
 * quindi il passaggio non si vede. Quando l'app è pronta `AuthGate` fa uscire questa schermata con una dissolvenza
 * veloce (200 ms) e sotto c'è già l'app.
 */
export const LOGO_SIZE = 70;
export const LOGO_GREY = '#DDDDDD';
const LOGO = require('../../assets/splash/reglo-splash-airbnb.png');

export const LoadingScreenLogo = () => (
  <View style={s.root} accessibilityLabel="Caricamento" accessible>
    <StatusBar style="dark" />
    <Image source={LOGO} style={s.logo} resizeMode="contain" onLoad={hideSplash} onError={hideSplash} />
  </View>
);

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE },
});
