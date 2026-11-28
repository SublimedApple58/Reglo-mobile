import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { CLAY, CLAY_SHADOW } from '../../theme/clay';
import { ClayPressable } from './ClayPressable';

/**
 * «C'è altro sotto» (REG-819, Tiziano 28/11/2026) — per le pagine che scorrono
 * e il cui contenuto va oltre lo schermo: un piccolo cerchio bianco con la
 * freccia in giù, che dondola piano in loop e al tocco porta in fondo.
 * Compare SOLO se sotto c'è davvero dell'altro e sparisce in dissolvenza
 * quando ci si arriva.
 *
 * Uso:
 *   const more = useScrollMore();
 *   <View style={{ flex: 1 }}>
 *     <ScrollView ref={ref} {...more.scrollProps}>…</ScrollView>
 *     <ClayScrollHint visible={more.more} onPress={() => ref.current?.scrollToEnd({ animated: true })} />
 *   </View>
 *
 * Il genitore dev'essere il riquadro della pagina che scorre: il cerchio si
 * mette da solo in basso al centro. Vedi design-system §0.11.
 */

/** Quanto contenuto nascosto serve perché valga la pena dirlo. */
const MIN_HIDDEN = 24;
const never = ReduceMotion.Never;
const hintIn = FadeIn.duration(200).reduceMotion(never);
const hintOut = FadeOut.duration(160).reduceMotion(never);
/** Dondolio: 4 pt, lento, senza molle (su e giù con la stessa curva morbida). */
const BOB = { distance: 4, ms: 720, easing: Easing.inOut(Easing.sin) } as const;

/** Tiene il conto di quanto resta sotto in una `ScrollView` / `FlatList`. */
export function useScrollMore(minHidden = MIN_HIDDEN) {
  const [more, setMore] = useState(false);
  const m = useRef({ layout: 0, content: 0, offset: 0 });
  const check = useCallback(() => {
    const { layout, content, offset } = m.current;
    // Finché le misure non ci sono, niente indicatore.
    const next = layout > 0 && content - layout - offset > minHidden;
    setMore((prev) => (prev === next ? prev : next));
  }, [minHidden]);

  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      m.current.layout = e.nativeEvent.layout.height;
      check();
    },
    [check],
  );
  const onContentSizeChange = useCallback(
    (_w: number, h: number) => {
      m.current.content = h;
      check();
    },
    [check],
  );
  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      m.current.offset = e.nativeEvent.contentOffset.y;
      check();
    },
    [check],
  );

  return { more, scrollProps: { onLayout, onContentSizeChange, onScroll, scrollEventThrottle: 32 } };
}

export function ClayScrollHint({
  visible,
  onPress,
  style,
  testID = 'scroll-hint',
}: {
  visible: boolean;
  /** Porta in fondo (`scrollToEnd({ animated: true })`). */
  onPress: () => void;
  /** Per spostarla (predefinito: in basso al centro, 10 pt dal bordo). */
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const bob = useSharedValue(0);
  useEffect(() => {
    if (!visible) return;
    bob.value = 0;
    bob.value = withRepeat(
      withSequence(
        withTiming(BOB.distance, { duration: BOB.ms, easing: BOB.easing, reduceMotion: never }),
        withTiming(0, { duration: BOB.ms, easing: BOB.easing, reduceMotion: never }),
      ),
      -1,
    );
  }, [bob, visible]);
  const bobStyle = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value }] }));

  if (!visible) return null;
  return (
    <Animated.View entering={hintIn} exiting={hintOut} style={[s.wrap, style]} pointerEvents="box-none">
      <Animated.View style={bobStyle}>
        <ClayPressable
          kind="small"
          onPress={onPress}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Vai in fondo"
          testID={testID}
          style={[s.circle, CLAY_SHADOW.raiseSm]}
        >
          <Ionicons name="chevron-down" size={18} color={CLAY.ink} />
        </ClayPressable>
      </Animated.View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 10, alignItems: 'center', zIndex: 3 },
  // Tondo (Tiziano, 28/11): stesso cerchio bianco di `ClayIconButton`, un filo più piccolo.
  circle: { width: 38, height: 38, borderRadius: 19, backgroundColor: CLAY.surface, alignItems: 'center', justifyContent: 'center' },
});
