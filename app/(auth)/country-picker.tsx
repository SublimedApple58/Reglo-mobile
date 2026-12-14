import React, { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { FormSheet, SearchField } from '../../src/components/v2';
import { V2, V2_TYPE, ab } from '../../src/theme/v2';
import { countryPickerStore } from '../../src/stores/countryPickerStore';
import { PHONE_COUNTRIES, TOP_COUNTRIES, flagOf, type PhoneCountry } from '../../src/utils/phoneCountries';
import * as Haptics from '../../src/utils/haptics';

type Group = { key: string; title?: string; letter?: string; empty?: boolean; countries: PhoneCountry[] };

const fold = (v: string) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * «Prefisso» — il foglio del selettore paese di `PhoneField`: ricerca per nome
 * o per prefisso, i paesi più usati in cima, poi tutti per lettera. Il tocco
 * sceglie e chiude. Design system v2 (piano 004 fase 7): ricerca grigia di
 * Airbnb, righe con la bandierina, nome 16, prefisso grigio e la spunta nera.
 */
export default function CountryPickerSheet() {
  const router = useRouter();
  const data = useSyncExternalStore(countryPickerStore.subscribe, countryPickerStore.get);
  const [query, setQuery] = useState('');

  const pick = useCallback(
    (country: PhoneCountry) => {
      const current = countryPickerStore.get();
      Haptics.selectionAsync().catch(() => undefined);
      current?.onPick(country);
      router.back();
    },
    [router],
  );

  const groups = useMemo<Group[]>(() => {
    const q = fold(query.trim()).replace(/^\+/, '');
    if (q) {
      const hits = PHONE_COUNTRIES.filter((c) => (/^\d+$/.test(q) ? c.dial.startsWith(q) : fold(c.name).includes(q)));
      return hits.length
        ? [{ key: 'res', countries: hits }]
        : [{ key: 'none', empty: true, countries: [] }];
    }
    const out: Group[] = [{ key: 'top', title: 'Più usati', countries: TOP_COUNTRIES }];
    const byLetter = new Map<string, PhoneCountry[]>();
    for (const c of PHONE_COUNTRIES) {
      const letter = fold(c.name)[0].toUpperCase();
      byLetter.set(letter, [...(byLetter.get(letter) ?? []), c]);
    }
    let first = true;
    for (const [letter, countries] of byLetter) {
      out.push({ key: `l-${letter}`, title: first ? 'Tutti i paesi' : undefined, letter, countries });
      first = false;
    }
    return out;
  }, [query]);

  if (!data) return <View style={s.blank} />;

  return (
    <FormSheet
      title="Prefisso"
      testID="country-picker-sheet"
      fixedTop={
        <View style={s.search}>
          <SearchField value={query} onChangeText={setQuery} placeholder="Cerca paese o prefisso" testID="country-search" />
        </View>
      }
      list={{
        data: groups,
        keyExtractor: (g: Group) => g.key,
        renderItem: ({ item }: { item: Group }) => (
          <GroupView group={item} selectedIso={data.selectedIso} onPick={pick} />
        ),
        extraData: data.selectedIso,
        initialNumToRender: 4,
        maxToRenderPerBatch: 4,
        windowSize: 7,
      }}
    />
  );
}

const GroupView = React.memo(function GroupView({
  group,
  selectedIso,
  onPick,
}: {
  group: Group;
  selectedIso: string;
  onPick: (c: PhoneCountry) => void;
}) {
  if (group.empty) return <Text style={s.none}>Nessun paese trovato.</Text>;
  return (
    <View>
      {group.title ? <Text style={s.section}>{group.title}</Text> : null}
      {group.letter ? <Text style={s.letter}>{group.letter}</Text> : null}
      {group.countries.map((c) => (
        <CountryRow key={c.iso} country={c} selected={c.iso === selectedIso} onPick={onPick} />
      ))}
    </View>
  );
});

const CountryRow = React.memo(function CountryRow({
  country,
  selected,
  onPick,
}: {
  country: PhoneCountry;
  selected: boolean;
  onPick: (c: PhoneCountry) => void;
}) {
  return (
    <Pressable
      onPress={() => onPick(country)}
      style={({ pressed }) => [s.row, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${country.name} +${country.dial}`}
      accessibilityState={{ selected }}
      testID={`country-${country.iso}`}
    >
      <Text style={s.flag}>{flagOf(country.iso)}</Text>
      <Text style={s.name} numberOfLines={1}>
        {country.name}
      </Text>
      <Text style={s.dial}>+{country.dial}</Text>
      <View style={s.check}>
        {selected ? <Ionicons name="checkmark" size={22} color={V2.ink} accessibilityLabel="Selezionato" /> : null}
      </View>
    </Pressable>
  );
});

const s = StyleSheet.create({
  blank: { backgroundColor: '#FFFFFF', height: 1 },
  search: { marginBottom: ab(4) },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), minHeight: ab(56) },
  pressed: { opacity: 0.55 },
  flag: { fontSize: 24, lineHeight: 30, width: ab(32), textAlign: 'center' },
  name: { ...V2_TYPE.body, flex: 1 },
  dial: { ...V2_TYPE.body, color: V2.ink2, fontVariant: ['tabular-nums'] },
  check: { width: 22, alignItems: 'center' },
  section: { ...V2_TYPE.sectionTitle, paddingTop: ab(20), paddingBottom: ab(4) },
  letter: { ...V2_TYPE.bodyStrong, color: V2.ink2, paddingTop: ab(16), paddingBottom: ab(2) },
  none: { ...V2_TYPE.callout, paddingTop: ab(18) },
});
