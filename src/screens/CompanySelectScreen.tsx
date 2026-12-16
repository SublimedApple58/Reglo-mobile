import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon3D } from '../components/clay';
import { LoadingDots } from '../components/v2';
import { FadeImage } from '../components/FadeImage';
import { useSession } from '../context/SessionContext';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../theme/v2';
import { VITA_ART } from '../theme/vitaArt';
import { fadeIn, fadeOut } from './firstAccess/FirstAccessStepScreen';
import { OnboardingExit } from './onboarding/OnboardingExit';

/**
 * Scelta dell'autoscuola per chi ne ha più di una e nessuna attiva
 * (`status === 'company_select'`). Design system v2 (piano 004 fase 7): titolo
 * 25/600 a sinistra, righe con il logo in un riquadro 48 raggio 12, nome 16 e
 * chevron grigio, filo fra le righe (come «Messaggi» di Airbnb); tre puntini
 * sulla riga toccata (mai un cambio di etichetta), «Esci» sottolineato in fondo.
 */
export const CompanySelectScreen = () => {
  const { companies, selectCompany, user } = useSession();
  const insets = useSafeAreaInsets();
  const [error, setError] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const firstName = user?.name?.trim().split(/\s+/)[0] ?? '';

  const handleSelect = async (companyId: string) => {
    if (loadingId) return;
    setError(null);
    setLoadingId(companyId);
    try {
      await selectCompany(companyId);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Non siamo riusciti a entrare. Riprova.');
      setLoadingId(null);
    }
  };

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={[s.content, { paddingTop: insets.top + ab(56), paddingBottom: insets.bottom + ab(32) }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={s.title}>Quale autoscuola?</Text>
        <Text style={s.subtitle}>
          {firstName ? `Ciao ${firstName}, sei` : 'Sei'} in più di un&apos;autoscuola. Scegli dove entrare: potrai cambiare
          dal profilo.
        </Text>

        <View style={s.list}>
          {companies.map((company, i) => {
            const busy = loadingId === company.id;
            const dimmed = !!loadingId && !busy;
            return (
              <Pressable
                key={company.id}
                onPress={() => handleSelect(company.id)}
                disabled={!!loadingId}
                style={({ pressed }) => [s.row, i > 0 && s.divided, (pressed || dimmed) && s.dim]}
                accessibilityRole="button"
                accessibilityLabel={company.name}
                testID={`company-${company.id}`}
              >
                <View style={[s.thumb, company.logoUrl ? s.logoTile : null]}>
                  {company.logoUrl ? (
                    <FadeImage source={{ uri: company.logoUrl }} style={s.logo} resizeMode="contain" />
                  ) : (
                    <Icon3D source={VITA_ART.edificio} size={ab(44)} />
                  )}
                </View>
                <Text style={s.name} numberOfLines={2}>
                  {company.name}
                </Text>
                {busy ? (
                  <Animated.View entering={fadeIn} exiting={fadeOut}>
                    <LoadingDots color={V2.ink} />
                  </Animated.View>
                ) : (
                  <Ionicons name="chevron-forward" size={18} color={V2.ink2} />
                )}
              </Pressable>
            );
          })}
        </View>
        {error ? (
          <Animated.Text entering={fadeIn} exiting={fadeOut} style={s.error}>
            {error}
          </Animated.Text>
        ) : null}

        <View style={s.exit}>
          <OnboardingExit />
        </View>
      </ScrollView>
    </View>
  );
};

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  content: { paddingHorizontal: V2_GUTTER },
  title: { ...V2_TYPE.title },
  subtitle: { ...V2_TYPE.callout, marginTop: ab(8) },
  list: { marginTop: ab(24) },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), minHeight: ab(80), paddingVertical: ab(16) },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V2.lineStrong },
  dim: { opacity: 0.55 },
  thumb: {
    width: ab(48),
    height: ab(48),
    borderRadius: ab(12),
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  // Il riquadro grigio solo per il logo (un'immagine vera); l'edificio 3D sta sul fondo (niente box nel box, 16/12/2026).
  logoTile: { backgroundColor: '#F7F7F7' },
  logo: { width: ab(40), height: ab(40) },
  name: { ...V2_TYPE.body, flex: 1 },
  error: { ...V2_TYPE.meta, color: V2.danger, marginTop: ab(16) },
  exit: { marginTop: ab(24) },
});
