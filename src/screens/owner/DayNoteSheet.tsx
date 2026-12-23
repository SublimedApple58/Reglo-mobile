import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useQueryClient } from '@tanstack/react-query';
import { Button, FormSheet, TextField } from '../../components/v2';
import { useCloseSheet } from '../../components/SheetScaffold';
import { dayNoteStore } from '../../stores/cancelledLessonsStore';
import { DAY_NOTE_MAX } from '../../owner/cancelledLessons';
import { errorText } from '../../owner/schoolSettings';
import { regloApi } from '../../services/regloApi';
import { ab } from '../../theme/v2';

const DAYS = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const titleOf = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return `Nota di ${DAYS[date.getDay()]} ${d} ${MONTHS[m - 1]}`;
};

/**
 * «Nota del giorno» (titolare, piano titolare/001 fase 7, REG-632 del web): un'etichetta per la data («Genova quiz»),
 * la vede solo l'ufficio. Un campo e «Salva» (compare solo se il testo cambia); svuotare e salvare la toglie.
 */
export function DayNoteSheet() {
  const qc = useQueryClient();
  const seed = dayNoteStore.get();
  const initial = seed?.text ?? '';
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [closing, close] = useCloseSheet();
  const changed = text.trim() !== initial.trim();

  const onSave = async () => {
    if (!seed) return;
    setBusy(true);
    try {
      await regloApi.saveDayNote(seed.date, text.trim());
      await qc.invalidateQueries({ queryKey: ['agenda-bootstrap'] });
      seed.onSaved();
      close();
    } catch (err) {
      Alert.alert('Non salvata', errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormSheet
      title={seed ? titleOf(seed.date) : 'Nota del giorno'}
      testID="day-note"
      busy={busy}
      dirty={changed && !closing}
      cta={
        changed || busy ? (
          <Animated.View entering={FadeIn.duration(200).reduceMotion(ReduceMotion.Never)}>
            <Button label={text.trim() ? 'Salva' : 'Togli la nota'} onPress={() => void onSave()} busy={busy} testID="day-note-save" />
          </Animated.View>
        ) : undefined
      }
    >
      <View style={s.field}>
        <TextField
          label="Nota"
          value={text}
          onChangeText={setText}
          placeholder="Genova quiz, esami in sede…"
          maxLength={DAY_NOTE_MAX}
          testID="day-note-input"
        />
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  field: { marginTop: ab(8), marginBottom: ab(8) },
});
