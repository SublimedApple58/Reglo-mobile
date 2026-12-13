import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Face, FormSheet, PickRow, SearchField } from '../../../src/components/v2';
import { swapStore } from '../../../src/stores/swapStore';
import type { AutoscuolaAppointmentWithRelations } from '../../../src/types/regloApi';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';

const capitalize = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t);
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export default function SwapLessonScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(swapStore.subscribe, swapStore.get);
  const [search, setSearch] = useState('');

  const candidates = data?.candidates ?? [];

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? candidates.filter((a) =>
          `${a.student?.firstName ?? ''} ${a.student?.lastName ?? ''}`.toLowerCase().includes(q),
        )
      : candidates;
    const groups: Array<{ title: string; data: AutoscuolaAppointmentWithRelations[] }> = [];
    let key = '';
    let bucket: AutoscuolaAppointmentWithRelations[] = [];
    for (const appt of filtered) {
      const k = new Date(appt.startsAt).toLocaleDateString('it-IT', { weekday: 'short', day: '2-digit', month: 'short' });
      if (k !== key) {
        if (bucket.length) groups.push({ title: key, data: bucket });
        key = k;
        bucket = [appt];
      } else {
        bucket.push(appt);
      }
    }
    if (bucket.length) groups.push({ title: key, data: bucket });
    return groups;
  }, [candidates, search]);

  const confirmSwap = (appt: AutoscuolaAppointmentWithRelations) => {
    if (!data) return;
    const targetName = `${appt.student?.firstName ?? ''} ${appt.student?.lastName ?? ''}`.trim() || 'Allievo';
    Alert.alert(
      'Conferma scambio',
      `Scambiare ${data.sourceName} con ${targetName}?`,
      [
        { text: 'Annulla', style: 'cancel' },
        {
          text: 'Scambia',
          onPress: async () => {
            const ok = await data.onSwap(appt);
            if (ok) router.back();
          },
        },
      ],
    );
  };

  // v2 (13/12/2026): da «Altre azioni» → «Scambia guida» del foglio «Guida»
  // (foglio sopra foglio). Titolo a sinistra, ricerca v2 oltre 8 guide, guide
  // per giorno: volto 48, nome, veicolo in grigio, orario a destra. Il tocco
  // chiede conferma (avviso nativo) e scambia.
  return (
    <FormSheet title="Scambia con" testID="swap-lesson-sheet">
      {candidates.length > 8 ? (
        <View style={s.search}>
          <SearchField placeholder="Cerca allievo" value={search} onChangeText={setSearch} />
        </View>
      ) : null}

      {grouped.length === 0 ? (
        <Text style={s.empty}>{search ? 'Nessun allievo trovato.' : 'Nessuna guida da scambiare.'}</Text>
      ) : (
        grouped.map((section, gi) => (
          <View key={section.title}>
            <Text style={[s.group, gi === 0 && candidates.length <= 8 && s.groupFirst]}>{capitalize(section.title)}</Text>
            {section.data.map((appt) => {
              const start = new Date(appt.startsAt);
              const end = appt.endsAt ? new Date(appt.endsAt) : new Date(start.getTime() + 60 * 60 * 1000);
              const name = `${appt.student?.firstName ?? ''} ${appt.student?.lastName ?? ''}`.trim();
              return (
                <PickRow
                  key={appt.id}
                  leading={<Face userId={appt.student?.id ?? null} name={name || '?'} size={ab(48)} />}
                  label={name || 'Allievo'}
                  sub={data?.vehiclesEnabled && appt.vehicle?.name ? appt.vehicle.name : null}
                  trailing={<Text style={s.time}>{hhmm(start)} – {hhmm(end)}</Text>}
                  onPress={() => confirmSwap(appt)}
                  testID={`swap-option-${appt.id}`}
                />
              );
            })}
          </View>
        ))
      )}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  search: { marginTop: ab(4) },
  group: { ...V2_TYPE.rowTitle, color: V2.ink2, marginTop: ab(24), marginBottom: ab(4) },
  groupFirst: { marginTop: ab(4) },
  empty: { ...V2_TYPE.callout, paddingTop: ab(4) },
  time: { ...V2_TYPE.body, fontVariant: ['tabular-nums'] },
});
