import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { examStudentsStore } from '../../../src/stores/examStudentsStore';
import { Button, Checkbox, Face, FormSheet, PickRow, SearchField } from '../../../src/components/v2';
import { V2_TYPE, ab } from '../../../src/theme/v2';
import { pathPhrase } from '../../../src/utils/license';

const normalize = (v: string) => v.trim().toLowerCase();
/** Righe mostrate al massimo: oltre, si chiede di scrivere per cercare. */
const MAX_ROWS = 80;

/**
 * Scelta multipla degli allievi (esame, guida di gruppo) — REG-639 clay: il
 * form sheet unico che scorre da sé, ricerca clay sopra, righe con la spunta
 * nera a destra. Lo stato (pronto, patente, gruppo) è testo nel sottotitolo,
 * niente pillole. Le righe sono un `.map` dentro il foglio (niente lista
 * interna), limitate alle prime MAX_ROWS corrispondenze.
 */
export default function SelectExamStudentsScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(examStudentsStore.subscribe, examStudentsStore.get);

  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<string[]>(data?.selectedIds ?? []);

  const options = data?.options ?? [];

  // Search + sort: selected first, then my cluster, then alphabetical.
  const filtered = useMemo(() => {
    const needle = normalize(query);
    const list = needle
      ? options.filter((o) => normalize(`${o.label} ${o.subtitle ?? ''}`).includes(needle))
      : options;
    const draftSet = new Set(draft);
    return [...list].sort((a, b) => {
      const aSel = draftSet.has(a.value) ? 0 : 1;
      const bSel = draftSet.has(b.value) ? 0 : 1;
      if (aSel !== bSel) return aSel - bSel;
      const aMine = a.isMyCluster ? 0 : 1;
      const bMine = b.isMyCluster ? 0 : 1;
      if (aMine !== bMine) return aMine - bMine;
      return a.label.localeCompare(b.label);
    });
  }, [options, query, draft]);

  if (!data) return <View style={s.empty} />;

  const toggle = (value: string) =>
    setDraft((prev) => (prev.includes(value) ? prev.filter((id) => id !== value) : [...prev, value]));

  const apply = () => {
    data.onConfirm(draft);
    router.back();
  };

  const shown = filtered.slice(0, MAX_ROWS);
  const hidden = filtered.length - shown.length;

  // v2 (fase H): titolo centrato accanto alla X, ricerca v2, righe col volto
  // e la casella a destra (scelta multipla), CTA nera col numero scelto.
  return (
    <FormSheet
      title="Allievi"
      testID="select-exam-students-sheet"
      cta={
        <Button
          label={draft.length === 0 ? 'Conferma' : `Conferma (${draft.length})`}
          onPress={apply}
          testID="select-exam-students-confirm"
        />
      }
    >
      {options.length > 8 ? <SearchField value={query} onChangeText={setQuery} placeholder="Cerca allievo" /> : null}

      {draft.length > 0 ? (
        <View style={s.clearRow}>
          <Text style={s.count}>{draft.length === 1 ? '1 scelto' : `${draft.length} scelti`}</Text>
          <Button label="Togli tutti" variant="plain" size="small" onPress={() => setDraft([])} />
        </View>
      ) : null}

      {filtered.length === 0 ? (
        <Text style={s.none}>{query ? 'Nessun allievo trovato.' : 'Nessun allievo disponibile.'}</Text>
      ) : (
        shown.map((o) => {
          const selected = draft.includes(o.value);
          const meta = [o.examReady ? "Pronto per l'esame" : null, o.license ? pathPhrase(o.license) : null, o.subtitle]
            .filter(Boolean)
            .join(' · ');
          return (
            <PickRow
              key={o.value}
              leading={<Face userId={o.value} name={o.label} size={ab(48)} />}
              label={o.label}
              sub={meta || null}
              trailing={<Checkbox on={selected} />}
              onPress={() => toggle(o.value)}
              testID="exam-student-option"
            />
          );
        })
      )}

      {hidden > 0 ? <Text style={s.more}>Altri {hidden} allievi: scrivi per cercare.</Text> : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  clearRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: ab(8) },
  count: { ...V2_TYPE.meta },
  none: { ...V2_TYPE.callout, textAlign: 'center', paddingVertical: ab(32) },
  more: { ...V2_TYPE.meta, marginTop: ab(12), textAlign: 'center' },
});
