import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { Easing, Keyframe, ReduceMotion } from 'react-native-reanimated';

/**
 * Una riga di testo che cambia restando al suo posto (es. il sottotitolo di «Le tue guide» al cambio di
 * pill): dissolvenza incrociata. Il vecchio sale di 5 pt e svanisce in 220 ms, il nuovo arriva da 5 pt sotto
 * e compare in 230 ms, insieme (il nuovo parte 20 ms dopo); curva che parte e frena piano, niente overshoot. Riga sola ad
 * altezza fissa (`lineHeight` dello stile), testi uno sopra l'altro: sotto non si sposta niente. Al primo
 * disegno nessuna animazione.
 *
 * Il piccolo ritardo dell'entrata sta dentro il keyframe (primo 8% fermo e invisibile): con `.delay()`,
 * misurato col video il 16/12, il testo nuovo compariva di colpo a piena opacità.
 */
const EXIT_MS = 220;
const ENTER_MS = 230;
const SHIFT = 5;
// Curva simmetrica (parte piano, frena piano): con la frenata forte (0.2, 0, 0, 1) il 40% del cambio
// cadeva nel primo fotogramma e il testo sembrava comparire di colpo (video 16/12).
const EASE = Easing.bezier(0.4, 0, 0.2, 1);

const ENTER = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: SHIFT }] },
  8: { opacity: 0, transform: [{ translateY: SHIFT }] },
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
  // Il testo nuovo entra due fotogrammi dopo: il cambio di pill monta anche la lista sotto, e un'animazione
  // che parte in quello stesso commit perde i primi fotogrammi (misurato: metà dissolvenza in 22 ms).
  const [shown, setShown] = useState(children);
  useEffect(() => {
    if (children === shown) return;
    let b = 0;
    const a = requestAnimationFrame(() => {
      b = requestAnimationFrame(() => setShown(children));
    });
    return () => {
      cancelAnimationFrame(a);
      cancelAnimationFrame(b);
    };
  }, [children, shown]);
  useEffect(() => {
    mounted.current = true;
  }, []);
  const lineHeight = StyleSheet.flatten(style)?.lineHeight ?? 22;
  return (
    <View style={[{ height: lineHeight }, containerStyle]}>
      <Animated.Text
        key={shown}
        entering={mounted.current ? ENTER : undefined}
        exiting={EXIT}
        numberOfLines={1}
        style={[style, s.line]}
      >
        {shown}
      </Animated.Text>
    </View>
  );
}

const s = StyleSheet.create({
  line: { position: 'absolute', left: 0, right: 0 },
});
