import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Button, FormSheet, IconButton } from '../../components/v2';
import { useCloseSheet } from '../../components/SheetScaffold';
import { useSaveStudentOwner, useStudentOwner } from '../../hooks/queries/useOwnerStudents';
import { errorText } from '../../owner/schoolSettings';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

/**
 * «Crediti guida» di un allievo (titolare, piano titolare/001 fase 3) — «Aggiungi/Togli crediti» della scheda
 * allievo del web. Contatore − / + sul numero da aggiungere o togliere (mezz'ora alla volta se l'autoscuola conta i
 * crediti a tempo), riga grigia col saldo dopo; «Salva» compare solo con un cambio. Server action
 * `adjustAutoscuolaStudentLessonCredits` via `PATCH /students/:id/owner`.
 */
export function StudentCreditsSheet() {
  const { studentId } = useLocalSearchParams<{ studentId: string }>();
  const q = useStudentOwner(studentId);
  const save = useSaveStudentOwner(studentId);
  const [delta, setDelta] = useState(0);
  const [busy, setBusy] = useState(false);
  const [closing, close] = useCloseSheet();

  const minutes = q.data?.credits?.unit === 'minutes';
  const step = minutes ? 30 : 1;
  const available = q.data?.credits?.available ?? 0;
  const after = available + delta;
  const fmt = (n: number) => (minutes ? `${String(Math.round((n / 60) * 2) / 2).replace('.', ',')} h` : String(n));

  const bump = (dir: 1 | -1) => {
    // Non si scende sotto zero: il server rifiuterebbe, quindi non si propone (regola «mai modificare e poi rifiutare»).
    if (dir < 0 && after - step < 0) return;
    Haptics.selectionAsync().catch(() => {});
    setDelta((d) => d + dir * step);
  };

  const onSave = async () => {
    if (!delta) return;
    setBusy(true);
    try {
      await save({ creditsDelta: delta, creditsUnit: minutes ? 'minutes' : 'lessons' });
      close();
    } catch (err) {
      Alert.alert('Non salvato', errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const verb = delta > 0 ? 'Aggiungi' : 'Togli';
  const amount = minutes ? fmt(Math.abs(delta)) : `${Math.abs(delta)} ${Math.abs(delta) === 1 ? 'credito' : 'crediti'}`;

  return (
    <FormSheet
      testID="student-credits"
      busy={busy}
      dirty={delta !== 0 && !closing}
      cta={
        delta !== 0 || busy ? (
          <Animated.View entering={FadeIn.duration(200).reduceMotion(ReduceMotion.Never)}>
            <Button label={`${verb} ${amount}`} onPress={() => void onSave()} busy={busy} disabled={after < 0} testID="student-credits-save" />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">Crediti guida</Text>
      <Text style={s.lead}>{q.data?.credits?.label ? `Ne ha ${q.data.credits.label}.` : ' '}</Text>
      <View style={s.counter}>
        <IconButton icon="remove" onPress={() => bump(-1)} label="Togli" style={after - step < 0 ? s.off : undefined} testID="student-credits-minus" />
        <Text style={s.value} accessibilityLiveRegion="polite">
          {delta > 0 ? `+${fmt(delta)}` : delta < 0 ? `−${fmt(-delta)}` : '0'}
        </Text>
        <IconButton icon="add" onPress={() => bump(1)} label="Aggiungi" testID="student-credits-plus" />
      </View>
      <Text style={s.after}>{delta ? `Dopo il salvataggio: ${fmt(after)}${minutes ? '' : after === 1 ? ' credito' : ' crediti'}` : ' '}</Text>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.meta, marginTop: ab(6) },
  counter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: ab(32), paddingHorizontal: ab(24) },
  value: { fontFamily: V2_FONT.semibold, fontSize: ab(44), lineHeight: ab(52), letterSpacing: -1, color: V2.ink, fontVariant: ['tabular-nums'] },
  off: { opacity: 0.3 },
  after: { ...V2_TYPE.meta, textAlign: 'center', marginTop: ab(16), marginBottom: ab(8) },
});
