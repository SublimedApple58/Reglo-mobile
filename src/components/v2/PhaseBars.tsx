import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { V2 } from '../../theme/v2';

/**
 * Le fasi dell'iscrizione nei passi (piano 009, scelta B di Tiziano 15/12/2026):
 * si contano SOLO le fasi dell'iscrizione, non l'«Account» già fatto alla
 * registrazione, così il primo passo dice «Documenti · 1 di 2» e mai «2 di 3».
 * Il nome della fase è una riga grigia 14 sopra il titolo del passo
 * (`phaseLabel`); i tratti stanno sopra la CTA al posto della barra unica.
 */
export const ENROLL_PHASES = ['Documenti', 'Firme e certificato'] as const;

/** `phase` 1 o 2, come `enrollmentPhase`. */
export function phaseLabel(phase: 1 | 2): string {
  return `${ENROLL_PHASES[phase - 1]} · ${phase} di ${ENROLL_PHASES.length}`;
}

/**
 * I tratti, uno per fase, a tutta larghezza come la barra del guscio: alti 4,
 * 4 di spazio, grigio `V2.line`; quelli prima sono pieni `#222`, quello in
 * corso si riempie con `fill` (0–1 dentro la fase), solo `scaleX`.
 */
export function PhaseBars({ phase, fill }: { phase: 1 | 2; fill: SharedValue<number> }) {
  const fillStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.value }] }));
  return (
    <View style={s.row} accessibilityLabel={phaseLabel(phase)}>
      {ENROLL_PHASES.map((name, i) => (
        <View key={name} style={s.seg}>
          {i + 1 < phase ? <View style={s.fill} /> : i + 1 === phase ? <Animated.View style={[s.fill, fillStyle]} /> : null}
        </View>
      ))}
    </View>
  );
}

export const PHASE_BAR_H = 4;

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4 },
  seg: { flex: 1, height: PHASE_BAR_H, backgroundColor: V2.line, overflow: 'hidden' },
  fill: { height: PHASE_BAR_H, width: '100%', backgroundColor: V2.ink, transformOrigin: 'left' },
});
