import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useQueryClient } from '@tanstack/react-query';
import { Button, FormSheet, Segmented, TextField } from '../../components/v2';
import { useCloseSheet } from '../../components/SheetScaffold';
import { useSession } from '../../context/SessionContext';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { regloApi } from '../../services/regloApi';
import { errorText } from '../../owner/schoolSettings';
import type { StaffRole } from '../../types/regloApi';
import { ab } from '../../theme/v2';

const ROLES: { value: StaffRole; label: string }[] = [
  { value: 'INSTRUCTOR', label: 'Istruttore' },
  { value: 'OWNER', label: 'Titolare' },
  { value: 'INSTRUCTOR_OWNER', label: 'Entrambi' },
];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * «Invita un collaboratore» (titolare, piano titolare/001 fase 7) — l'invito della pagina Utenti del web: ruolo
 * (`Segmented` Istruttore / Titolare / Entrambi) ed email; Reglo manda l'email d'invito, la persona sceglie la sua
 * password. CTA solo con un'email valida. Diverso da «Aggiungi istruttore», che crea subito l'account.
 */
export function StaffInviteSheet() {
  const qc = useQueryClient();
  const { activeCompanyId } = useSession();
  const [role, setRole] = useState<StaffRole>('INSTRUCTOR');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [closing, close] = useCloseSheet();
  const valid = EMAIL.test(email.trim());

  const onSend = async () => {
    setBusy(true);
    try {
      await regloApi.inviteStaff(email.trim(), role);
      await qc.invalidateQueries({ queryKey: queryKeys.companyStaff(activeCompanyId) });
      close();
    } catch (err) {
      Alert.alert('Invito non inviato', errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormSheet
      title="Invita un collaboratore"
      testID="staff-invite"
      busy={busy}
      dirty={!!email.trim() && !closing}
      cta={
        valid || busy ? (
          <Animated.View entering={FadeIn.duration(200).reduceMotion(ReduceMotion.Never)}>
            <Button label="Invia l'invito" onPress={() => void onSend()} busy={busy} testID="staff-invite-send" />
          </Animated.View>
        ) : undefined
      }
    >
      <Segmented options={ROLES} value={role} onChange={setRole} testID="staff-invite-role" />
      <View style={s.field}>
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          testID="staff-invite-email"
        />
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  field: { marginTop: ab(20), marginBottom: ab(8) },
});
