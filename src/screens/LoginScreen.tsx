import React, { useState } from 'react';
import { Keyboard, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
import {
  Button,
  FieldGroup,
  FieldNote,
  FormSheet,
  BackArrow,
  PasswordReveal,
  TextField,
  TextLink,
} from '../components/v2';
import { PhoneField, phoneSubmitValue, usePhoneValue } from '../components/PhoneField';
import { useSession } from '../context/SessionContext';
import { RegloApiError } from '../services/apiClient';
import { V2, V2_GUTTER, V2_HEADER_INSET, V2_TYPE, ab } from '../theme/v2';
import { fadeIn } from './firstAccess/FirstAccessStepScreen';

type LoginScreenProps = {
  /** `sheet` = iOS, form sheet nativo sopra il benvenuto · `page` = Android, pagina spinta. */
  mode?: 'sheet' | 'page';
};

/**
 * «Accedi» in design system v2 (piano 004 fase 7, 14/12/2026), copiato da
 * «Accedi o registrati» di Airbnb: UN campo «Email o telefono» (il prefisso
 * entra alla prima cifra, come il campo unico di Airbnb) e la password nella
 * stessa cornice, «Mostra» dentro il campo, la CTA nera, «Password
 * dimenticata?» sottolineato; sotto «oppure» e l'altra strada a filo: il Primo
 * accesso col numero, per chi è stato iscritto dall'autoscuola.
 *
 * iOS: form sheet v2 sopra il benvenuto. Android: pagina spinta (i form sheet
 * di Android tagliano il fondo).
 */
export const LoginScreen = ({ mode = Platform.OS === 'ios' ? 'sheet' : 'page' }: LoginScreenProps) => {
  const { signIn } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // «Email o telefono»: col numero compare il prefisso (PhoneField).
  const identifier = usePhoneValue();
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const passwordRef = React.useRef<TextInput>(null);
  const ok = identifier.value.text.trim().length > 0 && password.length > 0;

  const handleLogin = async () => {
    if (loading || !ok) return;
    setError(null);
    setLoading(true);
    try {
      await signIn(phoneSubmitValue(identifier.value), password);
    } catch (err) {
      // Allievo creato dall'autoscuola col telefono che non ha ancora fatto il
      // primo accesso: niente errore, lo si porta dove deve andare.
      const code = err instanceof RegloApiError ? (err.payload as { code?: string } | null)?.code : undefined;
      if (code === 'ACTIVATION_REQUIRED') {
        const params = { phone: phoneSubmitValue(identifier.value) };
        router.back();
        router.push({ pathname: '/(auth)/first-access', params });
        return;
      }
      setError(err instanceof Error ? err.message : 'Accesso non riuscito. Riprova.');
    } finally {
      setLoading(false);
    }
  };

  const onForgot = () => {
    Keyboard.dismiss();
    router.push(mode === 'sheet' ? '/(auth)/password-reset-sheet' : '/(auth)/password-reset');
  };
  const onFirstAccess = () => {
    Keyboard.dismiss();
    router.back();
    router.push('/(auth)/first-access');
  };

  const body = (
    <View>
      <FieldGroup>
        <PhoneField
          position="top"
          label="Email o telefono"
          allowEmail
          placeholder="nome@email.it o 333 123 4567"
          value={identifier.value}
          onChange={(v) => {
            identifier.setValue(v);
            if (error) setError(null);
          }}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
          testID="login-identifier"
        />
        <TextField
          ref={passwordRef}
          position="bottom"
          label="Password"
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            if (error) setError(null);
          }}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="password"
          autoComplete="current-password"
          returnKeyType="go"
          onSubmitEditing={handleLogin}
          error={!!error}
          trailing={<PasswordReveal visible={visible} onToggle={() => setVisible((v) => !v)} />}
          testID="login-password"
        />
      </FieldGroup>
      {error ? (
        <Animated.View entering={fadeIn}>
          <FieldNote tone="error" testID="login-error">
            {error}
          </FieldNote>
        </Animated.View>
      ) : null}
      <Button label="Accedi" onPress={handleLogin} busy={loading} disabled={!ok} style={s.cta} testID="login-submit" />
      <TextLink action="Password dimenticata?" size="sm" onPress={onForgot} style={s.forgot} testID="login-forgot" />
      <View style={s.or}>
        <View style={s.orLine} />
        <Text style={s.orText}>oppure</Text>
        <View style={s.orLine} />
      </View>
      <Button label="Primo accesso col numero" variant="outline" onPress={onFirstAccess} testID="login-first-access" />
      <Text style={s.help}>Per chi è stato iscritto dall&apos;autoscuola e non ha ancora una password.</Text>
    </View>
  );

  if (mode === 'sheet') {
    return (
      <FormSheet title="Accedi" testID="login-sheet">
        <StatusBar style="dark" />
        {body}
      </FormSheet>
    );
  }

  // Android: pagina spinta, freccia «indietro» nuda e titolo a sinistra.
  return (
    <View style={[s.page, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <View style={s.bar}>
        <BackArrow onPress={() => router.back()} testID="login-back" />
      </View>
      <ScrollView
        contentContainerStyle={[s.pageContent, { paddingBottom: insets.bottom + ab(24) }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={s.title}>Accedi</Text>
        {body}
      </ScrollView>
    </View>
  );
};

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: V2.bg },
  bar: { height: 58, paddingHorizontal: V2_HEADER_INSET, flexDirection: 'row', alignItems: 'center' },
  pageContent: { paddingHorizontal: V2_GUTTER, paddingTop: ab(8) },
  title: { ...V2_TYPE.title, marginBottom: ab(24) },
  cta: { marginTop: ab(16) },
  forgot: { marginTop: ab(4) },
  or: { flexDirection: 'row', alignItems: 'center', gap: ab(16), marginTop: ab(12), marginBottom: ab(20) },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: V2.lineStrong },
  orText: { ...V2_TYPE.meta, fontSize: ab(12) },
  help: { ...V2_TYPE.meta, fontSize: ab(12), lineHeight: ab(16), textAlign: 'center', marginTop: ab(8) },
});
