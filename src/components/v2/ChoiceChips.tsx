import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { V2, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

/**
 * Scelte rapide in fila — come «Date esatte · ± 1 giorno · ± 2 giorni» sotto
 * il calendario di Airbnb (riferimento `set6-calendario/quando.jpg`): capsule
 * bordate alte 34, testo 16 regolare; la scelta ha il bordo nero spesso 2.
 * Sono comandi (una scelta), non etichette: la fila scorre di lato se non ci
 * sta. `value` null = nessuna accesa (periodo fatto a mano).
 */
export function ChoiceChips<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { value: T; label: string; testID?: string }[];
  value: T | null;
  onChange: (v: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={style}
      contentContainerStyle={s.row}
      keyboardShouldPersistTaps="handled"
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={({ pressed }) => [s.chip, on && s.chipOn, pressed && s.pressed]}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            testID={o.testID}
          >
            <Text style={s.label}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { gap: ab(12) },
  chip: {
    height: ab(34),
    paddingHorizontal: ab(16),
    borderRadius: ab(17),
    borderWidth: 1,
    borderColor: V2.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipOn: { borderWidth: 2, borderColor: V2.ink, paddingHorizontal: ab(15) },
  pressed: { opacity: 0.55 },
  label: { fontFamily: V2_FONT.regular, fontSize: 16, lineHeight: 20, color: V2.ink },
});
