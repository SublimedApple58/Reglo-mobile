import React, { useCallback, useDeferredValue, useMemo, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import { FormSheet } from '../../../src/components/v2';
import { regloApi } from '../../../src/services/regloApi';
import { birthPlacePickerStore, type PlacePickerKind } from '../../../src/stores/birthPlacePickerStore';
import { V2_FONT } from '../../../src/theme/fonts';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import type { BirthPlace } from '../../../src/fascicolo/taxCard';
import * as Haptics from '../../../src/utils/haptics';

const FADE = FadeIn.duration(200).reduceMotion(ReduceMotion.Never);

const COPY: Record<PlacePickerKind, { title: string; placeholder: string; none: string }> = {
  birth: { title: 'Luogo di nascita', placeholder: 'Comune o stato', none: 'Nessun comune o stato con questo nome.' },
  residence: { title: 'Comune', placeholder: 'Cerca il comune', none: 'Nessun comune con questo nome.' },
  citizenship: { title: 'Cittadinanza', placeholder: 'Italiana o lo stato', none: 'Nessuno stato con questo nome.' },
};

/** «Italiana» in cima alla cittadinanza (codice ISO a tre lettere, come gli stati). */
const ITALIAN_PLACE: BirthPlace = { kind: 'country', code: 'ITA', name: 'Italiana' };

/**
 * REG-853 — «Luogo di nascita» in v2 (piano 009, anteprima 12): testata 60
 * col titolo centrato, X nuda, ricerca raggio 12 col filo `#B0B0B0`, risultati
 * a righe tipo Profilo (nome 16, sotto la provincia o «Stato estero» in grigio
 * 14). Sempre dall'elenco ufficiale (REG-879), mai testo libero; il tocco
 * sceglie e chiude. Stesso foglio per Comune e Cittadinanza della residenza
 * (`kind` nello store).
 */
export default function BirthPlaceSheet() {
  const router = useRouter();
  const data = useSyncExternalStore(birthPlacePickerStore.subscribe, birthPlacePickerStore.get);
  const [query, setQuery] = useState('');
  const q = useDeferredValue(query.trim());
  const kind: PlacePickerKind = data?.kind ?? 'birth';
  const birthDate = data?.birthDate ?? null;
  const copy = COPY[kind];

  const results = useQuery({
    queryKey: ['place-picker', kind, q, birthDate],
    enabled: q.length >= 2,
    staleTime: 60 * 60 * 1000,
    queryFn: async (): Promise<BirthPlace[]> => {
      if (kind === 'residence') {
        const res = await regloApi.searchResidenceMunicipalities(q).catch(() => ({ comuni: [] }));
        return res.comuni.map((c) => ({ kind: 'municipality' as const, code: c.catastale, name: c.nome, province: c.provincia.sigla }));
      }
      if (kind === 'citizenship') {
        const res = await regloApi.searchCountries(q).catch(() => ({ stati: [] }));
        return res.stati.filter((st) => st.iso3).map((st) => ({ kind: 'country' as const, code: st.iso3!, name: st.nome }));
      }
      const [comuni, stati] = await Promise.all([
        regloApi.searchBirthMunicipalities(q, birthDate).catch(() => ({ comuni: [] })),
        regloApi.searchBirthCountries(q, birthDate).catch(() => ({ stati: [] })),
      ]);
      return [
        ...comuni.comuni.map((c) => ({
          kind: 'municipality' as const,
          code: c.catastale,
          name: c.nome,
          province: c.provincia.sigla,
        })),
        ...stati.stati.map((st) => ({ kind: 'country' as const, code: st.codice, name: st.nome })),
      ];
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

  const places = useMemo(() => {
    const found = q.length >= 2 ? results.data ?? [] : [];
    if (kind !== 'citizenship') return found;
    // «Italiana» prima degli stati, anche a campo vuoto.
    const ql = q.toLowerCase();
    const italian = !ql || 'italiana'.startsWith(ql) || 'italia'.startsWith(ql);
    return italian ? [ITALIAN_PLACE, ...found.filter((p) => p.code !== 'ITA')] : found;
  }, [kind, q, results.data]);

  if (!data) return <View style={s.blank} />;
  const none = q.length >= 2 && results.isFetched && !results.isFetching && places.length === 0;

  return (
    <FormSheet
      title={copy.title}
      testID="birth-place-sheet"
      fixedTop={
        <View style={s.search}>
          <Ionicons name="search" size={18} color={V2.ink} />
          <TextInput
            autoFocus
            value={query}
            onChangeText={setQuery}
            placeholder={copy.placeholder}
            placeholderTextColor={V2.ink3}
            selectionColor={V2.ink}
            autoCapitalize="words"
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="while-editing"
            style={s.searchInput}
            testID="birth-place-search"
          />
        </View>
      }
    >
      {places.length ? (
        <Animated.View entering={FADE}>
          {places.map((p, i) => (
            <PlaceRow key={`${p.kind}-${p.code}`} place={p} divider={i > 0} selected={p.code === data.selectedCode} onPick={pick} />
          ))}
        </Animated.View>
      ) : none ? (
        <Text style={s.none}>{copy.none}</Text>
      ) : null}
    </FormSheet>
  );
}

const PlaceRow = React.memo(function PlaceRow({
  place,
  selected,
  divider,
  onPick,
}: {
  place: BirthPlace;
  selected: boolean;
  divider: boolean;
  onPick: (p: BirthPlace) => void;
}) {
  // Sotto il nome: la provincia del comune, «Stato estero» per gli stati (la cittadinanza «Italiana» niente).
  const detail = place.kind === 'municipality' ? place.province : place.code === 'ITA' && place.name === 'Italiana' ? null : 'Stato estero';
  return (
    <Pressable
      onPress={() => onPick(place)}
      style={({ pressed }) => [s.row, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${place.name}, ${detail}` : place.name}
      accessibilityState={{ selected }}
      testID={`birth-place-${place.code}`}
    >
      {divider ? <View style={s.divider} /> : null}
      <View style={s.texts}>
        <Text style={s.name} numberOfLines={1}>
          {place.name}
        </Text>
        {detail ? (
          <Text style={s.detail} numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
      </View>
      {selected ? <Ionicons name="checkmark" size={22} color={V2.ink} accessibilityLabel="Selezionato" /> : null}
    </Pressable>
  );
});

const s = StyleSheet.create({
  blank: { backgroundColor: '#FFFFFF', height: 1 },
  // Anteprima 12: campo alto 48, raggio 12, filo #B0B0B0, lente nera.
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ab(10),
    height: ab(48),
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#B0B0B0',
    paddingHorizontal: ab(16),
    marginBottom: ab(8),
  },
  searchInput: { flex: 1, fontFamily: V2_FONT.regular, fontSize: ab(16), color: V2.ink, paddingVertical: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(12), minHeight: ab(72), paddingVertical: ab(14) },
  pressed: { opacity: 0.55 },
  divider: { position: 'absolute', top: 0, left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: V2.line },
  texts: { flex: 1, minWidth: 0 },
  name: { ...V2_TYPE.body, lineHeight: ab(22) },
  detail: { ...V2_TYPE.meta, marginTop: ab(2) },
  none: { ...V2_TYPE.meta, paddingTop: ab(18) },
});
