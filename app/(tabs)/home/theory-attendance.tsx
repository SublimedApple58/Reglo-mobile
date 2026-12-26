import React, { memo, useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useCloseSheet } from '../../../src/components/SheetScaffold';
import { Button, Checkbox, Face, FormSheet, PickRow, SearchField, SkeletonPulse, SkPickRow, useReveal } from '../../../src/components/v2';
import { useSetTheoryAttendance, useTheoryAttendance } from '../../../src/hooks/queries/useTheoryAttendance';
import { regloApi } from '../../../src/services/regloApi';
import { blockSheetStore } from '../../../src/stores/blockSheetStore';
import { V2_TYPE, ab } from '../../../src/theme/v2';
import * as Haptics from '../../../src/utils/haptics';
import { matchesPersonSearch } from '../../../src/utils/peopleSearch';
import { attendanceNeedsSave, buildAttendancePicks, type AttendancePick } from '../../../src/utils/theoryAttendance';

/** Righe di ossi mentre i presenti non sono ancora arrivati (di solito ci sono già: li prefetcha l'agenda). */
const BONE_ROWS = 6;
const BONES: Item[] = Array.from({ length: BONE_ROWS }, (_, i) => ({ kind: 'bone', key: `bone-${i}` }));
type Item = { kind: 'bone'; key: string } | { kind: 'row'; key: string; pick: AttendancePick };

type Reveal = ReturnType<typeof useReveal>;

/**
 * REG-1004 — «Presenti» di una lezione teorica (staff), aperto dalla riga
 * «Presenti» del foglio della lezione (`BlockForm`, che semina `blockSheetStore`
 * con gli allievi dell'agenda già in memoria e il permesso).
 *
 * Form sheet nativo, la lista è la FlatList del foglio (regge decine e centinaia
 * di allievi), righe in memo: il tocco ridisegna solo la riga toccata e cambia
 * solo la casella (haptic leggero). L'ordine si fissa all'apertura e non cambia
 * più: in cima i proposti dal QR del quiz in Aula (già spuntati, «Dal quiz in
 * aula»), poi i presenti, poi la fase Teoria, gli altri, i patentati.
 * «Salva» fa la PUT dell'elenco intero (i proposti spuntati si confermano, chi
 * non è spuntato si toglie); è spento finché non c'è niente da salvare.
 */
export default function TheoryAttendanceSheet() {
  const data = useSyncExternalStore(blockSheetStore.subscribe, blockSheetStore.get);
  const blockId = data?.kind === 'theory' ? data.blockId ?? null : null;
  const attendanceQ = useTheoryAttendance(blockId);
  const putInCache = useSetTheoryAttendance();
  const loaded = !!attendanceQ.data;
  const reveal = useReveal(!loaded);

  // Elenco e scelta iniziale fissati al primo arrivo dei presenti: un rinnovo in
  // sottofondo non riordina né cambia le caselle mentre si sceglie.
  const [snap, setSnap] = useState<ReturnType<typeof buildAttendancePicks> | null>(null);
  if (!snap && attendanceQ.data && data) {
    setSnap(buildAttendancePicks(data.attendanceStudents ?? [], attendanceQ.data));
  }
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const chosen = useMemo(() => selected ?? new Set(snap?.selected ?? []), [selected, snap]);
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [closing, close] = useCloseSheet();

  const toggle = useCallback(
    (id: string) => {
      Haptics.selectionAsync().catch(() => {});
      setSelected((prev) => {
        const next = new Set(prev ?? snap?.selected ?? []);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    },
    [snap],
  );

  const items: Item[] = useMemo(() => {
    if (!snap) return BONES;
    const q = query.trim();
    const shown = q ? snap.picks.filter((p) => matchesPersonSearch(p.name, q)) : snap.picks;
    return shown.map((pick) => ({ kind: 'row', key: pick.id, pick }));
  }, [snap, query]);

  const needsSave = !!snap && attendanceNeedsSave(chosen, snap.selected, snap.proposedIds);

  const save = () => {
    if (!blockId || !snap || saving) return;
    const studentIds = [...chosen];
    setSaving(true);
    regloApi
      .saveTheoryAttendance(blockId, studentIds)
      .then((res) => {
        putInCache(blockId, res, [...new Set([...snap.selected, ...studentIds])]);
        close();
      })
      .catch((e) => {
        setSaving(false);
        Alert.alert('Errore', e instanceof Error ? e.message : 'Impossibile salvare i presenti.');
      });
  };

  if (!data || !blockId) return <View style={s.empty} />;

  const n = chosen.size;
  const showSearch = (snap?.picks.length ?? 0) > 8;

  return (
    <FormSheet
      title="Presenti"
      testID="theory-attendance-sheet"
      busy={saving}
      dirty={needsSave && !saving && !closing}
      cta={
        <Button
          label={n > 0 ? `Salva (${n})` : 'Salva'}
          busy={saving}
          disabled={!needsSave}
          onPress={save}
          testID="theory-attendance-save"
        />
      }
      list={{
        data: items,
        keyExtractor: (it: Item) => it.key,
        extraData: chosen,
        renderItem: ({ item, index }: { item: Item; index: number }) =>
          item.kind === 'bone' ? (
            <SkeletonPulse>
              <SkPickRow i={index} leading />
            </SkeletonPulse>
          ) : (
            <AttendanceRow
              pick={item.pick}
              on={chosen.has(item.pick.id)}
              onToggle={toggle}
              reveal={reveal.skeleton ? reveal : null}
              bones={reveal.skeleton && index < BONE_ROWS ? index : -1}
            />
          ),
        initialNumToRender: 12,
        maxToRenderPerBatch: 10,
        windowSize: 9,
      }}
    >
      {showSearch ? (
        <SearchField value={query} onChangeText={setQuery} placeholder="Cerca allievo" autoCapitalize="words" testID="theory-attendance-search" />
      ) : null}
      {snap && items.length === 0 ? (
        <Text style={s.none}>{query.trim() ? 'Nessun allievo trovato' : 'Nessun allievo'}</Text>
      ) : null}
    </FormSheet>
  );
}

/**
 * Una riga: volto 48, nome, sotto il percorso (o «Dal quiz in aula»), casella a
 * destra. Arrivando dai ossi, le prime righe hanno sotto il loro osso alle
 * stesse quote, che sfuma mentre la riga entra (stesso sistema del foglio della
 * guida di gruppo, design-system §4.3).
 */
const AttendanceRow = memo(function AttendanceRow({
  pick,
  on,
  onToggle,
  reveal,
  bones,
}: {
  pick: AttendancePick;
  on: boolean;
  onToggle: (id: string) => void;
  reveal: Reveal | null;
  bones: number;
}) {
  return (
    <View>
      {reveal && bones >= 0 ? (
        <Animated.View style={[StyleSheet.absoluteFill, reveal.bones]} pointerEvents="none">
          <SkPickRow i={bones} leading />
        </Animated.View>
      ) : null}
      <Animated.View style={reveal ? reveal.content : undefined}>
        <PickRow
          leading={<Face userId={pick.id} name={pick.name} size={ab(48)} />}
          label={pick.name}
          sub={pick.sub}
          trailing={<Checkbox on={on} />}
          onPress={() => onToggle(pick.id)}
          testID="theory-attendance-row"
        />
      </Animated.View>
    </View>
  );
});

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  none: { ...V2_TYPE.callout, textAlign: 'center', paddingVertical: ab(24) },
});
