import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, Pressable, PressableProps, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, {
  interpolate,
  runOnJS,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  V2,
  V2_CTA_HEIGHT,
  V2_ICON_BUTTON,
  V2_MOTION,
  V2_PRESS_SCALE,
  V2_RADIUS,
  V2_SHADOW,
} from '../../../theme/v2';

/**
 * Componenti base del design system v2 (prima stesura, nella demo). Piatti:
 * nessuna luce interna, nessun riflesso, ombre solo su ciò che galleggia. Il
 * tocco scala sul thread UI (solo transform). Diventano `src/components/v2/`
 * nella fase 2 del piano.
 */

const APressable = Animated.createAnimatedComponent(Pressable);

export function PressableScale({
  scale = V2_PRESS_SCALE.card,
  style,
  children,
  onPressIn,
  onPressOut,
  ...rest
}: PressableProps & { scale?: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const p = useSharedValue(0);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(p.value, [0, 1], [1, scale]) }] }));
  return (
    <APressable
      {...rest}
      onPressIn={(e) => {
        p.value = withTiming(1, V2_MOTION.press);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        p.value = withTiming(0, V2_MOTION.press);
        onPressOut?.(e);
      }}
      style={[style, a]}
    >
      {children}
    </APressable>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const primary = variant === 'primary';
  return (
    <PressableScale
      scale={V2_PRESS_SCALE.cta}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      testID={testID}
      style={[
        s.cta,
        { backgroundColor: primary ? V2.ink : V2.fill },
        disabled && { backgroundColor: V2.fill },
        style,
      ]}
    >
      <Text style={[s.ctaText, { color: primary && !disabled ? '#FFFFFF' : disabled ? V2.ink3 : V2.ink }]}>{label}</Text>
    </PressableScale>
  );
}

/** Bottone tondo: bianco con ombra `float` sopra un'immagine, grigio tenue sul bianco. */
export function IconButton({
  icon,
  onPress,
  onImage,
  label,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  onImage?: boolean;
  label: string;
}) {
  return (
    <PressableScale
      scale={V2_PRESS_SCALE.small}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      style={[s.iconBtn, onImage ? [{ backgroundColor: '#FFFFFF' }, V2_SHADOW.float] : { backgroundColor: V2.fill }]}
    >
      <Ionicons name={icon} size={18} color={V2.ink} />
    </PressableScale>
  );
}

/**
 * Segmentato v2: binario grigio tenue, cursore bianco con un'ombra appena
 * accennata. Trascinabile come quello di iOS (il cursore segue il dito e si
 * posa sulla voce più vicina), tocco diretto, haptic a ogni cambio di voce.
 * Tutto sul thread UI; `onChange` parte al rilascio.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
}) {
  const n = options.length;
  const [w, setW] = useState(0);
  const seg = w > 0 ? (w - 4) / n : 0;
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const x = useSharedValue(0);
  const ready = useSharedValue(0);
  const start = useSharedValue(0);
  const last = useSharedValue(idx);

  useEffect(() => {
    if (!seg) return;
    if (ready.value === 0) {
      x.value = idx * seg;
      ready.value = 1;
    } else {
      x.value = withTiming(idx * seg, V2_MOTION.segment);
    }
    last.value = idx;
  }, [idx, seg, x, ready, last]);

  const tick = () => Haptics.selectionAsync().catch(() => undefined);
  const commit = (i: number) => onChange(options[i].value);

  const pan = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .failOffsetY([-12, 12])
    .onBegin(() => {
      start.value = x.value;
    })
    .onUpdate((e) => {
      const nx = Math.min(Math.max(start.value + e.translationX, 0), seg * (n - 1));
      x.value = nx;
      const i = Math.round(nx / seg);
      if (i !== last.value) {
        last.value = i;
        runOnJS(tick)();
      }
    })
    .onEnd(() => {
      const i = Math.round(x.value / seg);
      x.value = withTiming(i * seg, V2_MOTION.segment);
      runOnJS(commit)(i);
    });

  const tap = Gesture.Tap().onEnd((e) => {
    const i = Math.min(n - 1, Math.max(0, Math.floor((e.x - 2) / seg)));
    if (i !== last.value) {
      last.value = i;
      x.value = withTiming(i * seg, V2_MOTION.segment);
      runOnJS(tick)();
      runOnJS(commit)(i);
    }
  });

  const thumb = useAnimatedStyle(() => ({ opacity: ready.value, transform: [{ translateX: x.value }] }));

  return (
    <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
      <View style={s.track} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} accessibilityRole="tablist">
        {seg ? <Animated.View style={[s.thumb, V2_SHADOW.thumb, { width: seg }, thumb]} /> : null}
        {options.map((o, i) => (
          <SegLabel key={o.value} label={o.label} i={i} seg={seg} x={x} />
        ))}
      </View>
    </GestureDetector>
  );
}

function SegLabel({ label, i, seg, x }: { label: string; i: number; seg: number; x: SharedValue<number> }) {
  // Il peso non si anima: si incrociano due testi (normale → forte) guidati dal cursore.
  const strong = useAnimatedStyle(() => ({
    opacity: seg ? Math.max(0, 1 - Math.abs(x.value / seg - i)) : i === 0 ? 1 : 0,
  }));
  const normal = useAnimatedStyle(() => ({
    opacity: seg ? Math.min(1, Math.abs(x.value / seg - i)) : i === 0 ? 0 : 1,
  }));
  return (
    <View style={s.segItem} accessibilityRole="tab" accessibilityLabel={label}>
      <Animated.Text style={[s.segText, normal]}>{label}</Animated.Text>
      <Animated.Text style={[s.segText, s.segTextOn, StyleSheet.absoluteFill, strong]}>{label}</Animated.Text>
    </View>
  );
}

/**
 * Skeleton con la forma vera: blocchi grigi tenui che respirano lentamente in
 * opacità (nessuno spinner, nessun luccichio che corre).
 */
export function SkeletonPulse({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const o = useSharedValue(1);
  useEffect(() => {
    o.value = withRepeat(withSequence(withTiming(0.55, { duration: 700 }), withTiming(1, { duration: 700 })), -1);
  }, [o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

export function Bone({ w, h, r = 8, style }: { w: number | `${number}%`; h: number; r?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ width: w, height: h, borderRadius: r, backgroundColor: V2.fill }, style]} />;
}

const s = StyleSheet.create({
  cta: {
    height: V2_CTA_HEIGHT,
    borderRadius: V2_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  ctaText: { fontSize: 17, fontWeight: '600', letterSpacing: -0.2 },
  iconBtn: {
    width: V2_ICON_BUTTON,
    height: V2_ICON_BUTTON,
    borderRadius: V2_ICON_BUTTON / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: {
    height: 40,
    borderRadius: V2_RADIUS,
    backgroundColor: V2.fill,
    flexDirection: 'row',
    padding: 2,
  },
  thumb: {
    position: 'absolute',
    top: 2,
    left: 2,
    bottom: 2,
    borderRadius: V2_RADIUS - 2,
    backgroundColor: '#FFFFFF',
  },
  segItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  segText: { fontSize: 15, fontWeight: '500', color: V2.ink2, textAlign: 'center', textAlignVertical: 'center', lineHeight: 36 },
  segTextOn: { color: V2.ink, fontWeight: '600' },
});
