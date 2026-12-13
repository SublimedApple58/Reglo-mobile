import { LoadingDots } from '../components/v2/LoadingDots';
import { V2 } from '../theme/v2';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthField } from '../components/AuthField';
import { PhoneField, phoneSubmitValue, usePhoneValue } from '../components/PhoneField';
import { GradientCTABackground, primaryCtaShadow } from '../components/GradientCTA';
import { RegloLogo } from '../components/RegloLogo';
import { useSession } from '../context/SessionContext';
import { RegloApiError } from '../services/apiClient';
import { colors } from '../theme';
import { GlassCloseButton } from '../components/GlassCloseButton';

const NAVY = V2.ink; // #111111
const IVORY = '#F5EFE6';
const NAVY_300 = '#B0B0B0';
const NAVY_400 = '#6A6A6A';

type LoginScreenProps = {
  /** 'inline' = Android B1 full navy screen · 'sheet' = iOS native form sheet */
  mode?: 'inline' | 'sheet';
};

export const LoginScreen = ({ mode = 'inline' }: LoginScreenProps) => {
  const { signIn } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // «Email o telefono»: col numero compare il prefisso (PhoneField).
  const identifier = usePhoneValue();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (loading) return;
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
        if (mode === 'sheet') router.back();
        router.push({ pathname: '/(auth)/first-access', params });
        return;
      }
      setError(err instanceof Error ? err.message : 'Login non riuscito');
    } finally {
      setLoading(false);
    }
  };

  const onForgot = () =>
    router.push(mode === 'sheet' ? '/(auth)/password-reset-sheet' : '/(auth)/password-reset');

  const dark = false;

  const fields = (
    <>
      <PhoneField
        label="Email o telefono"
        variant="auth"
        dark={dark}
        allowEmail
        placeholder="nome@email.it o 333 123 4567"
        value={identifier.value}
        onChange={identifier.setValue}
        testID="login-identifier"
      />
      <AuthField
        label="Password"
        dark={dark}
        password
        placeholder="••••••••"
        value={password}
        onChangeText={setPassword}
      />
      <Pressable onPress={onForgot} hitSlop={8} style={styles.forgotWrap}>
        <Text style={[styles.forgot, { color: dark ? NAVY_300 : NAVY }]}>Password dimenticata?</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </>
  );

  // ── iOS native form sheet ──
  if (mode === 'sheet') {
    return (
      <View style={styles.sheetRoot}>
        <StatusBar style="dark" />
        <View style={styles.sheetTopBar}>
          <GlassCloseButton onPress={() => router.back()}>
            <Pressable onPress={() => router.back()} hitSlop={8} style={styles.close}>
              <Ionicons name="close" size={20} color={NAVY_400} />
            </Pressable>
          </GlassCloseButton>
        </View>
        <Text style={styles.sheetTitle}>Accedi</Text>
        <Text style={styles.sheetSub}>Bentornato 👋</Text>
        {fields}
        <CtaButton label="Accedi" tone="black" loading={loading} onPress={handleLogin} />
      </View>
    );
  }

  // ── Android B1 — full navy inline ──
  return (
    <View style={[styles.inlineRoot, { paddingTop: insets.top + 56, paddingBottom: insets.bottom + 20 }]}>
      <StatusBar style="dark" />
      <View style={styles.halo} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.brand}>
          <RegloLogo size={56} tone="black" />
          <View>
            <Text style={styles.brandTitle}>Bentornato</Text>
            <Text style={styles.brandSub}>Accedi alla tua autoscuola</Text>
          </View>
        </View>

        <View style={{ marginTop: 16 }}>{fields}</View>
        <CtaButton label="Accedi" tone="black" loading={loading} onPress={handleLogin} />

        <View style={styles.firstAccessRow}>
          <Text style={styles.footerText}>L&apos;autoscuola ti ha già iscritto?</Text>
          <Text style={styles.footerLink} onPress={() => router.push('/(auth)/first-access')}>
            Primo accesso
          </Text>
        </View>
        <View style={styles.footer}>
          <Text style={styles.footerText}>Sei un allievo?</Text>
          <Text style={styles.footerLink} onPress={() => router.push('/(auth)/signup')}>
            Registrati
          </Text>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
};

const CtaButton = ({
  label,
  tone,
  loading,
  onPress,
}: {
  label: string;
  tone: 'black' | 'ivory';
  loading: boolean;
  onPress: () => void;
}) => (
  <Pressable
    onPress={loading ? undefined : onPress}
    style={({ pressed }) => [
      styles.cta,
      tone === 'black' ? styles.ctaBlack : styles.ctaIvory,
      pressed && styles.ctaPressed,
    ]}
  >
    {tone === 'black' && <GradientCTABackground radius={15} />}
    {loading ? (
      <LoadingDots color={tone === 'black' ? '#FFFFFF' : NAVY} />
    ) : (
      <Text style={[styles.ctaText, { color: tone === 'black' ? '#FFFFFF' : NAVY }]}>{label}</Text>
    )}
  </Pressable>
);

const styles = StyleSheet.create({
  // sheet (iOS) — plain root, the native form sheet provides the rounded chrome.
  sheetRoot: { backgroundColor: '#FFFFFF', paddingTop: 16, paddingHorizontal: 24, paddingBottom: 32 },
  sheetTopBar: { flexDirection: 'row', justifyContent: 'flex-end', marginRight: -4, marginBottom: -2 },
  close: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.navy[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitle: { fontSize: 21, fontWeight: '600', color: NAVY, letterSpacing: -0.2 },
  sheetSub: { fontSize: 13.5, fontWeight: '400', color: NAVY_400, marginTop: 2 },

  // inline (Android)
  inlineRoot: { flex: 1, backgroundColor: '#FFFFFF', paddingHorizontal: 28 },
  halo: {
    position: 'absolute',
    top: 20,
    alignSelf: 'center',
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: NAVY,
    opacity: 0.04,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  brandTitle: { fontSize: 27, fontWeight: '600', letterSpacing: -0.4, color: '#1F1F1F' },
  brandSub: { fontSize: 14.5, fontWeight: '400', color: '#8E8E8E', marginTop: 4 },

  // shared
  forgotWrap: { alignSelf: 'flex-end', marginTop: 11 },
  forgot: { fontSize: 13, fontWeight: '600' },
  error: { fontSize: 14, fontWeight: '500', color: colors.destructive, marginTop: 12, textAlign: 'center' },
  cta: {
    height: 54,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  ctaBlack: {
    ...primaryCtaShadow,
  },
  ctaIvory: {
    backgroundColor: IVORY,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 5,
  },
  ctaPressed: { transform: [{ scale: 0.985 }], opacity: 0.92 },
  ctaText: { fontSize: 16, fontWeight: '600' },
  footer: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 14 },
  firstAccessRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 'auto' },
  footerText: { fontSize: 14, color: NAVY_400 },
  footerLink: { fontSize: 14, fontWeight: '600', color: NAVY },
});
