import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, LineIcon, PressableScale, type LineIconName } from '../components/v2';
import { V2_FONT } from '../theme/fonts';
import { V2, V2_CTA_HEIGHT, V2_CTA_RADIUS, V2_GUTTER, V2_PRESS_SCALE, V2_TYPE } from '../theme/v2';

/**
 * Benvenuto (piano 004, fix del 14/12/2026 dopo il giro di Tiziano): copia
 * 1:1 del primo avvio di Airbnb, che NON ha un carosello: al primo avvio
 * mostra «Log in or sign up» (riferimento in /tmp/hiro-anteprime/004-fix/airbnb-ref).
 * Struttura di quel foglio, qui a pagina intera (non c'è niente da chiudere):
 * - barra alta 60 col titolo al centro 16/600 e il filo sotto;
 * - riga d'aiuto 14 sopra la CTA;
 * - UNA CTA nel colore di brand (Airbnb: il rosa di «Continue»; qui il lime
 *   `Button variant="brand"`, testo verde scuro: il lime non tocca il nero);
 * - «oppure» fra due fili;
 * - le altre strade come bottoni a contorno con l'icona a linea a sinistra e
 *   l'etichetta al centro («Continue with email», …).
 * Il lime compare solo lì, come il rosa di Airbnb in quella schermata.
 * Funzioni: «Inizia» → registrazione col codice; «Accedi» → foglio Accedi
 * (pagina su Android); «Primo accesso col numero» → primo accesso (prima stava
 * solo dentro i passi: ora è a un tocco, come le strade alternative di Airbnb).
 */
export const AuthWelcomeScreen = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <View style={s.bar}>
        <Text style={s.barTitle} accessibilityRole="header">
          Accedi o registrati
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={[s.content, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}
        testID="welcome-page"
      >
        <Text style={s.title}>Ti diamo il benvenuto su Reglo</Text>
        <Text style={s.lead}>Dalla prima guida alla patente: guide, documenti e percorso, tutto qui.</Text>

        <Text style={s.hint}>Per registrarti ti serve il codice di 6 caratteri che ti dà la tua autoscuola.</Text>
        <Button label="Inizia" variant="brand" onPress={() => router.push('/(auth)/signup')} testID="welcome-signup" />

        <View style={s.or}>
          <View style={s.orLine} />
          <Text style={s.orText}>oppure</Text>
          <View style={s.orLine} />
        </View>

        <View style={s.options}>
          <OptionButton
            icon="mail"
            label="Accedi con email o telefono"
            onPress={() => router.push('/(auth)/login-sheet')}
            testID="welcome-login"
          />
          <OptionButton
            icon="phone"
            label="Primo accesso col numero"
            onPress={() => router.push('/(auth)/first-access')}
            testID="welcome-first-access"
          />
        </View>
        <Text style={s.help}>
          Il primo accesso è per chi è stato iscritto dall&apos;autoscuola e non ha ancora una password.
        </Text>
      </ScrollView>
    </View>
  );
};

/** Bottone a contorno di Airbnb: bordo #222 da 1, icona a 16 dal bordo, etichetta al centro 16/600. */
function OptionButton({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: LineIconName;
  label: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <PressableScale
      scale={V2_PRESS_SCALE.cta}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={s.option}
      testID={testID}
    >
      <View style={s.optionIcon}>
        <LineIcon name={icon} size={22} />
      </View>
      <Text style={s.optionText}>{label}</Text>
    </PressableScale>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  bar: {
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: V2.line,
  },
  barTitle: { fontFamily: V2_FONT.semibold, fontSize: 16, color: V2.ink, letterSpacing: -0.2 },
  content: { paddingHorizontal: V2_GUTTER, paddingTop: 32 },
  title: { fontFamily: V2_FONT.semibold, fontSize: 22, lineHeight: 26, color: V2.ink, letterSpacing: -0.4 },
  lead: { ...V2_TYPE.callout, marginTop: 8 },
  hint: { fontFamily: V2_FONT.regular, fontSize: 14, lineHeight: 18, color: V2.ink, marginTop: 28, marginBottom: 16 },
  or: { flexDirection: 'row', alignItems: 'center', gap: 16, marginVertical: 28 },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: V2.lineStrong },
  orText: { fontFamily: V2_FONT.semibold, fontSize: 12, color: V2.ink2 },
  options: { gap: 16 },
  option: {
    height: V2_CTA_HEIGHT,
    borderRadius: V2_CTA_RADIUS,
    borderWidth: 1,
    borderColor: V2.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 52,
  },
  optionIcon: { position: 'absolute', left: 16 },
  optionText: { fontFamily: V2_FONT.semibold, fontSize: 16, color: V2.ink, letterSpacing: -0.2 },
  help: { fontFamily: V2_FONT.regular, fontSize: 12, lineHeight: 16, color: V2.ink2, marginTop: 12 },
});
