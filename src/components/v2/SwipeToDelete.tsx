import React, { useCallback, useMemo } from 'react';
import { LayoutChangeEvent, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  ReduceMotion,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import * as Haptics from '../../utils/haptics';
import { V2, V2_GUTTER, V2_TYPE } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import { LineIcon } from './LineIcon';

/**
 * Spazio che si chiude sul thread UI (piano 022 J): altezza misurata → 0, con margine sopra e dissolvenza.
 * Lo usa la riga che si cancella; se è l'ultima del suo gruppo, il gruppo intero (titolo compreso) passa il suo
 * `useCollapse` alla riga, così non resta un titolo che sparisce di colpo dopo.
 */
export type Collapse = { h: SharedValue<number>; p: SharedValue<number> };

export function useCollapse(marginTop = 0) {
  const h = useSharedValue(0);
  const p = useSharedValue(0);
  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      // Solo finché non si sta chiudendo: durante la corsa la misura scende e non va riletta.
      if (p.value === 0) h.value = e.nativeEvent.layout.height;
    },
    [h, p],
  );
  const style = useAnimatedStyle(() => {
    if (p.value === 0) return { marginTop };
    // Il ritaglio solo durante la corsa: da fermo una riga a tutta larghezza esce dal margine del gruppo.
    return { height: h.value * (1 - p.value), marginTop: marginTop * (1 - p.value), opacity: 1 - p.value, overflow: 'hidden' };
  });
  const collapse = useMemo<Collapse>(() => ({ h, p }), [h, p]);
  return { collapse, style, onLayout };
}

type Props = {
  children: React.ReactNode;
  onPress: () => void;
  /** Chiamata a spazio già chiuso: chi la riceve toglie la riga dai dati (niente salto, niente uscita animata). */
  onDelete: () => void;
  /** Il gruppo da chiudere al posto della sola riga (ultima riga del giorno). */
  collapseGroup?: Collapse;
  accessibilityLabel: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * Riga da cui si cancella scorrendo a sinistra, come iOS (Mail, Messaggi) e Airbnb (piano 022 J, Tiziano 19/12/2026).
 *
 * - Gesti tutti in gesture-handler, in gara: il trascinamento parte appena il dito va 10 pt in orizzontale e da
 *   quel momento il tocco è annullato (niente notifica aperta per sbaglio); se il dito va prima 10 pt in verticale
 *   il trascinamento fallisce e scorre la pagina. Il tocco vale solo se il dito resta fermo (10 pt).
 * - La riga segue il dito 1:1 sul thread UI. Sotto, al bordo destro, «Elimina» rosso che compare con lo spazio.
 * - Oltre il 40 % della larghezza (o con uno scatto deciso) si arma: haptic leggero e «Elimina» un filo più
 *   grande; tornando sotto si disarma. Al rilascio armato la riga esce a sinistra (180 ms) e, sovrapposto dai
 *   60 ms, il suo spazio si chiude (260 ms) e le righe sotto salgono; solo allora `onDelete`. Non armata torna
 *   al suo posto.
 * - Riga a tutta larghezza (esce dal margine di 24 della pagina), così scorrendo non resta tagliata al margine.
 */
export function SwipeToDelete({ children, onPress, onDelete, collapseGroup, accessibilityLabel, testID, style }: Props) {
  const tx = useSharedValue(0);
  const w = useSharedValue(0);
  const armed = useSharedValue(0);
  const pressed = useSharedValue(0);
  const own = useCollapse();
  const target = collapseGroup ?? own.collapse;

  const onWidth = useCallback((e: LayoutChangeEvent) => {
    w.value = e.nativeEvent.layout.width;
  }, [w]);

  const tick = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }, []);
  const remove = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  }, []);

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .activeOffsetX([-10, 10])
      .failOffsetY([-10, 10])
      .onUpdate((e) => {
        'worklet';
        // Verso destra non si apre niente: resistenza forte, poi si ferma.
        const x = e.translationX < 0 ? e.translationX : e.translationX * 0.15;
        tx.value = x;
        const on = -x > w.value * 0.4 ? 1 : 0;
        if (on !== armed.value) {
          armed.value = on;
          if (on) runOnJS(tick)();
        }
      })
      .onEnd((e) => {
        'worklet';
        const fling = e.velocityX < -900 && -tx.value > 60;
        if (armed.value === 1 || fling) {
          runOnJS(remove)();
          tx.value = withTiming(-w.value - 24, { duration: 180, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
          // Lo spazio comincia a chiudersi mentre la riga finisce di uscire: in catena (alla fine dell'uscita)
          // restava un fotogramma fermo di ~90 ms fra i due movimenti (78 ms anche a 110 ms di ritardo).
          target.p.value = withDelay(
            60,
            withTiming(1, { duration: 260, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never }, (fin) => {
              if (fin) runOnJS(onDelete)();
            }),
          );
        } else {
          armed.value = 0;
          tx.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
        }
      });
    // Come il Pressable di prima, anche una pressione lunga apre al rilascio (di serie il Tap fallisce dopo 500 ms).
    const tap = Gesture.Tap()
      .maxDistance(10)
      .maxDuration(5000)
      .onBegin(() => {
        'worklet';
        pressed.value = withTiming(1, { duration: 80, reduceMotion: ReduceMotion.Never });
      })
      .onEnd((_e, ok) => {
        'worklet';
        if (ok) runOnJS(onPress)();
      })
      .onFinalize(() => {
        'worklet';
        pressed.value = withTiming(0, { duration: 160, reduceMotion: ReduceMotion.Never });
      });
    return Gesture.Race(pan, tap);
  }, [tx, w, armed, pressed, target, tick, remove, onDelete, onPress]);

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }],
    opacity: 1 - 0.45 * pressed.value,
  }));
  const actionStyle = useAnimatedStyle(() => ({
    opacity: interpolate(-tx.value, [16, 72], [0, 1], 'clamp'),
    transform: [{ scale: withTiming(armed.value ? 1.08 : 1, { duration: 120, reduceMotion: ReduceMotion.Never }) }],
  }));

  return (
    <Animated.View style={[s.bleed, own.style]} onLayout={own.onLayout}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Animated.View style={[s.action, actionStyle]}>
          <LineIcon name="trash" size={20} color={V2.danger} />
          <Text style={s.actionText}>Elimina</Text>
        </Animated.View>
      </View>
      <GestureDetector gesture={gesture}>
        <Animated.View
          style={[s.row, style, rowStyle]}
          onLayout={onWidth}
          accessible
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityActions={[{ name: 'activate' }, { name: 'delete', label: 'Elimina' }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'delete') onDelete();
            else onPress();
          }}
          testID={testID}
        >
          {children}
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  bleed: { marginHorizontal: -V2_GUTTER, overflow: 'hidden' },
  row: { paddingHorizontal: V2_GUTTER, backgroundColor: V2.bg },
  action: {
    position: 'absolute',
    right: V2_GUTTER,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  actionText: { ...V2_TYPE.meta, fontFamily: V2_FONT.semibold, color: V2.danger },
});
