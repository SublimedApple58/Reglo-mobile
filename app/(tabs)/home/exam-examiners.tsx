import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { useRouter } from 'expo-router';

import { Button, FormSheet, IconButton, PickRow, TextField } from '../../../src/components/v2';
import { useDoneAccessory } from '../../../src/components/KeyboardDoneAccessory';
import { cleanExaminers, EXAMINERS_MAX, examinersSheetStore } from '../../../src/stores/examinersSheetStore';
import { regloApi } from '../../../src/services/regloApi';
import { V2_TYPE, ab } from '../../../src/theme/v2';

/** Solo dissolvenze, niente layout transition (design-system §15). */
const ENTER = FadeIn.duration(200).reduceMotion(ReduceMotion.Never);
const EXIT = FadeOut.duration(150).reduceMotion(ReduceMotion.Never);
const MAX_SUGGESTIONS = 6;

type Row = { key: number; name: string };

/**
 * REG-640 — gli esaminatori dell'esame: persone ESTERNE (la motorizzazione),
 * quindi nomi liberi e non istruttori. Di solito uno: il foglio parte con una
 * riga e «Aggiungi esaminatore» compare quando quella è compilata.
 *
 * Sotto, «Già usati»: i nomi che l'autoscuola ha già scritto, filtrati su
 * quello che si sta scrivendo. Un tocco riempie la riga in corso (o ne
 * aggiunge una). Form sheet unico, CTA a capsula in fondo; il salvataggio
 * aspetta la risposta del BE (niente optimistic update).
 */
export default function ExamExaminersScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(examinersSheetStore.subscribe, examinersSheetStore.get);
  const { accessoryID, accessory } = useDoneAccessory();

  const nextKey = useRef(0);
  const makeRow = (name: string): Row => ({ key: nextKey.current++, name });
  const [rows, setRows] = useState<Row[]>(() => {
    const start = data?.examiners.length ? data.examiners : [''];
    return start.map((n) => makeRow(n));
  });
  const [focusedKey, setFocusedKey] = useState<number | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const inputs = useRef(new Map<number, TextInput | null>());
  const focusOnMount = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    regloApi
      .getExamExaminerSuggestions()
      .then((names) => { if (!cancelled) setSuggestions(names ?? []); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  useEffect(() => () => { examinersSheetStore.clear(); }, []);

  useEffect(() => {
    if (focusOnMount.current === null) return;
    inputs.current.get(focusOnMount.current)?.focus();
    focusOnMount.current = null;
  }, [rows]);

  const focused = rows.find((r) => r.key === focusedKey) ?? null;
  const shownSuggestions = useMemo(() => {
    const typed = (focused?.name ?? '').trim().toLocaleLowerCase('it');
    const taken = new Set(rows.map((r) => r.name.trim().toLocaleLowerCase('it')));
    return suggestions
      .filter((s) => {
        const key = s.toLocaleLowerCase('it');
        if (taken.has(key)) return false;
        return !typed || key.includes(typed);
      })
      .slice(0, MAX_SUGGESTIONS);
  }, [suggestions, rows, focused]);

  if (!data) return <View style={s.empty} />;

  const last = rows[rows.length - 1];
  const canAdd = rows.length < EXAMINERS_MAX && last.name.trim() !== '';

  const setName = (key: number, name: string) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, name } : r)));

  const removeRow = (key: number) =>
    setRows((prev) => (prev.length === 1 ? [makeRow('')] : prev.filter((r) => r.key !== key)));

  const addRow = (name = '', focus = true) => {
    const row = makeRow(name);
    if (focus) focusOnMount.current = row.key;
    setRows((prev) => [...prev, row]);
  };

  const pickSuggestion = (name: string) => {
    // La riga in corso (o l'ultima se vuota) prende il nome; se no se ne aggiunge una.
    const target = focused ?? (last.name.trim() === '' ? last : null);
    if (target) {
      setName(target.key, name);
      inputs.current.get(target.key)?.blur();
      return;
    }
    if (rows.length < EXAMINERS_MAX) addRow(name, false);
  };

  const confirm = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await data.onConfirm(cleanExaminers(rows.map((r) => r.name)));
      router.back();
    } catch (err) {
      Alert.alert('Errore', err instanceof Error ? err.message : 'Impossibile salvare gli esaminatori.');
      setSaving(false);
    }
  };

  // v2 (fase H): titolo centrato accanto alla X, una riga che spiega, un
  // campo v2 per esaminatore (la X tonda per toglierlo), «Aggiungi
  // esaminatore» bottone secondario, «Già usati» righe da toccare.
  return (
    <FormSheet
      title="Esaminatori"
      onClose={() => { if (!saving) router.back(); }}
      busy={saving}
      testID="exam-examiners-sheet"
      // Il form sheet nativo si alza già sopra la tastiera: con anche l'inset
      // automatico dello scroll, la riga nuova messa a fuoco a tastiera chiusa
      // faceva scorrere tutto fuori vista (righe sopra il foglio, corpo bianco).
      scrollProps={{ automaticallyAdjustKeyboardInsets: false }}
      cta={<Button label={data.ctaTitle} busy={saving} onPress={confirm} testID="exam-examiners-confirm" />}
    >
      <Text style={s.lead}>Chi esamina gli allievi. Di solito uno.</Text>
      {rows.map((row, idx) => (
        <Animated.View key={row.key} entering={ENTER} exiting={EXIT} style={[s.field, idx > 0 && s.fieldGap]}>
          <View style={s.fieldBox}>
            <TextField
              ref={(el) => { inputs.current.set(row.key, el); }}
              label={rows.length > 1 ? `Esaminatore ${idx + 1}` : 'Esaminatore'}
              value={row.name}
              placeholder="Nome e cognome"
              editable={!saving}
              autoCapitalize="words"
              autoCorrect={false}
              returnKeyType="done"
              maxLength={80}
              inputAccessoryViewID={accessoryID}
              onChangeText={(t) => setName(row.key, t)}
              onFocus={() => setFocusedKey(row.key)}
              onBlur={() => setFocusedKey((k) => (k === row.key ? null : k))}
              onSubmitEditing={() => { if (canAdd && row.key === last.key) addRow(); }}
              testID={`exam-examiner-${idx}`}
            />
          </View>
          {(row.name !== '' || rows.length > 1) && !saving ? (
            <IconButton icon="close" size="sm" label={row.name ? `Togli ${row.name}` : 'Togli riga'} onPress={() => removeRow(row.key)} />
          ) : null}
        </Animated.View>
      ))}
      {canAdd && !saving ? (
        <Button label="Aggiungi esaminatore" variant="secondary" size="medium" onPress={() => addRow()} style={s.add} testID="exam-examiners-add" />
      ) : null}

      {shownSuggestions.length > 0 && !saving ? (
        <Animated.View entering={ENTER} exiting={EXIT}>
          <Text style={s.section} accessibilityRole="header">Già usati</Text>
          {shownSuggestions.map((name) => (
            <PickRow
              key={name}
              label={name}
              trailing={<IconButton icon="add" size="sm" label={`Aggiungi ${name}`} onPress={() => pickSuggestion(name)} />}
              onPress={() => pickSuggestion(name)}
            />
          ))}
        </Animated.View>
      ) : null}
      {accessory}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  lead: { ...V2_TYPE.callout, marginBottom: ab(16) },
  field: { flexDirection: 'row', alignItems: 'center', gap: ab(12) },
  fieldGap: { marginTop: ab(12) },
  fieldBox: { flex: 1 },
  add: { marginTop: ab(16) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(32), marginBottom: ab(4) },
});
