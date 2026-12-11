import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FormSheet } from '../../../src/components/SheetScaffold';
import { ClayButton, ClayField, ClayList, ClayListRow } from '../../../src/components/clay';
import { ProfilePhotoEditor } from '../../../src/components/ProfilePhotoEditor';
import { CLAY_DANGER } from '../../../src/components/ClayAccountParts';
import { WhatsAppAlertsRow } from '../../../src/components/WhatsAppAlertsRow';
import { useSession } from '../../../src/context/SessionContext';
import { regloApi } from '../../../src/services/regloApi';
import { useProfileRoutes } from '../../../src/components/StudentProfileParts';

/**
 * «Modifica profilo» allievo — REG-966: il form sheet unico (FORM_SHEET +
 * FormSheet), come quello di istruttore e titolare (`more/profile-edit`), più
 * la firma. «Salva» è spento finché non cambi nome o telefono; la foto e gli
 * avvisi WhatsApp si salvano da soli (hanno il loro caricamento).
 */
export default function ProfileEditScreen() {
  const router = useRouter();
  const { user, refreshMe } = useSession();
  const routes = useProfileRoutes();

  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = name.trim() !== (user?.name ?? '').trim() || phone.trim() !== (user?.phone ?? '').trim();

  const handleSave = async () => {
    const trimmed = name.trim();
    if (trimmed.length < 3) {
      setError('Il nome è troppo corto');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await regloApi.updateProfile({ name: trimmed, phone: phone.trim() });
      await refreshMe();
      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Non siamo riusciti a salvare. Riprova.');
      setSaving(false);
    }
  };

  return (
    <FormSheet
      title="Modifica profilo"
      subtitle={user?.email ?? undefined}
      busy={saving}
      dirty={dirty && !saving}
      testID="profile-edit-sheet"
      cta={
        <ClayButton
          title="Salva"
          onPress={handleSave}
          loading={saving}
          disabled={!dirty}
          testID="profile-edit-save"
        />
      }
    >
      <View style={s.body}>
        <ProfilePhotoEditor />
        <ClayField
          label="Nome completo"
          placeholder="Nome e cognome"
          value={name}
          onChangeText={(t) => { setName(t); setError(null); }}
          autoComplete="name"
          textContentType="name"
          testID="profile-edit-name"
        />
        <ClayField
          label="Numero di cellulare"
          placeholder="Cellulare"
          value={phone}
          onChangeText={(t) => { setPhone(t); setError(null); }}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          testID="profile-edit-phone"
        />
        {error ? <Text style={s.error}>{error}</Text> : null}
        <ClayList>
          <ClayListRow
            leading={
              user?.signatureUrl ? (
                <Image source={{ uri: user.signatureUrl }} style={s.signature} resizeMode="contain" />
              ) : undefined
            }
            title="Firma"
            subtitle={user?.signatureUrl ? 'Tocca per rifarla' : 'Apponi la tua firma con il dito'}
            onPress={() => router.push(routes.signature as never)}
            testID="profile-edit-signature"
          />
        </ClayList>
        <WhatsAppAlertsRow />
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  body: { gap: 18 },
  signature: { width: 48, height: 28 },
  error: { fontSize: 14, lineHeight: 20, color: CLAY_DANGER, paddingHorizontal: 4 },
});
