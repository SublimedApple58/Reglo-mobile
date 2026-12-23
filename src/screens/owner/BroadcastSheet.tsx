import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { Button, FormSheet, Segmented, TextField } from '../../components/v2';
import { useCloseSheet } from '../../components/SheetScaffold';
import { regloApi } from '../../services/regloApi';
import { errorText } from '../../owner/schoolSettings';
import { useBroadcastAudience } from '../../hooks/queries/useOwnerStudents';
import type { BroadcastRole } from '../../types/regloApi';
import { V2_TYPE, ab } from '../../theme/v2';

type Dest = 'all' | BroadcastRole;

const DESTS: { value: Dest; label: string; testID: string }[] = [
  { value: 'all', label: 'Tutti', testID: 'broadcast-dest-all' },
  { value: 'STUDENT', label: 'Allievi', testID: 'broadcast-dest-students' },
  { value: 'INSTRUCTOR', label: 'Istruttori', testID: 'broadcast-dest-instructors' },
  { value: 'OWNER', label: 'Titolari', testID: 'broadcast-dest-owners' },
];

const people = (n: number) => (n === 1 ? '1 persona' : `${n} persone`);

/**
 * «Invia comunicato» (titolare, piano titolare/001 fase 4) — come il `ComunicatoDialog` del web: destinatari
 * (tutti, allievi, istruttori, titolari), titolo (80) e messaggio (300), una notifica push. Sotto i destinatari
 * «Arriva a N persone», dal dry-run precaricato dalla tab Tu (nessuna richiesta al tocco). «Invia» compare solo
 * con titolo e messaggio; prima di inviare l'avviso nativo «Inviare il comunicato a N persone?».
 * `POST /api/autoscuole/broadcast` → `sendBroadcastPush`.
 */
export function BroadcastSheet() {
  const audience = useBroadcastAudience();
  const [dest, setDest] = useState<Dest>('all');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [closing, close] = useCloseSheet();

  const count = audience.data?.[dest] ?? null;
  const typed = !!(title.trim() || body.trim());
  const valid = !!(title.trim() && body.trim()) && count !== 0;

  const send = async () => {
    setBusy(true);
    try {
      const res = await regloApi.sendBroadcast({ title: title.trim(), body: body.trim(), role: dest === 'all' ? null : dest });
      const failed = res?.failed ?? 0;
      Alert.alert(
        'Comunicato inviato',
        failed ? `Arrivato a ${res.sent} su ${res.targeted}: ${failed} non raggiungibili.` : undefined,
      );
      close();
    } catch (err) {
      Alert.alert('Comunicato non inviato', errorText(err, 'Non è stato possibile inviarlo. Riprova.'));
    } finally {
      setBusy(false);
    }
  };

  const onSend = () => {
    const who = count != null ? ` a ${people(count)}` : '';
    Alert.alert(`Inviare il comunicato${who}?`, 'Arriva come notifica sul telefono.', [
      { text: 'Annulla', style: 'cancel' },
      { text: 'Invia', onPress: () => void send() },
    ]);
  };

  return (
    <FormSheet
      testID="broadcast"
      busy={busy}
      dirty={typed && !closing}
      cta={
        valid || busy ? (
          <Animated.View entering={FadeIn.duration(200).reduceMotion(ReduceMotion.Never)}>
            <Button label="Invia comunicato" onPress={onSend} busy={busy} testID="broadcast-send" />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">Invia comunicato</Text>
      <Text style={s.lead}>Una notifica alle persone della tua autoscuola.</Text>
      <View style={s.chips}>
        <Segmented options={DESTS} value={dest} onChange={setDest} testID="broadcast-dest" />
      </View>
      <Text style={s.count}>{count == null ? ' ' : count === 0 ? 'Nessuno da avvisare' : `Arriva a ${people(count)}`}</Text>
      <View style={s.fields}>
        <TextField label="Titolo" value={title} onChangeText={setTitle} maxLength={80} testID="broadcast-title" />
      </View>
      <View style={s.fieldGap}>
        <TextField
          label="Messaggio"
          value={body}
          onChangeText={setBody}
          maxLength={300}
          multiline
          style={s.message}
          testID="broadcast-body"
        />
      </View>
      <Text style={s.note}>{body.length > 240 ? `${300 - body.length} caratteri rimasti` : ' '}</Text>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.meta, marginTop: ab(6) },
  chips: { marginTop: ab(20) },
  count: { ...V2_TYPE.meta, marginTop: ab(10) },
  fields: { marginTop: ab(20) },
  fieldGap: { marginTop: ab(12) },
  message: { minHeight: ab(96), textAlignVertical: 'top' },
  note: { ...V2_TYPE.meta, marginTop: ab(8), marginBottom: ab(8) },
});
