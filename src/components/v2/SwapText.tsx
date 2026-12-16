import React, { useEffect, useRef } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { Easing, Keyframe, ReduceMotion } from 'react-native-reanimated';

/**
 * Una riga di testo che cambia restando al suo posto (es. il sottotitolo di «Le tue guide» al cambio di
 * pill): il vecchio sale di 6 pt e svanisce (140 ms), il nuovo arriva da 6 pt sotto in dissolvenza, appena
 * dopo, così le due righe non si leggono mai sovrapposte: circa 250 ms in tutto, frenata morbida, niente
 * overshoot. Riga sola ad altezza fissa (`lineHeight` dello stile), testi uno sopra l'altro: sotto non si
 * sposta niente. Al primo disegno nessuna animazione.
 *
 * Il ritardo dell'entrata sta dentro il keyframe (primo 15% fermo e invisibile): con `.delay()`, misurato
 * col video il 16/12, il testo nuovo compariva quasi di colpo a fine uscita.
 */
const EXIT_MS = 140;
const ENTER_MS = 220;
const SHIFT = 6;
const EASE = Easing.bezier(0.2, 0, 0, 1);

const ENTER = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: SHIFT }] },
  15: { opacity: 0, transform: [{ translateY: SHIFT }] },
  100: { opacity: 1, transform: [{ translateY: 0 }], easing: EASE },
})
  .duration(ENTER_MS)
  .reduceMotion(ReduceMotion.Never);

const EXIT = new Keyframe({
  0: { opacity: 1, transform: [{ translateY: 0 }] },
  100: { opacity: 0, transform: [{ translateY: -SHIFT }], easing: EASE },
})
  .duration(EXIT_MS)
  .reduceMotion(ReduceMotion.Never);

type Props = {
  children: string;
  style: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
};

export function SwapText({ children, style, containerStyle }: Props) {
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
  }, []);
  const lineHeight = StyleSheet.flatten(style)?.lineHeight ?? 22;
  return (
    <View style={[{ height: lineHeight }, containerStyle]}>
      <Animated.Text
        key={children}
        entering={mounted.current ? ENTER : undefined}
        exiting={EXIT}
        numberOfLines={1}
        style={[style, s.line]}
      >
        {children}
      </Animated.Text>
    </View>
  );
}

const s = StyleSheet.create({
  line: { position: 'absolute', left: 0, right: 0 },
});
