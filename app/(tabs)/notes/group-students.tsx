import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useCloseSheet } from '../../../src/components/SheetScaffold';

import { Button, Checkbox, Face, FormSheet, SearchField } from '../../../src/components/v2';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { groupStudentsStore } from '../../../src/stores/groupStudentsStore';
import { pathPhrase } from '../../../src/utils/license';
import { isQualification } from '../../../src/utils/licensePaths';

/**
 * «Allievi del gruppo» (modalità autonoma). Form sheet alto quanto il
 * contenuto; con tanti allievi scorre il foglio stesso.
 *
 * v2 (12/12/2026): titolo a sinistra senza sottotitolo, ricerca grigia tonda,
 * righe col volto, nome 16/600 e patente grigia sotto, casella v2 a destra
 * (la riga intera è il tocco). «Salva» compare alla prima modifica, salva
 * subito il gruppo e chiude solo a salvataggio riuscito.
 */
export default function GroupStudentsScreen() {
  const [closing, close] = useCloseSheet();
  const data = useSyncExternalStore(groupStudentsStore.subscribe, groupStudentsStore.get);

  const [selected, setSelected] = useState<string[]>(data?.assignedIds ?? []);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);

  const sorted = useMemo(() => {
    const all = data?.allStudents ?? [];
    const initial = data?.assignedIds ?? [];
    const q = search.toLowerCase().trim();
    const filtered = q ? all.filter((st) => `${st.firstName} ${st.lastName}`.toLowerCase().includes(q)) : all;
    // In cima chi era già nel gruppo all'apertura: le righe non saltano al tocco.
    return [...filtered].sort((a, b) => {
      const aSel = initial.includes(a.id) ? 0 : 1;
      const bSel = initial.includes(b.id) ? 0 : 1;
      if (aSel !== bSel) return aSel - bSel;
      return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
    });
  }, [data, search]);

  if (!data) return <View style={s.empty} />;

  const changed = selected.length !== data.assignedIds.length || selected.some((id) => !data.assignedIds.includes(id));
  const toggle = (id: string) => {
    if (busy) return;
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const save = async () => {
    if (busy) return;
    setBusy(true);
    const ok = await data.onConfirm(selected);
    // Riuscito: `busy` resta vero fino allo smontaggio (niente doppio tocco).
    if (ok) close();
    else setBusy(false);
  };

  return (
    <FormSheet
      busy={busy}
      dirty={changed && !closing}
      testID="group-students-sheet"
      cta={
        changed || busy ? (
          <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}>
            <Button label="Salva" busy={busy} onPress={save} testID="group-students-confirm" />
          </Animated.View>
        ) : undefined
      }
    >
      <View style={s.head}>
        <Text style={s.title} accessibilityRole="header">Allievi del gruppo</Text>
        {selected.length > 0 ? (
          <Pressable onPress={() => !busy && setSelected([])} hitSlop={8} style={({ pressed }) => pressed && s.pressed} testID="group-students-clear">
            <Text style={s.clear}>Deseleziona tutti</Text>
          </Pressable>
        ) : null}
      </View>
      <SearchField placeholder="Cerca un allievo" value={search} onChangeText={setSearch} style={s.searchInput} />

      {sorted.length === 0 ? (
        <Animated.Text entering={FadeIn.duration(200).reduceMotion(ReduceMotion.Never)} style={s.emptyText}>
          {search ? 'Nessun allievo con questo nome.' : 'Ancora nessun allievo in autoscuola.'}
        </Animated.Text>
      ) : (
        <View style={s.list}>
          {sorted.map((item) => {
            const isSel = selected.includes(item.id);
            // Chi era già nel MIO gruppo ha il mio id: «di un altro» solo per gli altri.
            const assignedToOther = !isSel && !!item.assignedInstructorId && !data.assignedIds.includes(item.id);
            const license = item.licenseCategory
              ? isQualification(item.licenseCategory)
                ? pathPhrase(item.licenseCategory)
                : `Patente ${item.licenseCategory}${item.transmission === 'automatic' ? ' automatica' : ''}`
              : null;
            const sub = [license, assignedToOther ? 'nel gruppo di un altro istruttore' : null].filter(Boolean).join(' · ');
            const name = `${item.firstName} ${item.lastName}`;
            return (
              <Pressable
                key={item.id}
                onPress={() => toggle(item.id)}
                style={({ pressed }) => [s.row, pressed && s.pressed]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSel }}
                accessibilityLabel={sub ? `${name}, ${sub}` : name}
              >
                <Face userId={item.id} name={name} size={48} />
                <View style={s.texts}>
                  <Text style={s.name} numberOfLines={1}>{name}</Text>
                  {sub ? <Text style={s.sub} numberOfLines={1}>{sub}</Text> : null}
                </View>
                <Checkbox on={isSel} />
              </Pressable>
            );
          })}
        </View>
      )}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: ab(12), marginBottom: ab(16) },
  title: { ...V2_TYPE.title, flexShrink: 1 },
  clear: { ...V2_TYPE.meta, color: V2.ink, textDecorationLine: 'underline' },
  searchInput: {},
  list: { marginTop: ab(8) },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), minHeight: 72, paddingVertical: ab(12) },
  texts: { flex: 1, minWidth: 0 },
  name: { ...V2_TYPE.rowTitle },
  sub: { ...V2_TYPE.rowDetail, marginTop: 2 },
  pressed: { opacity: 0.55 },
  emptyText: { ...V2_TYPE.callout, textAlign: 'center', paddingVertical: ab(34) },
});
