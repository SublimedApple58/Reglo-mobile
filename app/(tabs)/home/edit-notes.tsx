import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useNavigation } from 'expo-router';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, FormSheet } from '../../../src/components/v2';
import { V2, V2_RADIUS_SMALL, V2_TYPE, ab } from '../../../src/theme/v2';
import { useDoneAccessory } from '../../../src/components/KeyboardDoneAccessory';
import { useCloseSheet } from '../../../src/components/SheetScaffold';
import { notesEditorStore } from '../../../src/stores/notesEditorStore';
import { SHEET_NIGHT, useSheetNight } from '../../../src/theme/night';

/**
 * Editor di note generico: il form sheet unico (FORM_SHEET + FormSheet,
 * REG-639 clay). Seed via notesEditorStore.
 */
export default function EditNotesScreen() {
  const data = useSyncExternalStore(notesEditorStore.subscribe, notesEditorStore.get);

  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [closing, close] = useCloseSheet();
  const { accessoryID, accessory } = useDoneAccessory();
  const night = useSheetNight();

  useEffect(() => {
    if (data) setText(data.initial);
  }, [data]);

  // Piano 020 fase 7c: il fuoco (e la tastiera) a foglio arrivato, non al montaggio: con `autoFocus` l'avvio
  // della presentazione restava fermo ~220 ms (video col bundle di produzione). Ripiego a tempo se l'evento manca.
  const inputRef = useRef<TextInput>(null);
  const navigation = useNavigation();
  useEffect(() => {
    let done = false;
    const focus = () => {
      if (done) return;
      done = true;
      inputRef.current?.focus();
    };
    const off = navigation.addListener('transitionEnd' as never, (e: { data?: { closing?: boolean } }) => {
      if (!e?.data?.closing) focus();
    });
    const t = setTimeout(focus, 700);
    return () => {
      off();
      clearTimeout(t);
    };
  }, [navigation]);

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
    let ok = false;
    try {
      ok = await data.onSave(text);
    } finally {
      // Riuscito: `saving` resta vero fino allo smontaggio (il bottone non torna attivo mentre il foglio esce).
      if (!ok) setSaving(false);
    }
    // Piano 020 fase 3: `close()` spegne la guardia e chiude DOPO il render;
    // un `router.back()` diretto trovava `dirty` ancora vero e compariva
    // «Vuoi uscire senza salvare?» su una nota appena salvata.
    if (ok) close();
  };

  // v2 (12/12/2026): come il foglio «Nota» della guida; «Salva» solo dopo una modifica.
  const changed = text !== data.initial;
  const dirty = changed && !closing;
  // Piano 020 fase 7c (Road): testata centrata, riga grigia sotto il campo, «Salva» fisso spento senza modifiche.
  const header = data.look === 'header';
  // Sopra Road di notte (`SheetNightContext`): stessa struttura, colori chiari sul fondo scuro.
  return (
    <FormSheet
      title={header ? data.title : undefined}
      testID="edit-notes-sheet"
      dirty={dirty}
      busy={saving}
      scrollProps={{ automaticallyAdjustKeyboardInsets: false }}
      cta={
        header || changed ? (
          <Button label="Salva" onPress={handleSave} disabled={!changed} busy={saving} testID="edit-notes-save" />
        ) : undefined
      }
    >
      {header ? null : <Text style={s.title} accessibilityRole="header">{data.title}</Text>}
      {data.subtitle && !header ? <Text style={s.lead}>{data.subtitle}</Text> : null}
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={data.placeholder ?? 'Aggiungi note operative o osservazioni.'}
        placeholderTextColor={night ? SHEET_NIGHT.ink4 : V2.ink3}
        selectionColor={night ? SHEET_NIGHT.ink : V2.ink}
        cursorColor={night ? SHEET_NIGHT.ink : V2.ink}
        keyboardAppearance={night ? 'dark' : 'default'}
        multiline
        editable={!saving}
        ref={inputRef}
        inputAccessoryViewID={accessoryID}
        accessibilityLabel={data.title}
        style={[s.input, header && s.inputHeader, night && n.input]}
        testID="edit-notes-input"
      />
      {data.subtitle && header ? <Text style={[s.below, night && n.below]}>{data.subtitle}</Text> : null}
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
  // Tavola 7c: campo alto 124 col filo grigio, subito sotto la testata; la riga grigia a 8 sotto.
  inputHeader: { marginTop: ab(4), minHeight: ab(124), borderColor: V2.inkOff, borderRadius: 12 },
  below: { ...V2_TYPE.meta, marginTop: ab(8) },
});

const n = StyleSheet.create({
  input: { color: SHEET_NIGHT.ink, borderColor: SHEET_NIGHT.hair },
  below: { color: SHEET_NIGHT.ink3 },
});
