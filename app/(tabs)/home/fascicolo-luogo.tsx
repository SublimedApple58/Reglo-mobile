import React, { useCallback, useDeferredValue, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import { FormSheet } from '../../../src/components/SheetScaffold';
import { ClayList, ClayListRow, ClaySearchField, markClayRow } from '../../../src/components/clay';
import { regloApi } from '../../../src/services/regloApi';
import { birthPlacePickerStore } from '../../../src/stores/birthPlacePickerStore';
import { CLAY } from '../../../src/theme/clay';
import type { BirthPlace } from '../../../src/fascicolo/taxCard';
import * as Haptics from '../../../src/utils/haptics';

const FADE = FadeIn.duration(200).reduceMotion(ReduceMotion.Never);

/**
 * REG-853 — «Luogo di nascita»: il luogo di nascita dall'elenco ufficiale
 * (REG-879), mai testo libero. Comuni validi alla data di nascita (anche
 * quelli soppressi), poi gli stati esteri. Il tocco sceglie e chiude.
 */
export default function BirthPlaceSheet() {
  const router = useRouter();
  const data = useSyncExternalStore(birthPlacePickerStore.subscribe, birthPlacePickerStore.get);
  const [query, setQuery] = useState('');
  const q = useDeferredValue(query.trim());
  const birthDate = data?.birthDate ?? null;

  const results = useQuery({
    queryKey: ['birth-places', q, birthDate],
    enabled: q.length >= 2,
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const [comuni, stati] = await Promise.all([
        regloApi.searchBirthMunicipalities(q, birthDate).catch(() => ({ comuni: [] })),
        regloApi.searchBirthCountries(q, birthDate).catch(() => ({ stati: [] })),
      ]);
      const places: BirthPlace[] = [
        ...comuni.comuni.map((c) => ({
          kind: 'municipality' as const,
          code: c.catastale,
          name: c.nome,
          province: c.provincia.sigla,
        })),
        ...stati.stati.map((st) => ({ kind: 'country' as const, code: st.codice, name: st.nome })),
      ];
      return places;
    },
    placeholderData: (prev) => prev,
  });

  const pick = useCallback(
    (place: BirthPlace) => {
      Haptics.selectionAsync().catch(() => undefined);
      birthPlacePickerStore.get()?.onPick(place);
      router.back();
    },
    [router],
  );

  if (!data) return <View style={s.blank} />;
  const places = q.length >= 2 ? results.data ?? [] : [];
  const none = q.length >= 2 && results.isFetched && !results.isFetching && places.length === 0;

  return (
    <FormSheet
      title="Luogo di nascita"
      testID="birth-place-sheet"
      fixedTop={
        <ClaySearchField
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder="Comune o stato"
          autoCapitalize="words"
          style={s.search}
          testID="birth-place-search"
        />
      }
    >
      {places.length ? (
        <Animated.View entering={FADE}>
          <ClayList>
            {places.map((p) => (
              <PlaceRow key={`${p.kind}-${p.code}`} place={p} selected={p.code === data.selectedCode} onPick={pick} />
            ))}
          </ClayList>
        </Animated.View>
      ) : none ? (
        <Text style={s.none}>Nessun comune o stato con questo nome.</Text>
      ) : null}
    </FormSheet>
  );
}

const PlaceRow = markClayRow(
  React.memo(function PlaceRow({
    place,
    selected,
    onPick,
    divider,
    first,
    last,
  }: {
    place: BirthPlace;
    selected: boolean;
    onPick: (p: BirthPlace) => void;
    divider?: boolean;
    first?: boolean;
    last?: boolean;
  }) {
    return (
      <ClayListRow
        divider={divider}
        first={first}
        last={last}
        title={place.name}
        chevron={false}
        trailing={
          <View style={s.trailing}>
            {place.kind === 'municipality' && place.province ? <Text style={s.province}>{place.province}</Text> : null}
            <View style={s.check}>
              {selected ? <Ionicons name="checkmark" size={22} color={CLAY.ink} accessibilityLabel="Selezionato" /> : null}
            </View>
          </View>
        }
        onPress={() => onPick(place)}
        testID={`birth-place-${place.code}`}
      />
    );
  }),
);

const s = StyleSheet.create({
  blank: { backgroundColor: '#FFFFFF', height: 1 },
  search: { marginBottom: 6 },
  trailing: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  province: { fontSize: 16, color: CLAY.ink3 },
  check: { width: 22, alignItems: 'center' },
  none: { fontSize: 14.5, color: CLAY.ink3, paddingHorizontal: 4, paddingTop: 18 },
});
