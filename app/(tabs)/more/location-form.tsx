import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { Button, FormSheet, ListRow, ListSection, TextField, Toggle } from '../../../src/components/v2';
import { locationFormStore } from '../../../src/stores/locationFormStore';
import { locationHasMaps, openLocationInMaps } from '../../../src/screens/LocationsScreen';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';

const PLACES_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;

type Suggestion = {
  placeId: string;
  primaryText: string;
  secondaryText: string;
};

const uuid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/**
 * Aggiungi / modifica luogo (tab «Tu» → Luoghi guida) — v2 (12/12/2026):
 * titolo a sinistra (il nome del luogo in modifica), campi v2, interruttore v2,
 * i suggerimenti di Places come righe semplici; in modifica «Apri in Maps» ed
 * «Elimina luogo» come righe in fondo (prima nel «⋯» della lista). «Salva»
 * compare alla prima modifica valida.
 */
export default function LocationFormScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(locationFormStore.subscribe, locationFormStore.get);
  const initialValue = data?.initial ?? null;

  const [name, setName] = useState(initialValue?.name ?? '');
  const [isPrecise, setIsPrecise] = useState(initialValue?.isPrecise ?? false);
  const [address, setAddress] = useState(initialValue?.address ?? '');
  const [latitude, setLatitude] = useState<number | null>(
    typeof initialValue?.latitude === 'number'
      ? initialValue.latitude
      : initialValue?.latitude ? Number(initialValue.latitude) : null,
  );
  const [longitude, setLongitude] = useState<number | null>(
    typeof initialValue?.longitude === 'number'
      ? initialValue.longitude
      : initialValue?.longitude ? Number(initialValue.longitude) : null,
  );
  const [placeId, setPlaceId] = useState<string | null>(initialValue?.placeId ?? null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sessionTokenRef = useRef<string>(uuid());

  useEffect(() => {
    if (!PLACES_API_KEY || !isPrecise) return;
    if (!address || address.length < 3) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': PLACES_API_KEY },
          body: JSON.stringify({
            input: address,
            includedRegionCodes: ['IT'],
            languageCode: 'it',
            sessionToken: sessionTokenRef.current,
          }),
        });
        if (!res.ok) { setSuggestions([]); return; }
        const json = await res.json();
        if (cancelled) return;
        const items: Suggestion[] = (json.suggestions ?? [])
          .map((s: any) => {
            const pp = s?.placePrediction;
            if (!pp?.placeId) return null;
            return {
              placeId: pp.placeId,
              primaryText: pp.structuredFormat?.mainText?.text ?? '',
              secondaryText: pp.structuredFormat?.secondaryText?.text ?? '',
            };
          })
          .filter(Boolean) as Suggestion[];
        setSuggestions(items.slice(0, 5));
      } catch {
        setSuggestions([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 350);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [address, isPrecise]);

  const selectSuggestion = async (sug: Suggestion) => {
    if (!PLACES_API_KEY) return;
    try {
      const res = await fetch(
        `https://places.googleapis.com/v1/places/${sug.placeId}?languageCode=it`,
        {
          method: 'GET',
          headers: {
            'X-Goog-Api-Key': PLACES_API_KEY,
            'X-Goog-FieldMask': 'formattedAddress,location,displayName',
          },
        },
      );
      if (!res.ok) { setError('Impossibile leggere il luogo selezionato.'); return; }
      const json = (await res.json()) as {
        formattedAddress?: string;
        location?: { latitude?: number; longitude?: number };
      };
      setAddress(json.formattedAddress ?? `${sug.primaryText}, ${sug.secondaryText}`);
      setLatitude(json.location?.latitude ?? null);
      setLongitude(json.location?.longitude ?? null);
      setPlaceId(sug.placeId);
      setSuggestions([]);
    } catch {
      setError('Errore nella selezione del luogo.');
    }
  };

  const canSubmit = useMemo(() => {
    if (!name.trim() || name.trim().length < 2) return false;
    if (isPrecise) return Boolean(address && latitude != null && longitude != null);
    return true;
  }, [name, isPrecise, address, latitude, longitude]);

  const changed = !initialValue
    ? name.trim().length > 0
    : name !== initialValue.name ||
      isPrecise !== (initialValue.isPrecise ?? false) ||
      (address ?? '') !== (initialValue.address ?? '') ||
      placeId !== (initialValue.placeId ?? null);

  const handleDelete = () => {
    if (!data?.onDelete || !initialValue) return;
    const onDelete = data.onDelete;
    Alert.alert(`Eliminare «${initialValue.name}»?`, 'Sparisce dalla lista dei luoghi.', [
      { text: 'Annulla', style: 'cancel' },
      {
        text: 'Elimina',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            await onDelete();
            router.back();
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Eliminazione non riuscita.');
            setSaving(false);
          }
        },
      },
    ]);
  };

  const handleSubmit = async () => {
    if (!canSubmit || !data) return;
    setSaving(true);
    setError(null);
    try {
      await data.onSubmit({
        name: name.trim(),
        isPrecise,
        address: isPrecise ? address.trim() : null,
        latitude: isPrecise ? latitude : null,
        longitude: isPrecise ? longitude : null,
        placeId: isPrecise ? placeId : null,
      });
      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore di salvataggio.');
      setSaving(false);
    }
  };

  if (!data) return <View style={s.empty} />;

  return (
    <FormSheet
      testID="location-form-sheet"
      busy={saving}
      dirty={changed && !saving}
      cta={
        (changed && canSubmit) || saving ? (
          <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}>
            <Button label={initialValue ? 'Salva' : 'Aggiungi luogo'} onPress={handleSubmit} busy={saving} testID="location-form-save" />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header" numberOfLines={2}>
        {initialValue ? initialValue.name : 'Nuovo luogo'}
      </Text>

      <View style={s.first}>
      <TextField
        label="Nome del luogo"
        value={name}
        onChangeText={setName}
        placeholder="Es. Piazzale del Comune"
        maxLength={80}
        returnKeyType="done"
        testID="location-form-name"
      />
      </View>

      <View style={s.toggleRow}>
        <View style={s.toggleText}>
          <Text style={s.toggleTitle}>Posizione precisa</Text>
          <Text style={s.toggleSub}>Gli allievi aprono il luogo in Google Maps.</Text>
        </View>
        <Toggle value={isPrecise} onChange={setIsPrecise} label="Posizione precisa" testID="location-form-precise" />
      </View>

      {isPrecise ? (
        <>
          <TextField
            label="Indirizzo"
            value={address}
            onChangeText={(t) => { setAddress(t); setPlaceId(null); setLatitude(null); setLongitude(null); }}
            placeholder="Es. Via Roma 14, Milano"
            editable={Boolean(PLACES_API_KEY)}
            returnKeyType="search"
            testID="location-form-address"
          />
          {!PLACES_API_KEY ? <Text style={s.coords}>Ricerca indirizzi non configurata.</Text> : null}

          {suggestions.map((sug) => (
            <Pressable
              key={sug.placeId}
              onPress={() => selectSuggestion(sug)}
              style={({ pressed }) => [s.sug, pressed && s.pressed]}
              accessibilityRole="button"
            >
              <Text style={s.sugTitle} numberOfLines={1}>{sug.primaryText}</Text>
              {sug.secondaryText ? <Text style={s.sugSub} numberOfLines={1}>{sug.secondaryText}</Text> : null}
            </Pressable>
          ))}

          {latitude != null && longitude != null ? (
            <Text style={s.coords}>Posizione agganciata sulla mappa</Text>
          ) : null}
        </>
      ) : null}

      {initialValue ? (
        <ListSection flush first style={s.actions}>
          {locationHasMaps(initialValue) ? (
            <ListRow icon="pin" label="Apri in Maps" onPress={() => openLocationInMaps(initialValue)} testID="location-form-maps" />
          ) : null}
          {data.onDelete ? (
            <ListRow icon="trash" label="Elimina luogo" danger noChevron onPress={handleDelete} testID="location-form-delete" />
          ) : null}
        </ListSection>
      ) : null}

      {error ? <Text style={s.error}>{error}</Text> : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  title: { ...V2_TYPE.title },
  first: { marginTop: ab(24) },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(20) },
  toggleText: { flex: 1, minWidth: 0 },
  toggleTitle: { ...V2_TYPE.rowTitle },
  toggleSub: { ...V2_TYPE.rowDetail, marginTop: 4 },
  sug: { paddingVertical: ab(12) },
  pressed: { opacity: 0.55 },
  sugTitle: { ...V2_TYPE.body },
  sugSub: { ...V2_TYPE.meta, marginTop: 2 },
  coords: { ...V2_TYPE.meta, marginTop: ab(10) },
  actions: { marginTop: ab(24) },
  error: { ...V2_TYPE.meta, color: V2.danger, marginTop: ab(14) },
});
