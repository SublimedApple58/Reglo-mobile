import React, { forwardRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { V2, V2_TYPE, ab } from '../theme/v2';

/**
 * Codice a caselle (REG-812, codice di invito della registrazione): una
 * casella per carattere, con la cornice dei campi v2 (filo grigio, raggio 12,
 * come «Conferma il numero» di Airbnb). Sotto c'è un solo campo vero e
 * invisibile: tastiera, incolla e cancella sono quelli di sistema. La casella
 * dove si sta scrivendo ha il filo nero da 2.
 */
export const CodeBoxes = forwardRef<
  TextInput,
  {
    value: string;
    onChange: (value: string) => void;
    length?: number;
    focused?: boolean;
    onFocusChange?: (focused: boolean) => void;
    onSubmit?: () => void;
    editable?: boolean;
    testID?: string;
    /** Solo cifre (codice ricevuto per email): tastiera numerica. */
    numeric?: boolean;
    accessibilityLabel?: string;
  }
>(function CodeBoxes(
  { value, onChange, length = 6, focused, onFocusChange, onSubmit, editable = true, testID, numeric, accessibilityLabel = 'Codice di invito' },
  ref,
) {
  const chars = value.slice(0, length).split('');
  const active = focused ? Math.min(chars.length, length - 1) : -1;
  return (
    <Pressable
      style={s.row}
      onPress={() => (ref as React.RefObject<TextInput | null>)?.current?.focus()}
      accessible={false}
    >
      {Array.from({ length }, (_, i) => (
        <View key={i} style={[s.box, i === active && s.boxActive]}>
          <Text style={s.char}>{chars[i] ?? ''}</Text>
        </View>
      ))}
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(t) => onChange(t.replace(numeric ? /[^0-9]/g : /[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, length))}
        onFocus={() => onFocusChange?.(true)}
        onBlur={() => onFocusChange?.(false)}
        onSubmitEditing={onSubmit}
        editable={editable}
        autoCapitalize="characters"
        autoCorrect={false}
        spellCheck={false}
        autoComplete="off"
        textContentType="oneTimeCode"
        keyboardType={numeric ? 'number-pad' : 'default'}
        returnKeyType="done"
        maxLength={length}
        caretHidden
        style={s.input}
        accessibilityLabel={accessibilityLabel}
        testID={testID}
      />
    </Pressable>
  );
});

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: ab(8) },
  box: {
    flex: 1,
    height: ab(58),
    borderRadius: 12,
    backgroundColor: V2.bg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#B0B0B0',
  },
  boxActive: { borderWidth: 2, borderColor: V2.ink },
  char: { ...V2_TYPE.title, fontSize: ab(22), lineHeight: ab(28), color: V2.ink },
  // Sopra le caselle, invisibile: prende il tocco e la tastiera.
  input: { ...StyleSheet.absoluteFillObject, opacity: 0.011, color: 'transparent' },
});
