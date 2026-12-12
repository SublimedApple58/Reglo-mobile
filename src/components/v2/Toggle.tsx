import React, { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { V2, V2_MOTION, V2_SHADOW } from '../../theme/v2';

const W = 48;
const H = 32;
const KNOB = 28;
const PAD = (H - KNOB) / 2;

/**
 * Interruttore v2 (Airbnb, «I miei timbri di viaggio», set 3): binario 48 × 32
 * a capsula, acceso `#222`, spento `#DDDDDD`; pallino bianco 28 con ombra
 * leggera e, acceso, la spunta `#222` dentro. Scorre in 220 ms sul thread UI
 * (solo transform, colore e opacità), haptic leggero, mai spento da «Riduci
 * movimento». `value: null` = stato non ancora letto: spento e fermo.
 */
export function Toggle({
  value,
  onChange,
  disabled,
  label,
  testID,
}: {
  value: boolean | null;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  label: string;
  testID?: string;
}) {
  const on = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    on.value = withTiming(value ? 1 : 0, V2_MOTION.segment);
  }, [value, on]);
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(on.value, [0, 1], [V2.lineStrong, V2.ink]) }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: on.value * (W - KNOB - PAD * 2) }] }));
  const check = useAnimatedStyle(() => ({ opacity: on.value }));
  const off = disabled || value === null;
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined);
        onChange(!value);
      }}
      disabled={off}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: !!value, disabled: !!off }}
      testID={testID}
    >
      <Animated.View style={[s.track, track, off && s.off]}>
        <Animated.View style={[s.knob, V2_SHADOW.thumb, knob]}>
          <Animated.View style={check}>
            <Ionicons name="checkmark" size={16} color={V2.ink} />
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  track: { width: W, height: H, borderRadius: H / 2, padding: PAD },
  off: { opacity: 0.5 },
  knob: { width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
});
