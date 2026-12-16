import React, { useCallback, useRef, useState } from 'react';
import { Image, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ToastNotice, ToastTone } from '../components/ToastNotice';
import { Cascade, CascadeItem, IconButton, PushPage, SkThumbRow, SkThumbRows } from '../components/v2';
import { V2, V2_RADIUS_SMALL, V2_THUMB, V2_TYPE, ab } from '../theme/v2';
import { MORALE_ART } from '../theme/moraleArt';
import { useVehicles } from '../hooks/queries/useVehicles';
import { useAutoscuolaSettings } from '../hooks/queries/useAutoscuolaSettings';
import { vehicleFormStore } from '../stores/vehicleFormStore';
import { AutoscuolaVehicle } from '../types/regloApi';
import { isMotoLicenseCategory, transmissionLabel } from '../utils/license';
import { car34Art } from '../road/markerArt';

const MOTO_ART = require('../../assets/icons3d-ai/moto.png');
import { useSession } from '../context/SessionContext';

/**
 * Veicoli — v2 (12/12/2026), pagina spinta (`PushPage`): indietro e «+» come
 * tondi grigi, titolo a sinistra con la riga «N mezzi · la X è la tua». Ogni
 * mezzo è una riga con la miniatura (l'auto 3D nel suo colore, la moto per le
 * moto) come le righe-alloggio di Airbnb; lo stato in parole nel sottotitolo,
 * i mezzi inattivi più tenui. La riga intera apre il foglio del veicolo
 * (freccia): il vecchio «⋯» con attiva/disattiva era un doppione
 * dell'interruttore «Veicolo attivo» del foglio ed è stato tolto (§4.1).
 */
export const VehiclesScreen = () => {
  const router = useRouter();
  const { instructorId } = useSession();
  // Piano 006 punto 4: dalla cache persistita la pagina si apre già piena; senza,
  // impalcatura (righe scheletro) e poi le righe a cascata.
  const vehiclesQuery = useVehicles();
  const settingsQuery = useAutoscuolaSettings();
  const vehicles: AutoscuolaVehicle[] = vehiclesQuery.data ?? [];
  const settings = settingsQuery.data ?? null;
  const loading = vehiclesQuery.data === undefined && !vehiclesQuery.isError;
  const cachedAtMount = useRef(vehiclesQuery.data !== undefined).current;
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null);

  const loadData = useCallback(async () => {
    const [v] = await Promise.all([vehiclesQuery.refetch(), settingsQuery.refetch()]);
    if (v.isError) setToast({ text: 'Errore nel caricamento', tone: 'danger' });
  }, [vehiclesQuery, settingsQuery]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const openForm = useCallback(
    (initial: AutoscuolaVehicle | null) => {
      vehicleFormStore.set({
        initial,
        availabilityWeeks: settings?.availabilityWeeks ?? 4,
        onChanged: loadData,
      });
      router.push('/(tabs)/more/vehicle-form');
    },
    [router, settings, loadData],
  );

  // Una riga umana sotto il titolo: quanti mezzi e qual è il tuo.
  const mineVehicle = instructorId ? vehicles.find((v) => v.assignedInstructorId === instructorId) : null;
  const headerLine = loading
    ? null
    : [
        vehicles.length === 1 ? '1 mezzo' : `${vehicles.length} mezzi`,
        mineVehicle ? `la ${mineVehicle.name} è la tua` : null,
      ].filter(Boolean).join(' · ');

  return (
    <>
      <PushPage
        title="Veicoli"
        lead={headerLine}
        leadPending={loading}
        right={<IconButton icon="add" onPress={() => openForm(null)} label="Aggiungi veicolo" testID="vehicles-add" />}
        scrollProps={{ refreshControl: <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={V2.ink3} colors={[V2.ink]} /> }}
        testID="vehicles"
      >
        {/* Piano 013: ossi con la forma delle righe (miniatura 64, nome, riga grigia) dal primo fotogramma, anche
            sopra le righe in cache; poi una dissolvenza di 200 ms. */}
        <Cascade fast={cachedAtMount} pending={loading}>
        {loading ? (
          <CascadeItem index={0} style={styles.list} bones={<SkThumbRows n={3} {...ROW_BONES} />} />
        ) : vehicles.length === 0 ? (
          <CascadeItem index={0}>
          <View style={styles.empty}>
            <Image source={MORALE_ART.piantina} style={styles.emptyArt} resizeMode="contain" />
            <Text style={styles.emptyTitle}>Nessun veicolo</Text>
            <Text style={styles.emptyText}>Aggiungi i mezzi dell'autoscuola con il + in alto.</Text>
          </View>
          </CascadeItem>
        ) : (
          <View style={styles.list}>
            {vehicles.map((vehicle, index) => {
              const isMine =
                !!instructorId &&
                (vehicle.assignedInstructorId === instructorId ||
                  (vehicle.poolInstructorIds ?? []).includes(instructorId));
              const licenseLabel = `${vehicle.licenseCategory} · ${transmissionLabel(vehicle.transmission)}`;
              const usageLabel = vehicle.assignedInstructorId
                ? 'Esclusivo'
                : (vehicle.poolInstructorIds?.length ?? 0) > 0
                  ? `Pool · ${vehicle.poolInstructorIds.length}`
                  : 'Aperto';
              const statusTag =
                vehicle.status === 'inactive' ? 'Inattivo' : vehicle.status === 'maintenance' ? 'In manutenzione' : null;
              const sub = [statusTag, isMine ? 'Il tuo' : null, vehicle.plate, licenseLabel, usageLabel]
                .filter(Boolean)
                .join(' · ');
              const dim = vehicle.status === 'inactive';
              return (
                <CascadeItem key={vehicle.id} index={index} bones={<SkThumbRow i={index} {...ROW_BONES} />}>
                <Pressable
                  onPress={() => openForm(vehicle)}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel={vehicle.name}
                  testID={`vehicle-row-${vehicle.id}`}
                >
                  <View style={[styles.thumb, dim && styles.dim]}>
                    {isMotoLicenseCategory(vehicle.licenseCategory) ? (
                      <Image source={MOTO_ART} style={styles.motoArt} resizeMode="contain" />
                    ) : (
                      <Image source={car34Art(vehicle.color)} style={styles.carArt} resizeMode="contain" />
                    )}
                  </View>
                  <View style={styles.texts}>
                    <Text style={[styles.title, dim && styles.dimText]} numberOfLines={1}>{vehicle.name}</Text>
                    {sub ? <Text style={styles.sub} numberOfLines={2}>{sub}</Text> : null}
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={V2.ink2} />
                </Pressable>
                </CascadeItem>
              );
            })}
          </View>
        )}
        </Cascade>
      </PushPage>
      <ToastNotice message={toast?.text ?? null} tone={toast?.tone} onHide={() => setToast(null)} />
    </>
  );
};

/** Le misure della riga vera per i suoi ossi: 12 sopra e sotto, riga grigia 14/19 a 4 sotto il nome. */
const ROW_BONES = { pad: ab(12), subLine: 19, subGap: 4 } as const;

const styles = StyleSheet.create({
  list: { marginTop: ab(16) },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(12) },
  pressed: { opacity: 0.55 },
  thumb: { width: V2_THUMB.row, height: V2_THUMB.row, borderRadius: V2_RADIUS_SMALL, backgroundColor: '#F7F7F7', alignItems: 'center', justifyContent: 'center' },
  carArt: { width: ab(52), height: ab(42) },
  motoArt: { width: ab(44), height: ab(44) },
  dim: { opacity: 0.45 },
  texts: { flex: 1, minWidth: 0 },
  title: { ...V2_TYPE.rowTitle },
  dimText: { color: V2.ink2 },
  sub: { ...V2_TYPE.rowDetail, fontSize: 14, lineHeight: 19, marginTop: 4 },
  empty: { alignItems: 'center', paddingTop: ab(48) },
  emptyArt: { width: 132, height: 132 },
  emptyTitle: { ...V2_TYPE.headline, marginTop: ab(16) },
  emptyText: { ...V2_TYPE.callout, marginTop: ab(6), textAlign: 'center' },
});
