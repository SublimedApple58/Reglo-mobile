import React, { forwardRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { CLAY } from '../../theme/clay';

/**
 * Piano 008, tavola 2 — il campo del percorso «caldo»: la risposta scritta
 * grande (500, 30 pt) su una riga sola, sottolineata. La linea diventa nera
 * mentre si scrive; il segnaposto è grigio chiaro (#C7C7CC).
 */
export const WarmField = forwardRef<TextInput, TextInputProps & { first?: boolean; error?: string | null }>(
  function WarmField({ first, error, style, onFocus, onBlur, ...props }, ref) {
    const [focused, setFocused] = useState(false);
    return (
      <View style={[st.wrap, !first && st.next]}>
        <TextInput
          ref={ref}
          {...props}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          placeholderTextColor="#C7C7CC"
          selectionColor={CLAY.ink}
          style={[st.input, style]}
        />
        <View style={[st.line, focused && st.lineOn, error ? st.lineError : null]} />
        {error ? <Text style={st.error}>{error}</Text> : null}
      </View>
    );
  },
);

const st = StyleSheet.create({
  wrap: {},
  next: { paddingTop: 22 },
  input: { fontSize: 30, lineHeight: 36, fontWeight: '500', color: CLAY.ink, paddingVertical: 0, paddingBottom: 12, letterSpacing: -0.4 },
  line: { height: 1, backgroundColor: 'rgba(17,17,17,0.08)' },
  lineOn: { height: 1.5, backgroundColor: CLAY.ink },
  lineError: { backgroundColor: '#C13515' },
  error: { fontSize: 15, lineHeight: 20, color: '#C13515', marginTop: 8 },
});
