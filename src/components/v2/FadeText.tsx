import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StyleProp, TextStyle } from 'react-native';
import Animated, { Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

/** 80 + 80 ms (Tiziano 18/12/2026: un testo che cambia al cambio di filtro sfuma in 150-200 ms). */
const OUT = { duration: 80, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never } as const;
const IN = { duration: 80, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never } as const;

/**
 * Testo che, quando cambia (es. «1 guida fuori disponibilità» → «6 guide…» al cambio «La mia / Tutti»), non salta:
 * sfuma via (80 ms, thread della UI), si scambia a testo trasparente e rientra (80 ms). Niente rimontaggi della
 * card che lo contiene, niente cambio di misura (una riga).
 */
export function FadeText({
  text,
  style,
  numberOfLines,
}: {
  text: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  const [shown, setShown] = useState(text);
  const o = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (text === shown) return;
    o.value = withTiming(0, OUT, (done) => {
      if (done) runOnJS(setShown)(text);
    });
    // Solo quando cambia il testo voluto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    o.value = withTiming(1, IN);
  }, [shown, o]);
  const fade = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.Text style={[style, fade]} numberOfLines={numberOfLines}>
      {shown}
    </Animated.Text>
  );
}
