import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button, FormSheet, TextField } from '../../../src/components/v2';
import { V2_TYPE, ab } from '../../../src/theme/v2';
import { useDoneAccessory } from '../../../src/components/KeyboardDoneAccessory';
import { examNotesSheetStore } from '../../../src/stores/examNotesSheetStore';

/**
 * REG-640 — note generali dell'esame, modificabili riaprendolo. Form sheet
 * unico: un campo clay che cresce col testo e la CTA a capsula. Con testo
 * cambiato, chiudere chiede conferma (`dirty`).
 */
export default function ExamNotesScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(examNotesSheetStore.subscribe, examNotesSheetStore.get);
  const { accessoryID, accessory } = useDoneAccessory();
  const [text, setText] = useState(data?.notes ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => () => { examNotesSheetStore.clear(); }, []);

  if (!data) return <View style={s.empty} />;

  const dirty = text.trim() !== data.notes.trim();

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await data.onConfirm(text.trim() || null);
      router.back();
    } catch (err) {
      Alert.alert('Errore', err instanceof Error ? err.message : 'Impossibile salvare le note.');
      setSaving(false);
    }
  };

  // v2 (fase H): come «Nota» della guida — titolo centrato, una riga che dice
  // chi la vede, il campo v2, «Salva» spento finché non cambi niente.
  return (
    <FormSheet
      title="Nota"
      onClose={() => router.back()}
      busy={saving}
      dirty={dirty && !saving}
      testID="exam-notes-sheet"
      cta={<Button label="Salva" busy={saving} disabled={!dirty} onPress={save} testID="exam-notes-save" />}
    >
      <Text style={s.lead}>La vedono tutti gli istruttori dell'esame.</Text>
      <TextField
        label="Nota dell'esame"
        value={text}
        onChangeText={setText}
        placeholder="Es. sede, documenti necessari…"
        editable={!saving}
        multiline
        maxLength={2000}
        autoFocus={!data.notes}
        inputAccessoryViewID={accessoryID}
        testID="exam-notes-input"
      />
      {accessory}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  lead: { ...V2_TYPE.callout, marginBottom: ab(16) },
});
