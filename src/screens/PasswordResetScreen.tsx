import React, { useCallback, useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
import {
  Button,
  FieldGroup,
  FieldNote,
  FormSheet,
  IconButton,
  PasswordReveal,
  TextField,
  TextLink,
} from '../components/v2';
import { CodeBoxes } from '../components/CodeBoxes';
import { PhoneField, phoneIsEmail, phoneSubmitValue, usePhoneValue } from '../components/PhoneField';
import { ToastNotice, ToastTone } from '../components/ToastNotice';
import { useSession } from '../context/SessionContext';
import { regloApi } from '../services/regloApi';
import { RegloApiError } from '../services/apiClient';
import { notificationAsync, NotificationFeedbackType } from '../utils/haptics';
import { V2, V2_GUTTER, V2_HEADER_INSET, V2_TYPE, ab } from '../theme/v2';
import { fadeIn } from './firstAccess/FirstAccessStepScreen';

const RESEND_SECONDS = 60;

type Step = 'email' | 'code' | 'password';

type PasswordResetScreenProps = {
  /** `sheet` = iOS, form sheet nativo sopra «Accedi» · `page` = Android, pagina spinta. */
  mode?: 'sheet' | 'page';
};

const STEP_COPY: Record<Step, { title: string; sub: (email: string) => string }> = {
  email: {
    title: 'Password dimenticata',
    sub: () => 'Scrivi la tua email o il tuo numero: ti mandiamo un codice di 6 cifre via email.',
  },
  code: {
    title: 'Controlla l’email',
    // Con il telefono il codice parte all'email dell'account, che qui non si conosce.
    sub: (email) =>
      email.includes('@')
        ? `Scrivi il codice che abbiamo mandato a ${email}.`
        : "Scrivi il codice che abbiamo mandato all'email del tuo account.",
  },
  password: {
    title: 'Nuova password',
    sub: () => 'Almeno 6 caratteri. Poi entri subito.',
  },
};

/**
 * «Password dimenticata» in design system v2 (piano 004 fase 7): tre passi
 * nello stesso foglio (iOS) o nella stessa pagina (Android) — email o
 * telefono, codice di 6 cifre a caselle come «Conferma il numero» di Airbnb,
 * nuova password due volte nella stessa cornice. Logica invariata.
 */
export const PasswordResetScreen = ({ mode = Platform.OS === 'ios' ? 'sheet' : 'page' }: PasswordResetScreenProps) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { applyAuthPayload } = useSession();

  const [step, setStep] = useState<Step>('email');
  // Campo «Email o telefono» (PhoneField); `email` è il valore inviato (email o E.164).
  const identifier = usePhoneValue();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeFocused, setCodeFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null);
  const [cooldown, setCooldown] = useState(0);

  // Resend cooldown countdown.
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => setCooldown((c) => (c <= 1 ? 0 : c - 1)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  const close = () => router.back();

  const goToStep = (next: Step) => {
    setError(null);
    setStep(next);
  };

  const back = () => {
    if (step === 'password') return goToStep('code');
    if (step === 'code') return goToStep('email');
    close();
  };

  // ── Step 1: request the code ──
  const onRequest = useCallback(async () => {
    if (loading) return;
    const submitted = phoneSubmitValue(identifier.value);
    const trimmed = phoneIsEmail(identifier.value) ? submitted.toLowerCase() : submitted;
    // Email, oppure il telefono di chi è stato iscritto dall'autoscuola.
    if (!trimmed || (!trimmed.includes('@') && trimmed.replace(/\D/g, '').length < 8)) {
      setError('Inserisci la tua email o il tuo numero di telefono.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await regloApi.passwordResetRequest({ email: trimmed });
      setEmail(trimmed);
      setCooldown(RESEND_SECONDS);
      setToast({ text: 'Se l’email è registrata, ti abbiamo inviato un codice.', tone: 'info' });
      goToStep('code');
    } catch (err) {
      setError('Qualcosa è andato storto. Riprova.');
    } finally {
      setLoading(false);
    }
  }, [identifier.value, loading]);

  // Resend without leaving the code step.
  const onResend = useCallback(async () => {
    if (cooldown > 0) return;
    try {
      await regloApi.passwordResetRequest({ email: email.trim().toLowerCase() });
      setCooldown(RESEND_SECONDS);
      setToast({ text: 'Codice inviato di nuovo.', tone: 'info' });
    } catch {
      setToast({ text: 'Impossibile inviare il codice. Riprova.', tone: 'danger' });
    }
  }, [cooldown, email]);

  // ── Step 2: verify the code ──
  const onVerify = useCallback(async () => {
    if (loading) return;
    if (code.trim().length !== 6) {
      setError('Inserisci il codice a 6 cifre.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await regloApi.passwordResetVerify({ email: email.trim().toLowerCase(), code: code.trim() });
      goToStep('password');
    } catch (err) {
      setError(err instanceof RegloApiError ? err.message : 'Codice non valido o scaduto.');
    } finally {
      setLoading(false);
    }
  }, [code, email, loading]);

  // ── Step 3: set the new password ──
  const onConfirm = useCallback(async () => {
    if (loading) return;
    if (password.length < 6) {
      setError('La password deve avere almeno 6 caratteri.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Le password non coincidono.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const result = await regloApi.passwordResetConfirm({
        email: email.trim().toLowerCase(),
        code: code.trim(),
        password,
        confirmPassword,
      });
      await notificationAsync(NotificationFeedbackType.Success);
      if (result.autoLogin) {
        // Establishing the session flips the root status → the layout routes
        // into the app automatically (same path as signIn).
        await applyAuthPayload(result.payload);
      } else {
        setToast({ text: 'Password aggiornata. Accedi con le nuove credenziali.', tone: 'success' });
        setTimeout(() => router.replace('/(auth)/login'), 1200);
      }
    } catch (err) {
      setError(err instanceof RegloApiError ? err.message : 'Impossibile reimpostare la password.');
    } finally {
      setLoading(false);
    }
  }, [applyAuthPayload, code, confirmPassword, email, loading, password, router]);

  const primaryAction = step === 'email' ? onRequest : step === 'code' ? onVerify : onConfirm;
  const primaryLabel = step === 'email' ? 'Invia codice' : step === 'code' ? 'Verifica' : 'Reimposta password';

  const copy = STEP_COPY[step];

  const body = (
    <View>
      <Text style={s.sub}>{copy.sub(email)}</Text>
      {step === 'email' ? (
        <PhoneField
          label="Email o telefono"
          allowEmail
          placeholder="nome@email.it o 333 123 4567"
          value={identifier.value}
          onChange={(v) => {
            identifier.setValue(v);
            if (error) setError(null);
          }}
          returnKeyType="done"
          onSubmitEditing={onRequest}
          autoFocus
          testID="reset-identifier"
        />
      ) : null}

      {step === 'code' ? (
        <View>
          <CodeBoxes
            value={code}
            onChange={(v) => {
              setCode(v);
              if (error) setError(null);
            }}
            length={6}
            numeric
            focused={codeFocused}
            onFocusChange={setCodeFocused}
            onSubmit={onVerify}
            accessibilityLabel="Codice ricevuto per email"
            testID="reset-code"
          />
          <TextLink
            text={cooldown > 0 ? undefined : 'Non è arrivato?'}
            action={cooldown > 0 ? `Invia di nuovo tra ${cooldown} s` : 'Invia di nuovo'}
            size="sm"
            align="left"
            disabled={cooldown > 0}
            onPress={onResend}
            style={s.resend}
            testID="reset-resend"
          />
        </View>
      ) : null}

      {step === 'password' ? (
        <FieldGroup>
          <TextField
            position="top"
            label="Nuova password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!visible}
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="newPassword"
            autoComplete="new-password"
            autoFocus
            trailing={<PasswordReveal visible={visible} onToggle={() => setVisible((v) => !v)} />}
            testID="reset-password"
          />
          <TextField
            position="bottom"
            label="Conferma password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!visible}
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="newPassword"
            autoComplete="new-password"
            returnKeyType="done"
            onSubmitEditing={onConfirm}
            testID="reset-password-confirm"
          />
        </FieldGroup>
      ) : null}

      {error ? (
        <Animated.View entering={fadeIn}>
          <FieldNote tone="error" testID="reset-error">
            {error}
          </FieldNote>
        </Animated.View>
      ) : null}

      <Button label={primaryLabel} onPress={primaryAction} busy={loading} style={s.cta} testID="reset-submit" />
    </View>
  );

  if (mode === 'sheet') {
    return (
      <FormSheet
        title={copy.title}
        // Dal secondo passo si torna indietro dentro il foglio; la X chiude tutto.
        leading={
          step === 'email' ? undefined : (
            <IconButton icon="chevron-back" label="Indietro" onPress={back} testID="reset-back" />
          )
        }
        busy={loading}
        contentKey={step}
        testID="reset-sheet"
      >
        <StatusBar style="dark" />
        {body}
        <ToastNotice message={toast?.text ?? null} tone={toast?.tone} onHide={() => setToast(null)} />
      </FormSheet>
    );
  }

  return (
    <View style={[s.page, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <View style={s.bar}>
        <IconButton icon="chevron-back" label="Indietro" onPress={back} testID="reset-back" />
      </View>
      <ScrollView
        contentContainerStyle={[s.pageContent, { paddingBottom: insets.bottom + ab(24) }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={s.title}>{copy.title}</Text>
        {body}
      </ScrollView>
      <ToastNotice message={toast?.text ?? null} tone={toast?.tone} onHide={() => setToast(null)} />
    </View>
  );
};

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: V2.bg },
  bar: { height: 58, paddingHorizontal: V2_HEADER_INSET, flexDirection: 'row', alignItems: 'center' },
  pageContent: { paddingHorizontal: V2_GUTTER, paddingTop: ab(8) },
  title: { ...V2_TYPE.title, marginBottom: ab(8) },
  sub: { ...V2_TYPE.callout, marginBottom: ab(20) },
  resend: { marginTop: ab(8) },
  cta: { marginTop: ab(20) },
});
