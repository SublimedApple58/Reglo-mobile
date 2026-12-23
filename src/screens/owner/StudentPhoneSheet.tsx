import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useLocalSearchParams } from 'expo-router';
import { Button, FormSheet, TextField } from '../../components/v2';
import { useCloseSheet } from '../../components/SheetScaffold';
import { useSaveStudentOwner } from '../../hooks/queries/useOwnerStudents';
import { errorText } from '../../owner/schoolSettings';
import { V2_TYPE, ab } from '../../theme/v2';

/**
 * «Telefono» dell'allievo (titolare, piano titolare/001 fase 3): un campo e «Salva», che compare solo con un numero
 * diverso. Server action `updateStudentPhone` via `PATCH /students/:id/owner` (controlla lei formato e doppioni).
 */
export function StudentPhoneSheet() {
  const { studentId, phone } = useLocalSearchParams<{ studentId: string; phone?: string }>();
  const initial = typeof phone === 'string' ? phone : '';
  const save = useSaveStudentOwner(studentId);
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [closing, close] = useCloseSheet();
  const changed = value.trim() !== initial.trim() && value.replace(/\D/g, '').length >= 6;

  const onSave = async () => {
    setBusy(true);
    try {
      await save({ phone: value.trim() });
      close();
    } catch (err) {
      Alert.alert('Non salvato', errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormSheet
      testID="student-phone"
      busy={busy}
      dirty={value.trim() !== initial.trim() && !closing}
      cta={
        changed || busy ? (
          <Animated.View entering={FadeIn.duration(200).reduceMotion(ReduceMotion.Never)}>
            <Button label="Salva" onPress={() => void onSave()} busy={busy} testID="student-phone-save" />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">Telefono</Text>
      <Text style={s.lead}>Serve per i messaggi WhatsApp e, se accede col cellulare, per entrare nell'app.</Text>
      <View style={s.field}>
        <TextField
          label="Numero di cellulare"
          value={value}
          onChangeText={setValue}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          autoComplete="tel"
          placeholder="+39 333 123 4567"
          testID="student-phone-input"
        />
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.meta, marginTop: ab(6) },
  field: { marginTop: ab(20), marginBottom: ab(8) },
});
