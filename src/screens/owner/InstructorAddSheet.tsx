import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useQueryClient } from '@tanstack/react-query';
import { Button, FieldGroup, FormSheet, PasswordReveal, TextField } from '../../components/v2';
import { useCloseSheet } from '../../components/SheetScaffold';
import { regloApi } from '../../services/regloApi';
import { errorText } from '../../owner/schoolSettings';
import { generatePassword, isEmail } from '../../owner/credentials';
import { V2, V2_TYPE, ab } from '../../theme/v2';

/**
 * «Aggiungi istruttore» (titolare, piano titolare/001 fase 3) — come il pannello del web (`CreatePanels.tsx`):
 * nome e cognome, email, password (almeno 6 caratteri, o «Genera una password»). Reglo non manda email: le
 * credenziali le comunica il titolare. «Aggiungi» compare solo a campi validi (quello che il server rifiuterebbe
 * non si propone). `POST /api/autoscuole/company-users` → `createCompanyUser`.
 */
export function InstructorAddSheet() {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [closing, close] = useCloseSheet();

  const typed = !!(name.trim() || email.trim() || password);
  const valid = name.trim().length >= 2 && isEmail(email) && password.length >= 6;

  const onSave = async () => {
    setBusy(true);
    try {
      await regloApi.createCompanyUser({ role: 'INSTRUCTOR', name: name.trim(), email: email.trim().toLowerCase(), password });
      void qc.invalidateQueries({ queryKey: ['instructors'] });
      void qc.invalidateQueries({ queryKey: ['instructors-overview'] });
      close();
    } catch (err) {
      Alert.alert('Istruttore non aggiunto', errorText(err, 'Non è stato possibile aggiungerlo. Riprova.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormSheet
      testID="instructor-add"
      busy={busy}
      dirty={typed && !closing}
      cta={
        valid || busy ? (
          <Animated.View entering={FadeIn.duration(200).reduceMotion(ReduceMotion.Never)}>
            <Button label="Aggiungi istruttore" onPress={() => void onSave()} busy={busy} testID="instructor-add-save" />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">Aggiungi istruttore</Text>
      <Text style={s.lead}>Reglo non invia email: comunica tu email e password all'istruttore.</Text>
      <View style={s.fields}>
        <TextField label="Nome e cognome" value={name} onChangeText={setName} autoCapitalize="words" textContentType="name" testID="instructor-add-name" />
      </View>
      <FieldGroup style={s.group}>
        <TextField
          position="top"
          label="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="emailAddress"
          testID="instructor-add-email"
        />
        <TextField
          position="bottom"
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="newPassword"
          trailing={<PasswordReveal visible={visible} onToggle={() => setVisible((v) => !v)} />}
          testID="instructor-add-password"
        />
      </FieldGroup>
      <Text
        style={s.generate}
        onPress={() => {
          setPassword(generatePassword());
          setVisible(true);
        }}
        suppressHighlighting
        accessibilityRole="button"
        testID="instructor-add-generate"
      >
        Genera una password
      </Text>
      <Text style={s.note}>{password && password.length < 6 ? 'La password deve avere almeno 6 caratteri.' : ' '}</Text>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.meta, marginTop: ab(6) },
  fields: { marginTop: ab(20) },
  group: { marginTop: ab(12) },
  generate: { ...V2_TYPE.meta, color: V2.ink, textDecorationLine: 'underline', marginTop: ab(12), alignSelf: 'flex-start' },
  note: { ...V2_TYPE.meta, marginTop: ab(8), marginBottom: ab(8) },
});
