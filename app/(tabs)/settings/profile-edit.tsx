import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FormSheet } from '../../../src/components/SheetScaffold';
import { ClayButton, ClayField } from '../../../src/components/clay';
import { CLAY_DANGER } from '../../../src/components/ClayAccountParts';
import { useSession } from '../../../src/context/SessionContext';
import { regloApi } from '../../../src/services/regloApi';

/**
 * REG-966 — i contatti del Profilo allievo, uno alla volta in un form sheet
 * piccolo con «Salva» (spento finché non cambi niente):
 *   - `?campo=cellulare` (sempre);
 *   - `?campo=nome`: nome e cognome, solo a modulo Gestionale spento (acceso,
 *     il nome viene dall'anagrafica e il server rifiuta il cambio).
 * Foto e avvisi WhatsApp stanno nella pagina del Profilo.
 */
export default function ProfileEditScreen() {
  const router = useRouter();
  const { campo } = useLocalSearchParams<{ campo?: string }>();
  const isName = campo === 'nome';
  const { user, refreshMe } = useSession();

  const split = (() => {
    if (user?.firstName || user?.lastName) return { first: user?.firstName ?? '', last: user?.lastName ?? '' };
    const words = (user?.name ?? '').trim().split(/\s+/).filter(Boolean);
    return { first: words.slice(0, 1).join(' '), last: words.slice(1).join(' ') };
  })();

  const [first, setFirst] = useState(split.first);
  const [last, setLast] = useState(split.last);
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = isName
    ? first.trim() !== split.first.trim() || last.trim() !== split.last.trim()
    : phone.trim() !== (user?.phone ?? '').trim();

  const handleSave = async () => {
    if (isName && (!first.trim() || !last.trim())) {
      setError('Scrivi nome e cognome.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await regloApi.updateProfile(
        isName ? { firstName: first.trim(), lastName: last.trim() } : { phone: phone.trim() },
      );
      await refreshMe();
      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Non siamo riusciti a salvare. Riprova.');
      setSaving(false);
    }
  };

  return (
    <FormSheet
      title={isName ? 'Nome' : 'Cellulare'}
      busy={saving}
      dirty={dirty && !saving}
      testID="profile-edit-sheet"
      cta={<ClayButton title="Salva" onPress={handleSave} loading={saving} disabled={!dirty} testID="profile-edit-save" />}
    >
      <View style={s.body}>
        {isName ? (
          <>
            <ClayField
              label="Nome"
              placeholder="Nome"
              value={first}
              onChangeText={(t) => {
                setFirst(t);
                setError(null);
              }}
              autoComplete="given-name"
              textContentType="givenName"
              testID="profile-edit-first-name"
            />
            <ClayField
              label="Cognome"
              placeholder="Cognome"
              value={last}
              onChangeText={(t) => {
                setLast(t);
                setError(null);
              }}
              autoComplete="family-name"
              textContentType="familyName"
              testID="profile-edit-last-name"
            />
          </>
        ) : (
          <ClayField
            label="Numero di cellulare"
            placeholder="+39 333 000 0000"
            value={phone}
            onChangeText={(t) => {
              setPhone(t);
              setError(null);
            }}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            testID="profile-edit-phone"
          />
        )}
        {error ? <Text style={s.error}>{error}</Text> : null}
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  body: { gap: 18 },
  error: { fontSize: 14, lineHeight: 20, color: CLAY_DANGER, paddingHorizontal: 4 },
});
