import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { hideSplash } from '../utils/splash';
import { LOOP_R, LOOP_X, LOOP_Y, ZEBRA } from './loaderPath';

/**
 * Caricamento iniziale (piano 007 fase 5, rifatta il 14/12/2026 su indicazione di Tiziano).
 *
 * La splash nativa (app.json) è il logo Reglo in 3D: stessa forma e stesso nero del logo, con volume e luce.
 * Qui lo STESSO file sta nello stesso punto e alla stessa misura (`SPLASH_SIZE`, centrato su bianco): la splash
 * nativa si toglie solo quando è caricato (`hideSplash` sull'`onLoad`), quindi nessuno stacco. Poi, in
 * dissolvenza morbida, entrano le strisce pedonali sul lato destro della rotonda esagonale e una macchinina 3D
 * (quella dall'alto di Road) che ci gira intorno in senso antiorario, a velocità costante. Tutto in codice: il
 * percorso è la linea centrale della rotonda misurata sul logo (`loaderPath.ts`).
 */
export const SPLASH_SIZE = 280;
const POSTER = require('../../assets/splash/reglo-splash.png');
const CAR = require('../../assets/road/cars/auto-su-giallo.png');

const N = LOOP_X.length - 1;
const ROAD = ZEBRA.road * SPLASH_SIZE;
const CAR_W = Math.round(ROAD * 0.62 * 10) / 10;
const CAR_H = Math.round(((CAR_W * 138) / 90) * 10) / 10;
/** Un giro intero della rotonda. */
const LAP_MS = 5200;
/** La macchinina parte dal lato sinistro, lontana dalle strisce. */
const START = 0.5;
const FADE_DELAY = 180;
const FADE_MS = 520;
const EASE = Easing.out(Easing.cubic);
const N_MOTION = ReduceMotion.Never;

const STRIPES = 4;
const STRIPE_W = ROAD * 0.11;
const STRIPE_GAP = ROAD * 0.09;
const STRIPE_H = ROAD * 0.62;
const ZEBRA_W = STRIPES * STRIPE_W + (STRIPES - 1) * STRIPE_GAP;

export const LoadingScreen = () => {
  const [ready, setReady] = useState(false);
  const shown = useSharedValue(0);
  const lap = useSharedValue(START);

  useEffect(() => {
    if (!ready) return;
    shown.value = withDelay(FADE_DELAY, withTiming(1, { duration: FADE_MS, easing: EASE, reduceMotion: N_MOTION }));
    lap.value = withRepeat(
      withTiming(START + 1, { duration: LAP_MS, easing: Easing.linear, reduceMotion: N_MOTION }),
      -1,
      false,
    );
  }, [ready, shown, lap]);

  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
  const car = useAnimatedStyle(() => {
    const p = (lap.value % 1) * N;
    const i = Math.min(Math.floor(p), N - 1);
    const f = p - i;
    const x = LOOP_X[i] + (LOOP_X[i + 1] - LOOP_X[i]) * f;
    const y = LOOP_Y[i] + (LOOP_Y[i + 1] - LOOP_Y[i]) * f;
    const r = LOOP_R[i] + (LOOP_R[i + 1] - LOOP_R[i]) * f;
    return {
      opacity: shown.value,
      transform: [
        { translateX: x * SPLASH_SIZE - CAR_W / 2 },
        { translateY: y * SPLASH_SIZE - CAR_H / 2 },
        { rotate: `${r}deg` },
      ],
    };
  });

  return (
    <View style={s.root} accessibilityLabel="Caricamento" accessible>
      <StatusBar style="dark" />
      <View style={s.box}>
        <Image
          source={POSTER}
          style={s.fill}
          resizeMode="contain"
          onLoad={() => {
            hideSplash();
            setReady(true);
          }}
          onError={hideSplash}
        />
        <Animated.View pointerEvents="none" style={[s.zebra, fade]}>
          {Array.from({ length: STRIPES }, (_, k) => (
            <View key={k} style={s.stripe} />
          ))}
        </Animated.View>
        <Animated.Image source={CAR} style={[s.car, car]} />
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  box: { width: SPLASH_SIZE, height: SPLASH_SIZE },
  fill: { position: 'absolute', top: 0, left: 0, width: SPLASH_SIZE, height: SPLASH_SIZE },
  // Lato destro dell'esagono = strada verticale: le strisce corrono nel senso di marcia, affiancate di traverso.
  zebra: {
    position: 'absolute',
    left: ZEBRA.x * SPLASH_SIZE - ZEBRA_W / 2,
    top: ZEBRA.y * SPLASH_SIZE - STRIPE_H / 2,
    width: ZEBRA_W,
    height: STRIPE_H,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  stripe: { width: STRIPE_W, height: STRIPE_H, borderRadius: STRIPE_W / 2, backgroundColor: 'rgba(255,255,255,0.88)' },
  car: { position: 'absolute', left: 0, top: 0, width: CAR_W, height: CAR_H },
});
