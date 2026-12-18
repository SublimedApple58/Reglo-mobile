import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { Button, FormSheet, TextField } from '../../../src/components/v2';
import { useCloseSheet } from '../../../src/components/SheetScaffold';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { useSession } from '../../../src/context/SessionContext';
import { regloApi } from '../../../src/services/regloApi';

/**
 * REG-966 — i contatti del Profilo allievo, uno alla volta in un form sheet
 * piccolo con «Salva» (spento finché non cambi niente):
 *   - `?campo=cellulare` (sempre);
 *   - `?campo=nome`: nome e cognome, solo a modulo Gestionale spento (acceso,
 *     il nome viene dall'anagrafica e il server rifiuta il cambio).
 * Foto e avvisi WhatsApp stanno nella pagina del Profilo.
 * v2 (12/12/2026): titolo a sinistra, campi di Airbnb (`TextField`),
 * «Salva» compare alla prima modifica (mai grigio spento).
 */
export default function ProfileEditScreen() {
  const [closing, close] = useCloseSheet();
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
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Non siamo riusciti a salvare. Riprova.');
      setSaving(false);
    }
  };

  return (
    <FormSheet
      busy={saving}
      dirty={dirty && !closing}
      testID="profile-edit-sheet"
      cta={
        dirty || saving ? (
          <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}>
            <Button label="Salva" onPress={handleSave} busy={saving} testID="profile-edit-save" />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">{isName ? 'Nome' : 'Cellulare'}</Text>
      <View style={s.body}>
        {isName ? (
          <>
            <TextField
              label="Nome"
              value={first}
              onChangeText={(t) => {
                setFirst(t);
                setError(null);
              }}
              autoComplete="given-name"
              textContentType="givenName"
              testID="profile-edit-first-name"
            />
            <TextField
              label="Cognome"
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
          <TextField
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
  title: { ...V2_TYPE.title },
  body: { gap: ab(12), marginTop: ab(24) },
  error: { ...V2_TYPE.meta, color: V2.danger },
});
