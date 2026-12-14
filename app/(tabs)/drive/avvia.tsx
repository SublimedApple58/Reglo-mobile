import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';

import { Bone, Cascade, CascadeItem, FormSheet, SearchField, SkeletonPulse } from '../../../src/components/v2';
import { PersonRowV2 } from '../../../src/components/road/RoadRowsV2';
import { V2_TYPE, ab } from '../../../src/theme/v2';
import { matchesPersonSearch } from '../../../src/utils/peopleSearch';
import { roadFreePreselect } from '../../../src/road/freeStartStore';
import { prefetchPlan } from '../../../src/road/planStore';
import { detailOf, useAvvioData, type Person } from '../../../src/road/avvioParts';
import {
  AVVIO_ALLIEVO_ROUTE,
  AVVIO_PARTI_ROUTE,
  avvioStore,
  hasRoadHistory,
  roadStudentData,
  warmRoadStudents,
} from '../../../src/road/avvioFlow';

/**
 * REG-662 (piano 005) — avvio guida, foglio 1 di 3: «Con chi guidi?».
 * Ricerca in cima, «Suggeriti» (i tre di oggi col motivo del server), poi
 * tutti gli allievi in ordine alfabetico (FlatList del foglio, gruppi per
 * lettera). Il tocco spinge sopra il foglio 2 «<Nome> su Road», o il 3 se
 * l'allievo non ha ancora niente su Road. Trascinando giù si torna qui.
 */
export default function AvviaGuidaSheet() {
  const router = useRouter();
  const data = useAvvioData();
  const { options, students, minutes, byId, blocked } = data;
  const [query, setQuery] = useState('');
  // Piano 006 punto 4: allievi già in memoria → entrata breve; arrivati dopo → a cascata al posto dello scheletro.
  const studentsAtMount = useRef(!!students).current;
  // La home non preseleziona più nessuno: si svuota per i vecchi percorsi.
  useState(() => roadFreePreselect.take());

  const suggested: Person[] = useMemo(() => {
    const sugg = options?.suggestions?.slice(0, 3) ?? [];
    if (sugg.length) {
      return sugg.map((x) => ({ id: x.id, name: x.name, detail: blocked.has(x.id) ? 'Prenotazioni bloccate' : x.reason, sortKey: '' }));
    }
    return (options?.recentStudents ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      detail: detailOf(byId.get(r.id), minutes[r.id], blocked.has(r.id)),
      sortKey: '',
    }));
  }, [options, byId, minutes, blocked]);

  // Road dei suggeriti pronta prima del tocco (decide se c'è il foglio 2) e i loro giri.
  const suggestedKey = suggested.map((p) => p.id).join(',');
  useEffect(() => {
    const ids = suggestedKey ? suggestedKey.split(',') : [];
    const stop = warmRoadStudents(ids);
    for (const id of ids) prefetchPlan(id, options?.defaultDuration ?? 60);
    return stop;
  }, [suggestedKey, options?.defaultDuration]);

  const everyone: Person[] = useMemo(
    () =>
      (students ?? [])
        .filter((st) => st.status !== 'inactive' && st.studentPhase !== 'PATENTATO')
        .map((st) => {
          const name = `${st.firstName} ${st.lastName}`.trim();
          return { id: st.id, name, detail: detailOf(st, minutes[st.id], blocked.has(st.id)), sortKey: name.toLocaleLowerCase('it') };
        })
        .sort((a, b) => a.sortKey.localeCompare(b.sortKey, 'it')),
    [students, minutes, blocked],
  );

  const pick = useCallback(
    (id: string) => {
      Haptics.selectionAsync().catch(() => undefined);
      avvioStore.set({ studentId: id, lesson: null });
      // Senza niente su Road (già saputo) si salta il foglio 2.
      const known = roadStudentData(id);
      router.push((known !== undefined && !hasRoadHistory(known) ? AVVIO_PARTI_ROUTE : AVVIO_ALLIEVO_ROUTE) as never);
    },
    [router],
  );

  const q = query.trim();

  if (!options) {
    return (
      <FormSheet title="Con chi guidi?">
        <PeopleSkeleton />
      </FormSheet>
    );
  }

  const shownAll = q ? everyone.filter((p) => matchesPersonSearch(p.name, q)) : everyone;
  const groups: PickGroup[] = [];
  if (!q && suggested.length) groups.push({ key: 'sugg', title: options.suggestions?.length ? 'Suggeriti' : 'Le tue ultime guide', people: suggested });
  groups.push({
    key: 'all',
    head: q ? `Risultati · ${shownAll.length}` : `Tutti gli allievi${students ? ` · ${shownAll.length}` : ''}`,
    status: !students ? 'loading' : !shownAll.length ? 'empty' : undefined,
    people: [],
  });
  if (students && shownAll.length) {
    if (q) groups.push({ key: 'results', people: shownAll });
    else for (const [letter, people] of byLetter(shownAll)) groups.push({ key: `l-${letter}`, letter, people });
  }

  return (
    <Cascade fast={studentsAtMount} pending={!students}>
    <FormSheet
      title="Con chi guidi?"
      testID="road-free-pick"
      list={{
        data: groups,
        keyExtractor: (g: PickGroup) => g.key,
        // Solo i gruppi di allievi entrano a cascata: suggeriti e intestazioni ci sono già.
        renderItem: ({ item, index }: { item: PickGroup; index: number }) =>
          item.letter !== undefined || item.key === 'results' ? (
            <CascadeItem index={index}><PickGroupView group={item} onPick={pick} /></CascadeItem>
          ) : (
            <PickGroupView group={item} onPick={pick} />
          ),
        initialNumToRender: 4,
        maxToRenderPerBatch: 3,
        windowSize: 7,
      }}
    >
      <SearchField value={query} onChangeText={setQuery} placeholder="Cerca allievo" autoCapitalize="words" testID="road-free-search" />
    </FormSheet>
    </Cascade>
  );
}

/** Raggruppa per iniziale (liste «Tutti gli allievi» alla iOS). */
function byLetter(people: Person[]): Array<[string, Person[]]> {
  const groups = new Map<string, Person[]>();
  for (const p of people) {
    const letter = p.sortKey[0]?.toUpperCase() ?? '#';
    groups.set(letter, [...(groups.get(letter) ?? []), p]);
  }
  return [...groups.entries()];
}

type PickGroup = {
  key: string;
  title?: string;
  head?: string;
  status?: 'loading' | 'empty';
  letter?: string;
  people: Person[];
};

/** Un gruppo della lista: titolo o lettera e la sua superficie clay. */
const PickGroupView = React.memo(function PickGroupView({ group, onPick }: { group: PickGroup; onPick: (id: string) => void }) {
  if (group.head !== undefined) {
    return (
      <View>
        <Text style={s.section}>{group.head}</Text>
        {group.status === 'loading' ? (
          <PeopleSkeleton />
        ) : group.status === 'empty' ? (
          <Text style={s.empty}>Nessun allievo trovato.</Text>
        ) : null}
      </View>
    );
  }
  return (
    <View>
      {group.title ? <Text style={s.section}>{group.title}</Text> : null}
      {group.letter ? <Text style={s.letter}>{group.letter}</Text> : null}
      {group.people.map((p) => (
        <PersonRowV2 key={p.id} id={p.id} name={p.name} detail={p.detail} onPick={onPick} />
      ))}
    </View>
  );
});

/** Righe in attesa: volto e due righe, la stessa forma della lista. */
function PeopleSkeleton() {
  return (
    <SkeletonPulse>
      {[0, 1, 2].map((i) => (
        <View key={i} style={s.skRow}>
          <Bone w={ab(48)} h={ab(48)} r={ab(24)} />
          <View style={s.skTexts}>
            <Bone w="55%" h={14} />
            <Bone w="35%" h={12} style={s.skSub} />
          </View>
        </View>
      ))}
    </SkeletonPulse>
  );
}

const s = StyleSheet.create({
  section: { ...V2_TYPE.sectionTitle, paddingTop: ab(24), paddingBottom: ab(4) },
  letter: { ...V2_TYPE.meta, paddingTop: ab(16), paddingBottom: ab(2) },
  empty: { ...V2_TYPE.callout, paddingTop: ab(12) },
  skRow: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(10) },
  skTexts: { flex: 1 },
  skSub: { marginTop: 8 },
});
