import React, { forwardRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { SHEET_NIGHT, useSheetNight } from '../../theme/night';

/**
 * Campo di testo v2, come i campi di Airbnb («Nome legale», «Numero di
 * telefono»): riquadro con il filo grigio e raggio 12, l'etichetta piccola
 * grigia DENTRO in alto e il valore 16 nero sotto; acceso = filo nero da 2.
 * Cursore e selezione neri (mai il blu di sistema).
 *
 * Margini e spaziature vanno in `containerStyle` (il riquadro); `style` resta
 * al testo che si scrive. Prima i margini finivano dentro e il campo restava
 * attaccato a ciò che sta sopra (tavola 41).
 */
export const TextField = forwardRef<TextInput, TextInputProps & { label: string; error?: boolean; containerStyle?: StyleProp<ViewStyle> }>(function TextField(
  { label, error, style, containerStyle, onFocus, onBlur, ...rest },
  ref,
) {
  const [focus, setFocus] = useState(false);
  // Sopra Road di notte (`SheetNightContext`): filo grigio scuro, testo chiaro.
  const night = useSheetNight();
  return (
    <View style={[s.box, night && sn.box, focus && s.on, focus && night && sn.on, error && s.err, containerStyle]}>
      <Text style={[s.label, night && sn.label]} numberOfLines={1}>{label}</Text>
      <TextInput
        ref={ref}
        {...rest}
        accessibilityLabel={label}
        placeholderTextColor={night ? SHEET_NIGHT.ink4 : V2.ink3}
        selectionColor={night ? SHEET_NIGHT.ink : V2.ink}
        cursorColor={night ? SHEET_NIGHT.ink : V2.ink}
        keyboardAppearance={night ? 'dark' : rest.keyboardAppearance}
        onFocus={(e) => {
          setFocus(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocus(false);
          onBlur?.(e);
        }}
        style={[s.input, night && sn.input, style]}
      />
    </View>
  );
});

const s = StyleSheet.create({
  box: { borderWidth: 1, borderColor: '#B0B0B0', borderRadius: 12, paddingHorizontal: ab(12), paddingTop: ab(8), paddingBottom: ab(6), minHeight: ab(58) },
  on: { borderWidth: 2, borderColor: V2.ink, paddingHorizontal: ab(12) - 1, paddingTop: ab(8) - 1, paddingBottom: ab(6) - 1 },
  err: { borderColor: V2.danger },
  label: { ...V2_TYPE.meta, fontSize: 12, lineHeight: 16 },
  input: { ...V2_TYPE.body, color: V2.ink, paddingVertical: 2, padding: 0 },
});

const sn = StyleSheet.create({
  box: { borderColor: '#48484A' },
  on: { borderColor: SHEET_NIGHT.ink },
  label: { color: SHEET_NIGHT.ink3 },
  input: { color: SHEET_NIGHT.ink },
});
