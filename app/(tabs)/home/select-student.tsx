import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { studentPickerStore } from '../../../src/stores/studentPickerStore';
import { useSession } from '../../../src/context/SessionContext';
import { EmptyState, Face, FormSheet, PickRow, SearchField } from '../../../src/components/v2';
import { V2_TYPE, ab } from '../../../src/theme/v2';
import { pathPhrase } from '../../../src/utils/license';
import { VITA_ART } from '../../../src/theme/vitaArt';

const normalize = (v: string) => v.trim().toLowerCase();
/** Righe mostrate al massimo (le autoscuole hanno centinaia di allievi): oltre, si cerca. */
const MAX_ROWS = 80;

/**
 * Scelta dell'allievo di «Nuova guida» — v2 (blocco B, 13/12/2026): come
 * «Con chi guidi?»: titolo centrato, ricerca v2, righe col volto 48, nome e
 * percorso in grigio, il tondo pieno sull'allievo già scelto. Tocco = sceglie
 * e chiude. Righe limitate alle prime MAX_ROWS corrispondenze.
 */
export default function SelectStudentScreen() {
  const router = useRouter();
  const { instructorId } = useSession();
  const data = useSyncExternalStore(studentPickerStore.subscribe, studentPickerStore.get);
  const [query, setQuery] = useState('');

  const options = data?.options ?? [];
  const filtered = useMemo(() => {
    const needle = normalize(query);
    if (!needle) return options;
    return options.filter((o) => normalize(`${o.label} ${o.subtitle ?? ''}`).includes(needle));
  }, [options, query]);

  if (!data) return <View style={s.empty} />;

  const pick = (value: string) => {
    data.onSelect(value);
    router.back();
  };
  const shown = filtered.slice(0, MAX_ROWS);
  const hidden = filtered.length - shown.length;

  return (
    // Il titolare puro non guida (piano 018 fase 6): per lui la domanda è sull'allievo.
    <FormSheet title={instructorId ? 'Con chi guidi?' : 'Quale allievo guida?'} testID="select-student-sheet">
      <SearchField value={query} onChangeText={setQuery} placeholder="Cerca un allievo" />
      {filtered.length === 0 ? (
        <EmptyState icon={VITA_ART.volante} title="Nessun risultato" text={`Nessun allievo si chiama «${query.trim()}».`} />
      ) : (
        <View style={s.list}>
          {shown.map((o) => {
            const meta = [o.licenseCategory ? pathPhrase(o.licenseCategory) : null, o.subtitle].filter(Boolean).join(' · ');
            return (
              <PickRow
                key={o.value}
                leading={<Face userId={o.value} name={o.label} size={ab(48)} />}
                label={o.label}
                sub={meta || null}
                on={o.value === data.selectedId}
                onPress={() => pick(o.value)}
              />
            );
          })}
        </View>
      )}
      {hidden > 0 ? <Text style={s.more}>{`Altri ${hidden} allievi: scrivi per cercare.`}</Text> : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  list: { marginTop: ab(8) },
  more: { ...V2_TYPE.meta, marginTop: ab(12), textAlign: 'center' },
});
