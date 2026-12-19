import React, { memo, useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { PressableScale } from '../../components/v2';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { QUIZ_RIGHT, QUIZ_RIGHT_SOFT, QUIZ_WRONG, QUIZ_WRONG_SOFT } from './quizUi';

export type ChoiceState = 'idle' | 'picked' | 'right' | 'wrong' | 'truth' | 'muted';

/**
 * Tessera Vero/Falso: bordo grigio; scelta = filo nero. Esito come la sala quiz web: la giusta (anche se non scelta)
 * fondo brand chiaro con filo e testo brand scuro; la sbagliata fondo rosa con filo e testo rossi;
 * l'altra resta bianca col testo grigio. Niente spunta né croce: solo il testo al centro (Tiziano 17/12/2026). Strato a
 * parte che entra in dissolvenza (200 ms) col suo testo colorato. La stessa nella domanda del quiz e nel quiz in aula
 * (piano 025 §2.9: «tessere identiche alla domanda di allenamento»).
 */
export const QuizChoice = memo(function QuizChoice({
  value,
  state,
  locked,
  onPress,
}: {
  value: boolean;
  state: ChoiceState;
  locked: boolean;
  onPress: (v: boolean) => void;
}) {
  const on = useSharedValue(state === 'idle' ? 0 : 1);
  const shake = useSharedValue(0);
  useEffect(() => {
    // Tornando «idle» (domanda nuova, pagina ancora invisibile) si spegne subito: niente filo che sfuma dopo.
    on.value = state === 'idle' ? 0 : withTiming(1, { duration: 200 });
    if (state === 'wrong') {
      shake.value = withSequence(withTiming(-5, { duration: 45 }), withTiming(5, { duration: 70 }), withTiming(-3, { duration: 60 }), withTiming(0, { duration: 55 }));
    }
  }, [state, on, shake]);
  const ring = useAnimatedStyle(() => ({ opacity: on.value }));
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const good = state === 'right' || state === 'truth';
  const tone = good
    ? { borderColor: QUIZ_RIGHT, backgroundColor: QUIZ_RIGHT_SOFT }
    : state === 'wrong'
      ? { borderColor: QUIZ_WRONG, backgroundColor: QUIZ_WRONG_SOFT }
      : state === 'muted'
        ? { borderColor: V2.lineStrong, backgroundColor: V2.bg, borderWidth: 1 }
        : { borderColor: V2.ink, backgroundColor: V2.bg };
  const ink = good ? QUIZ_RIGHT : state === 'wrong' ? QUIZ_WRONG : state === 'muted' ? V2.ink3 : V2.ink;
  const label = value ? 'Vero' : 'Falso';
  return (
    <Animated.View style={[s.wrap, move]}>
      <PressableScale onPress={() => onPress(value)} disabled={locked} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: state !== 'idle' }} style={s.choice} testID={`quiz-${value ? 'true' : 'false'}`}>
        <Text style={s.text}>{label}</Text>
        <Animated.View pointerEvents="none" style={[s.ring, tone, ring]}>
          <Text style={[s.text, { color: ink }]}>{label}</Text>
        </Animated.View>
      </PressableScale>
    </Animated.View>
  );
});

const s = StyleSheet.create({
  wrap: { flex: 1 },
  choice: { height: ab(64), borderRadius: ab(12), borderWidth: 1, borderColor: V2.lineStrong, alignItems: 'center', justifyContent: 'center' },
  ring: { ...StyleSheet.absoluteFillObject, borderRadius: ab(12), borderWidth: 2, margin: -1, alignItems: 'center', justifyContent: 'center' },
  text: { ...V2_TYPE.subhead },
});
