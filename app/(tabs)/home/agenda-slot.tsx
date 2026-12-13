import React, { useCallback, useSyncExternalStore } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';
import { Face, FormSheet, PickRow } from '../../../src/components/v2';
import { V2, ab } from '../../../src/theme/v2';
import { agendaSlotSheetStore, type AgendaSlotRow } from '../../../src/stores/agendaSlotSheetStore';
import * as Haptics from '../../../src/utils/haptics';

/**
 * La cella «+N» della griglia settimanale (09/11/2026): tutti gli impegni di
 * una fascia affollata, uno per riga con il volto dell'istruttore. Il tocco
 * chiude il foglio e poi (iOS, a foglio chiuso) apre l'impegno. Righe memo
 * nella FlatList del foglio; nessuna chiamata di rete.
 */
export default function AgendaSlotSheet() {
  const router = useRouter();
  const data = useSyncExternalStore(agendaSlotSheetStore.subscribe, agendaSlotSheetStore.get);

  const pick = useCallback(
    (key: string) => {
      const current = agendaSlotSheetStore.get();
      if (!current) return;
      Haptics.selectionAsync().catch(() => undefined);
      router.back();
      if (Platform.OS === 'ios') setTimeout(() => current.onPick(key), 380);
      else current.onPick(key);
    },
    [router],
  );

  if (!data) return <View style={s.blank} />;

  return (
    <FormSheet
      title={data.title}
      subtitle={data.subtitle}
      testID="agenda-slot-sheet"
      list={{
        data: [data.rows],
        keyExtractor: () => 'rows',
        renderItem: ({ item }: { item: AgendaSlotRow[] }) => (
          <View>
            {item.map((r) => (
              <SlotRow key={r.key} row={r} onPick={pick} />
            ))}
          </View>
        ),
      }}
    />
  );
}

/** v2: volto 48, istruttore, «Allievo · orario» in grigio, freccia (come le righe di «Con chi guidi?»). */
const SlotRow = React.memo(function SlotRow({ row, onPick }: { row: AgendaSlotRow; onPick: (key: string) => void }) {
  return (
    <PickRow
      leading={<Face userId={row.instructorUserId ?? null} name={row.instructorName} size={ab(48)} />}
      label={row.instructorName}
      sub={row.detail}
      trailing={<Ionicons name="chevron-forward" size={20} color={V2.ink2} />}
      onPress={() => onPick(row.key)}
      testID="agenda-slot-row"
    />
  );
});

const s = StyleSheet.create({
  blank: { backgroundColor: '#FFFFFF', height: 1 },
});
