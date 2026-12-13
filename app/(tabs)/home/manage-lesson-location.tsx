import React, { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { Button, FormSheet, PickRow, PickRowsSkeleton } from '../../../src/components/v2';
import { locationPickerStore } from '../../../src/stores/locationPickerStore';
import { regloApi } from '../../../src/services/regloApi';
import type { AutoscuolaLocation } from '../../../src/types/regloApi';
import { V2_TYPE, ab } from '../../../src/theme/v2';

/**
 * «Luogo» — v2 (13/12/2026), dalla riga «Luogo» del foglio «Guida»
 * dell'Agenda e dalla nuova prenotazione (foglio sopra foglio). Titolo a
 * sinistra, un luogo per riga (nome 16, indirizzo grigio) col cerchio di
 * scelta; il tocco sceglie e chiude. «Aggiungi luogo» è il bottone secondario
 * in fondo e apre il foglio del luogo (lo stesso del profilo). REG-725: i
 * luoghi che fanno patente e cambio della guida stanno in cima col loro titolo.
 */
export default function ManageLessonLocationScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(locationPickerStore.subscribe, locationPickerStore.get);
  const [locations, setLocations] = useState<AutoscuolaLocation[] | null>(null);

  // Si rilegge al ritorno dal foglio «Aggiungi luogo»: il nuovo luogo compare subito.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      regloApi
        .getLocations()
        .then((items) => { if (!cancelled) setLocations(items ?? []); })
        .catch(() => { if (!cancelled) setLocations((prev) => prev ?? []); });
      return () => { cancelled = true; };
    }, []),
  );

  const sorted = useMemo(
    () =>
      [...(locations ?? [])].sort((a, b) =>
        a.isDefault !== b.isDefault ? (a.isDefault ? -1 : 1) : a.name.localeCompare(b.name),
      ),
    [locations],
  );

  if (!data) return <View style={s.blank} />;

  const row = (l: AutoscuolaLocation) => (
    <PickRow
      key={l.id}
      label={l.name}
      sub={l.address || null}
      on={l.id === data.selectedLocationId}
      onPress={() => {
        data.onSelect(l);
        router.back();
      }}
      testID={`location-option-${l.id}`}
    />
  );
  const ids = new Set(data.priority?.ids ?? []);
  const top = sorted.filter((l) => ids.has(l.id));
  const rest = sorted.filter((l) => !ids.has(l.id));
  const split = !!data.priority && top.length > 0 && rest.length > 0;
  const state = locations === null ? 'loading' : sorted.length === 0 ? 'empty' : 'list';

  return (
    <FormSheet
      contentKey={state}
      testID="manage-lesson-location-sheet"
      cta={<Button label="Aggiungi luogo" variant="secondary" onPress={data.onRequestCreate} testID="location-add" />}
    >
      <Text style={s.title} accessibilityRole="header">Luogo</Text>
      {state === 'loading' ? (
        <PickRowsSkeleton />
      ) : state === 'empty' ? (
        <Text style={s.empty}>Nessun luogo ancora.</Text>
      ) : split ? (
        <>
          <Text style={s.group}>{data.priority!.title}</Text>
          {top.map(row)}
          <Text style={s.group}>Altri luoghi</Text>
          {rest.map(row)}
        </>
      ) : (
        sorted.map(row)
      )}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  blank: { backgroundColor: '#FFFFFF', height: 1 },
  title: { ...V2_TYPE.title, marginBottom: ab(8) },
  group: { ...V2_TYPE.rowTitle, marginTop: ab(16), marginBottom: ab(4) },
  empty: { ...V2_TYPE.callout, paddingVertical: ab(16) },
});
