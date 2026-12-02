import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { CLAY, CLAY_SHADOW } from '../theme/clay';
import { SOFT_SWAP_IN, SOFT_SWAP_OUT } from '../utils/motion';

export type PresenceValue = 'present' | 'absent';

/**
 * Tinte tenui della presenza, le stesse della web (`LessonPresence`, REG-824):
 * verde su «Presente», rosa su «Assente». Unica eccezione al bianco e nero dei
 * controlli, decisa da Tiziano (REG-825).
 */
export const PRESENCE_TONE = {
  present: { bg: '#E6F4EA', ink: '#1C6A3B', rim: 'rgba(28,106,59,0.10)', glow: 'rgba(28,106,59,0.35)' },
  absent: { bg: '#FBE9E8', ink: '#A5322B', rim: 'rgba(165,50,43,0.10)', glow: 'rgba(165,50,43,0.35)' },
} as const;

const OPTIONS: Array<{ v: PresenceValue; label: string; a11y: string }> = [
  { v: 'present', label: 'Presente', a11y: 'Segna presente' },
  { v: 'absent', label: 'Assente', a11y: 'Segna assente' },
];

/**
 * REG-825 — IL selettore della presenza (foglio «Guida», guide di gruppo):
 * binario incassato con due voci e lo stato «da segnare» (nessuna voce scelta).
 * La scelta arriva solo dalla risposta del BE: spinner sulla voce toccata,
 * niente optimistic update; il cursore compare in dissolvenza.
 */
export function PresenceSwitch({
  value,
  busy,
  disabled,
  compact,
  onPick,
  testID = 'presence',
}: {
  value: PresenceValue | null;
  /** Voce in attesa della risposta del BE. */
  busy?: PresenceValue | null;
  disabled?: boolean;
  /** 36 pt (righe dei partecipanti) invece di 42. */
  compact?: boolean;
  onPick: (next: PresenceValue) => void;
  testID?: string;
}) {
  const h = compact ? 36 : 42;
  const inner = (h - 6) / 2;
  return (
    <View style={[s.track, { height: h, borderRadius: h / 2 }, CLAY_SHADOW.sink]} testID={testID}>
      {OPTIONS.map((o) => {
        const on = value === o.v;
        const tone = PRESENCE_TONE[o.v];
        return (
          <Pressable
            key={o.v}
            onPress={() => onPick(o.v)}
            disabled={disabled || !!busy}
            style={({ pressed }) => [s.item, compact && s.itemCompact, { borderRadius: inner }, pressed && !on && { opacity: 0.6 }]}
            accessibilityRole="button"
            accessibilityState={{ selected: on, disabled: !!disabled, busy: busy === o.v }}
            accessibilityLabel={o.a11y}
            testID={`${testID}-${o.v}`}
          >
            {on ? (
              <Animated.View
                entering={SOFT_SWAP_IN}
                exiting={SOFT_SWAP_OUT}
                style={[
                  StyleSheet.absoluteFill,
                  {
                    borderRadius: inner,
                    backgroundColor: tone.bg,
                    boxShadow: [
                      { offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: 1, color: tone.rim },
                      { offsetX: 0, offsetY: 3, blurRadius: 8, spreadDistance: -4, color: tone.glow },
                    ],
                  },
                ]}
              />
            ) : null}
            {busy === o.v ? (
              <ActivityIndicator size="small" color={on ? tone.ink : CLAY.ink3} />
            ) : (
              <Text style={[s.txt, compact && s.txtCompact, on && { color: tone.ink, fontWeight: '600' }]}>{o.label}</Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  track: { flexDirection: 'row', alignSelf: 'flex-start', backgroundColor: CLAY.surface, padding: 3 },
  item: { minWidth: 92, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  itemCompact: { minWidth: 96 },
  txt: { fontSize: 14.5, fontWeight: '500', color: CLAY.ink3, letterSpacing: -0.1 },
  txtCompact: { fontSize: 14 },
});
