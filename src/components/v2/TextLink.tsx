import React from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { V2, V2_TYPE, ab } from '../../theme/v2';

/**
 * Link di testo di Airbnb («Password dimenticata?», «Non hai un account?
 * Registrati», «Hai bisogno di aiuto?»): l'azione è nera, 600 e SOTTOLINEATA;
 * la parte che la introduce, se c'è, è grigia 400. Bersaglio alto 44.
 */
export function TextLink({
  text,
  action,
  onPress,
  size = 'md',
  align = 'center',
  disabled,
  style,
  testID,
}: {
  /** Frase grigia prima dell'azione («Hai già un account?»). */
  text?: string;
  action: string;
  onPress: () => void;
  /** `md` 16 (sotto una CTA), `sm` 14 (dentro un modulo). */
  size?: 'md' | 'sm';
  align?: 'center' | 'left';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const fontSize = ab(size === 'md' ? 16 : 14);
  const lineHeight = ab(size === 'md' ? 20 : 18);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      style={({ pressed }) => [s.hit, align === 'left' ? s.left : s.center, pressed && s.pressed, disabled && s.off, style]}
      accessibilityRole="button"
      accessibilityLabel={text ? `${text} ${action}` : action}
      testID={testID}
    >
      <Text style={[s.text, { fontSize, lineHeight }]}>
        {text ? `${text} ` : ''}
        <Text style={s.action}>{action}</Text>
      </Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  hit: { minHeight: 44, justifyContent: 'center' },
  center: { alignSelf: 'center', paddingHorizontal: 8 },
  left: { alignSelf: 'flex-start' },
  pressed: { opacity: 0.55 },
  off: { opacity: 0.4 },
  text: { ...V2_TYPE.body, color: V2.ink2 },
  action: { ...V2_TYPE.button, fontSize: undefined, lineHeight: undefined, color: V2.ink, textDecorationLine: 'underline' },
});
