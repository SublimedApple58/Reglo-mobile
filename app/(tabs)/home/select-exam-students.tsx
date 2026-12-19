import React, { memo, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { examStudentsStore, type ExamStudentOption } from '../../../src/stores/examStudentsStore';
import { Button, Checkbox, Face, FormSheet, PickRow, SearchField } from '../../../src/components/v2';
import { V2_TYPE, ab } from '../../../src/theme/v2';
import { pathPhrase } from '../../../src/utils/license';
import * as Haptics from '../../../src/utils/haptics';

const normalize = (v: string) => v.trim().toLowerCase();
/** Righe mostrate al massimo: oltre, si chiede di scrivere per cercare. */
const MAX_ROWS = 80;

/**
 * Scelta multipla degli allievi (esame, guida di gruppo) — REG-639 clay: il
 * form sheet unico che scorre da sé, ricerca clay sopra, righe con la spunta
 * nera a destra. Lo stato (pronto, patente, gruppo) è testo nel sottotitolo,
 * niente pillole. Le righe sono un `.map` dentro il foglio (niente lista
 * interna), limitate alle prime MAX_ROWS corrispondenze.
 *
 * Piano 022 (E), Tiziano 19/12/2026: al tocco la riga resta al suo posto e
 * cambia solo la spunta (200 ms, haptic leggero). L'ordine non dipende dalla
 * scelta (mai «i selezionati in cima») e la fascia «N scelti · Togli tutti»
 * è sempre montata: non entra spingendo giù l'elenco. Righe memo: il tocco
 * ridisegna solo la riga toccata.
 */
export default function SelectExamStudentsScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(examStudentsStore.subscribe, examStudentsStore.get);

  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<string[]>(data?.selectedIds ?? []);

  const options = data?.options ?? [];

  // Ordine fisso: prima il mio gruppo, poi alfabetico. La scelta non lo cambia.
  const sorted = useMemo(
    () =>
      [...options].sort((a, b) => {
        const aMine = a.isMyCluster ? 0 : 1;
        const bMine = b.isMyCluster ? 0 : 1;
        if (aMine !== bMine) return aMine - bMine;
        return a.label.localeCompare(b.label);
      }),
    [options],
  );

  const filtered = useMemo(() => {
    const needle = normalize(query);
    return needle ? sorted.filter((o) => normalize(`${o.label} ${o.subtitle ?? ''}`).includes(needle)) : sorted;
  }, [sorted, query]);

  const toggle = useCallback((value: string) => {
    Haptics.selectionAsync().catch(() => {});
    setDraft((prev) => (prev.includes(value) ? prev.filter((id) => id !== value) : [...prev, value]));
  }, []);

  const clear = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    setDraft([]);
  }, []);

  const clearOn = useSharedValue(draft.length > 0 ? 1 : 0);
  useEffect(() => {
    clearOn.value = withTiming(draft.length > 0 ? 1 : 0, { duration: 150, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
  }, [draft.length, clearOn]);
  const clearStyle = useAnimatedStyle(() => ({ opacity: clearOn.value }));

  if (!data) return <View style={s.empty} />;

  const apply = () => {
    data.onConfirm(draft);
    router.back();
  };

  const draftSet = new Set(draft);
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

      <View style={s.clearRow}>
        <Text style={s.count}>
          {draft.length === 0 ? 'Nessuno scelto' : draft.length === 1 ? '1 scelto' : `${draft.length} scelti`}
        </Text>
        <Animated.View style={clearStyle} pointerEvents={draft.length > 0 ? 'auto' : 'none'}>
          <Button label="Togli tutti" variant="plain" size="small" onPress={clear} />
        </Animated.View>
      </View>

      {filtered.length === 0 ? (
        <Text style={s.none}>{query ? 'Nessun allievo trovato.' : 'Nessun allievo disponibile.'}</Text>
      ) : (
        shown.map((o) => <StudentRow key={o.value} option={o} selected={draftSet.has(o.value)} onToggle={toggle} />)
      )}

      {hidden > 0 ? <Text style={s.more}>Altri {hidden} allievi: scrivi per cercare.</Text> : null}
    </FormSheet>
  );
}

const StudentRow = memo(function StudentRow({
  option: o,
  selected,
  onToggle,
}: {
  option: ExamStudentOption;
  selected: boolean;
  onToggle: (value: string) => void;
}) {
  const meta = [o.examReady ? "Pronto per l'esame" : null, o.license ? pathPhrase(o.license) : null, o.subtitle]
    .filter(Boolean)
    .join(' · ');
  return (
    <PickRow
      leading={<Face userId={o.value} name={o.label} size={ab(48)} />}
      label={o.label}
      sub={meta || null}
      trailing={<Checkbox on={selected} />}
      onPress={() => onToggle(o.value)}
      testID="exam-student-option"
    />
  );
});

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  clearRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: ab(8) },
  count: { ...V2_TYPE.meta },
  none: { ...V2_TYPE.callout, textAlign: 'center', paddingVertical: ab(32) },
  more: { ...V2_TYPE.meta, marginTop: ab(12), textAlign: 'center' },
});
