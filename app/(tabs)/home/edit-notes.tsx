import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button, FormSheet } from '../../../src/components/v2';
import { V2, V2_RADIUS_SMALL, V2_TYPE, ab } from '../../../src/theme/v2';
import { useDoneAccessory } from '../../../src/components/KeyboardDoneAccessory';
import { notesEditorStore } from '../../../src/stores/notesEditorStore';

/**
 * Editor di note generico: il form sheet unico (FORM_SHEET + FormSheet,
 * REG-639 clay). Seed via notesEditorStore.
 */
export default function EditNotesScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(notesEditorStore.subscribe, notesEditorStore.get);

  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const { accessoryID, accessory } = useDoneAccessory();

  useEffect(() => {
    if (data) setText(data.initial);
  }, [data]);

  // Clear the seed when the sheet is dismissed.
  useEffect(() => {
    return () => {
      notesEditorStore.clear();
    };
  }, []);

  if (!data) {
    return <View style={s.empty} />;
  }

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const ok = await data.onSave(text);
      if (ok) router.back();
    } finally {
      setSaving(false);
    }
  };

  // v2 (12/12/2026): come il foglio «Nota» della guida; «Salva» solo dopo una modifica.
  const dirty = text !== data.initial;
  return (
    <FormSheet
      testID="edit-notes-sheet"
      dirty={dirty}
      busy={saving}
      scrollProps={{ automaticallyAdjustKeyboardInsets: false }}
      cta={dirty ? <Button label="Salva" onPress={handleSave} busy={saving} testID="edit-notes-save" /> : undefined}
    >
      <Text style={s.title} accessibilityRole="header">{data.title}</Text>
      {data.subtitle ? <Text style={s.lead}>{data.subtitle}</Text> : null}
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={data.placeholder ?? 'Aggiungi note operative o osservazioni.'}
        placeholderTextColor={V2.ink3}
        selectionColor={V2.ink}
        cursorColor={V2.ink}
        multiline
        editable={!saving}
        autoFocus
        inputAccessoryViewID={accessoryID}
        accessibilityLabel={data.title}
        style={s.input}
        testID="edit-notes-input"
      />
      {accessory}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.callout, marginTop: ab(4) },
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
