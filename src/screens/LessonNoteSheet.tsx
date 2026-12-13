import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { useRouter } from 'expo-router';

import { Button, FormSheet } from '../components/v2';
import { lessonNoteStore } from '../stores/guideSheetsStore';
import { V2, V2_RADIUS_SMALL, V2_TYPE, ab } from '../theme/v2';
import { SHEET_NIGHT, useSheetNight } from '../theme/night';

/**
 * Foglio «Nota» (v2, 12/12/2026): si apre dalla riga del foglio «Guida» con
 * la tastiera già su. Campo come quelli di Airbnb (filo grigio, raggio 12,
 * testo 16 nero). «Fatto» riporta la nota nel foglio «Guida» senza scrivere.
 */
export function LessonNoteSheet() {
  const router = useRouter();
  const data = useSyncExternalStore(lessonNoteStore.subscribe, lessonNoteStore.get);
  const [value, setValue] = useState('');
  const input = useRef<TextInput>(null);
  // Sopra Road di notte (`SheetNightContext`).
  const night = useSheetNight();
  useEffect(() => {
    if (data) setValue(data.value);
  }, [data]);
  // La tastiera sale dopo il foglio: se sale insieme, il form sheet nativo si
  // misura male e il contenuto finisce fuori vista.
  const editable = !!data?.editable;
  useEffect(() => {
    if (!editable) return;
    const t = setTimeout(() => input.current?.focus(), 450);
    return () => clearTimeout(t);
  }, [editable]);

  const done = () => {
    if (data?.editable) data.onDone(value);
    router.back();
  };

  return (
    <FormSheet
      testID="lesson-note-sheet"
      // Foglio corto che il sistema solleva già sopra la tastiera: l'inset
      // automatico la conterebbe due volte e spingerebbe il campo fuori vista.
      scrollProps={{ automaticallyAdjustKeyboardInsets: false }}
      cta={data?.editable ? <Button label="Fatto" onPress={done} testID="lesson-note-done" /> : undefined}
    >
      <Text style={[s.title, night && sn.ink]} accessibilityRole="header">Nota</Text>
      <TextInput
        value={value}
        onChangeText={setValue}
        placeholder={data?.placeholder ?? 'Note operative o osservazioni sulla guida.'}
        placeholderTextColor={night ? SHEET_NIGHT.ink4 : V2.ink3}
        selectionColor={night ? SHEET_NIGHT.ink : V2.ink}
        cursorColor={night ? SHEET_NIGHT.ink : V2.ink}
        keyboardAppearance={night ? 'dark' : 'default'}
        multiline
        ref={input}
        editable={!!data?.editable}
        accessibilityLabel="Nota"
        style={[s.input, night && sn.input]}
        testID="lesson-details-notes"
      />
    </FormSheet>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  input: {
    ...V2_TYPE.body,
    marginTop: ab(12),
    minHeight: ab(88),
    maxHeight: ab(160),
    borderWidth: 1,
    borderColor: V2.lineStrong,
    borderRadius: V2_RADIUS_SMALL,
    paddingHorizontal: ab(16),
    paddingTop: ab(14),
    paddingBottom: ab(14),
    textAlignVertical: 'top',
  },
});

// Sopra Road di notte (`SheetNightContext`).
const sn = StyleSheet.create({
  ink: { color: SHEET_NIGHT.ink },
  input: { color: SHEET_NIGHT.ink, borderColor: '#48484A' },
});
