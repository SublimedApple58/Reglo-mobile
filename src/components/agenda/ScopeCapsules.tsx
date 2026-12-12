import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, withTiming } from 'react-native-reanimated';

import * as Haptics from '../../utils/haptics';
import { V2 } from '../../theme/v2';

/**
 * «La mia · Tutti» (v2, 13/12/2026, tavola 31): le capsule «Today ·
 * Upcoming» della schermata Oggi di Airbnb Host, misurate: alte 40, centrate,
 * distanza 12, quella scelta #383838 con l'ombra, l'altra grigio chiaro. Solo
 * per chi vede più istruttori (titolare-istruttore). Il colore passa in 160 ms.
 */
export function ScopeCapsules<T extends string>({
  options,
  value,
  onChange,
  testID,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
  testID?: string;
}) {
  return (
    <View style={s.row} accessibilityRole="tablist" testID={testID}>
      {options.map((o) => (
        <Capsule
          key={o.value}
          label={o.label}
          on={o.value === value}
          onPress={() => {
            if (o.value === value) return;
            Haptics.selectionAsync().catch(() => undefined);
            onChange(o.value);
          }}
          testID={testID ? `${testID}-${o.value}` : undefined}
        />
      ))}
    </View>
  );
}

function Capsule({ label, on, onPress, testID }: { label: string; on: boolean; onPress: () => void; testID?: string }) {
  const bg = useAnimatedStyle(() => ({ backgroundColor: withTiming(on ? '#383838' : '#F2F2F2', { duration: 160, reduceMotion: ReduceMotion.Never }) }), [on]);
  return (
    <Pressable onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: on }} testID={testID} hitSlop={4}>
      {({ pressed }) => (
        <Animated.View style={[s.cap, on && s.capOn, bg, pressed && s.pressed]}>
          <Text style={[s.tx, on && s.txOn]}>{label}</Text>
        </Animated.View>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  cap: { height: 40, paddingHorizontal: 20, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  capOn: { boxShadow: [{ offsetX: 0, offsetY: 2, blurRadius: 6, spreadDistance: 0, color: 'rgba(0,0,0,0.18)' }] },
  pressed: { opacity: 0.8 },
  tx: { fontSize: 15, lineHeight: 20, fontWeight: '500', color: V2.ink },
  txOn: { color: '#FFFFFF' },
});
