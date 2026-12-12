import React, { useCallback, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Bone, Button, IconButton, PushPage, SkeletonPulse } from '../components/v2';
import { SEDE_COVER_FALLBACK } from '../theme/vitaArt';
import { V2, V2_RADIUS, V2_TYPE, ab } from '../theme/v2';
import { MORALE_ART } from '../theme/moraleArt';
import { regloApi } from '../services/regloApi';
import { useSession } from '../context/SessionContext';
import { useLocations } from '../hooks/queries/useLocations';
import { queryKeys } from '../hooks/queries/queryKeys';
import { locationFormStore } from '../stores/locationFormStore';
import type { AutoscuolaLocation, CreateLocationInput } from '../types/regloApi';
import { FadeImage } from '../components/FadeImage';

const toNumber = (value: number | string | null | undefined): number | null => {
  if (value == null) return null;
  if (typeof value === 'number') return value;
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? n : null;
};

/** Apre il luogo in Google Maps (sede e foglio del luogo). */
export const openLocationInMaps = (loc: AutoscuolaLocation) => {
  const lat = toNumber(loc.latitude);
  const lng = toNumber(loc.longitude);
  if (lat == null || lng == null) return;
  const placeIdParam = loc.placeId ? `&query_place_id=${loc.placeId}` : '';
  Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}${placeIdParam}`).catch(() => null);
};
export const locationHasMaps = (loc: AutoscuolaLocation) =>
  !!loc.isPrecise && toNumber(loc.latitude) != null && toNumber(loc.longitude) != null;

/**
 * Luoghi guida — v2 (12/12/2026), pagina spinta (`PushPage`): indietro e «+»
 * tondi grigi, titolo a sinistra. La sede come la foto di un annuncio Airbnb
 * (foto piatta raggio 20, nome e indirizzo sotto, «Apri in Maps» secondario),
 * poi «Altri luoghi» come righe con la freccia: la riga intera apre il foglio
 * del luogo, dove ora stanno anche «Apri in Maps» ed «Elimina luogo» (il
 * vecchio «⋯» per riga è stato tolto, §4.1).
 */
export const LocationsScreen = () => {
  const router = useRouter();
  const { activeCompanyId } = useSession();
  const queryClient = useQueryClient();
  const { data: locations = [], isLoading } = useLocations();

  const invalidate = useCallback(
    () => queryClient.invalidateQueries({ queryKey: queryKeys.locations(activeCompanyId) }),
    [queryClient, activeCompanyId],
  );

  const openForm = useCallback(
    (initial: AutoscuolaLocation | null) => {
      locationFormStore.set({
        initial,
        onSubmit: async (values: CreateLocationInput) => {
          if (initial) await regloApi.updateLocation(initial.id, values);
          else await regloApi.createLocation(values);
          await invalidate();
        },
        onDelete: initial
          ? async () => {
              await regloApi.deleteLocation(initial.id);
              await invalidate();
            }
          : undefined,
      });
      router.push('/(tabs)/more/location-form');
    },
    [router, invalidate],
  );

  const [coverFailed, setCoverFailed] = useState(false);
  const sede = locations.find((l) => l.isDefault) ?? null;
  const customs = locations.filter((l) => !l.isDefault);

  return (
    <PushPage
      title="Luoghi guida"
      lead="Da dove partono le tue guide."
      right={<IconButton icon="add" onPress={() => openForm(null)} label="Aggiungi luogo" testID="locations-add" />}
      testID="locations"
    >
      <Text style={styles.section}>Sede principale</Text>
      {isLoading ? (
        <SkeletonPulse>
          <Bone w="100%" h={ab(180)} r={V2_RADIUS} />
          <Bone w="50%" h={16} style={{ marginTop: ab(12) }} />
          <Bone w="70%" h={14} style={{ marginTop: 8 }} />
        </SkeletonPulse>
      ) : (
        <View testID="locations-sede">
          <View style={styles.cover}>
            <FadeImage
              source={sede?.coverPhotoUrl && !coverFailed ? { uri: sede.coverPhotoUrl } : SEDE_COVER_FALLBACK}
              onError={() => setCoverFailed(true)}
              style={StyleSheet.absoluteFill}
            />
          </View>
          <Text style={styles.sedeName} numberOfLines={1}>{sede?.name ?? "Sede dell'autoscuola"}</Text>
          <Text style={styles.sedeSub} numberOfLines={2}>
            {sede?.address || (sede?.isPrecise ? 'Posizione sulla mappa' : 'Posizione generica')}
          </Text>
          {sede && locationHasMaps(sede) ? (
            <Button label="Apri in Maps" variant="secondary" size="medium" onPress={() => openLocationInMaps(sede)} style={styles.maps} />
          ) : null}
          <Text style={styles.foot}>
            La sede e la sua foto le cambia il titolare dalla web app. È il luogo di default di ogni guida.
          </Text>
        </View>
      )}

      <Text style={[styles.section, styles.gap]}>Altri luoghi</Text>
      {isLoading ? (
        <SkeletonPulse>
          {[0, 1].map((i) => (
            <View key={i} style={styles.skRow}>
              <Bone w="45%" h={16} />
              <Bone w="70%" h={14} style={{ marginTop: 8 }} />
            </View>
          ))}
        </SkeletonPulse>
      ) : customs.length === 0 ? (
        <View style={styles.empty}>
          <Image source={MORALE_ART.piantina} style={styles.emptyArt} resizeMode="contain" />
          <Text style={styles.emptyTitle}>Nessun luogo aggiuntivo</Text>
          <Text style={styles.emptyText}>Aggiungi parcheggi, punti di ritrovo o aree di esercitazione.</Text>
        </View>
      ) : (
        customs.map((loc) => (
          <Pressable
            key={loc.id}
            onPress={() => openForm(loc)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={loc.name}
            testID={`location-row-${loc.id}`}
          >
            <View style={styles.texts}>
              <Text style={styles.rowTitle} numberOfLines={1}>{loc.name}</Text>
              <Text style={styles.rowSub} numberOfLines={2}>
                {loc.address || (loc.isPrecise ? 'Posizione sulla mappa' : 'Senza posizione precisa')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={V2.ink2} />
          </Pressable>
        ))
      )}
    </PushPage>
  );
};

const styles = StyleSheet.create({
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(24), marginBottom: ab(12) },
  gap: { marginTop: ab(36), marginBottom: ab(4) },
  cover: { height: ab(180), borderRadius: V2_RADIUS, overflow: 'hidden', backgroundColor: V2.fill },
  sedeName: { ...V2_TYPE.rowTitle, marginTop: ab(12) },
  sedeSub: { ...V2_TYPE.rowDetail, marginTop: 4 },
  maps: { marginTop: ab(16) },
  foot: { ...V2_TYPE.meta, marginTop: ab(12) },
  skRow: { paddingVertical: ab(16) },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(14) },
  pressed: { opacity: 0.55 },
  texts: { flex: 1, minWidth: 0 },
  rowTitle: { ...V2_TYPE.rowTitle },
  rowSub: { ...V2_TYPE.rowDetail, marginTop: 4 },
  empty: { alignItems: 'center', paddingTop: ab(24) },
  emptyArt: { width: 132, height: 132 },
  emptyTitle: { ...V2_TYPE.headline, marginTop: ab(16) },
  emptyText: { ...V2_TYPE.callout, marginTop: ab(6), textAlign: 'center' },
});
