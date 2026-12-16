import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';

import { Cascade, CascadeItem, FormSheet, SearchField, SkText, SkThumbRow } from '../../../src/components/v2';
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

  const shownAll = q ? everyone.filter((p) => matchesPersonSearch(p.name, q)) : everyone;
  const groups: PickGroup[] = [];
  const ready = !!options && !!students;
  if (ready && !q && suggested.length) groups.push({ key: 'sugg', title: options.suggestions?.length ? 'Suggeriti' : 'Le tue ultime guide', people: suggested });
  if (ready) groups.push({
    key: 'all',
    head: q ? `Risultati · ${shownAll.length}` : `Tutti gli allievi${students ? ` · ${shownAll.length}` : ''}`,
    status: !shownAll.length ? 'empty' : undefined,
    people: [],
  });
  if (ready && shownAll.length) {
    if (q) groups.push({ key: 'results', people: shownAll });
    else for (const [letter, people] of byLetter(shownAll)) groups.push({ key: `l-${letter}`, letter, people });
  }

  return (
    // Skeleton col sistema unico (piano 013): finché mancano opzioni o allievi un titolo e tre righe col volto;
    // poi ogni gruppo entra a cascata coi suoi ossi alle stesse quote.
    <Cascade fast={studentsAtMount} pending={!ready}>
    <FormSheet
      title="Con chi guidi?"
      testID="road-free-pick"
      list={{
        data: groups,
        keyExtractor: (g: PickGroup) => g.key,
        renderItem: ({ item, index }: { item: PickGroup; index: number }) => (
          <CascadeItem index={index + 1} bones={<GroupBones group={item} />}>
            <PickGroupView group={item} onPick={pick} />
          </CascadeItem>
        ),
        initialNumToRender: 4,
        maxToRenderPerBatch: 3,
        windowSize: 7,
      }}
    >
      <SearchField value={query} onChangeText={setQuery} placeholder="Cerca allievo" autoCapitalize="words" testID="road-free-search" />
      {ready ? null : <CascadeItem index={0} bones={<GroupBones group={{ key: 'sk', title: ' ', people: [] }} rows={3} />} />}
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
  status?: 'empty';
  letter?: string;
  people: Person[];
};

/** Un gruppo della lista: titolo o lettera e la sua superficie clay. */
const PickGroupView = React.memo(function PickGroupView({ group, onPick }: { group: PickGroup; onPick: (id: string) => void }) {
  if (group.head !== undefined) {
    return (
      <View>
        <Text style={s.section}>{group.head}</Text>
        {group.status === 'empty' ? (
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

/** Gli ossi di un gruppo alle quote vere: titolo 18/24 (24 sopra, 4 sotto) o lettera 14/18 (16 sopra, 2 sotto), righe col volto. */
function GroupBones({ group, rows }: { group: PickGroup; rows?: number }) {
  const n = rows ?? group.people.length;
  const head = group.title ?? group.head;
  return (
    <View>
      {head !== undefined ? <SkText w={170} line={24} h={16} style={s.skHead} /> : null}
      {group.letter ? <SkText w={12} line={18} h={11} style={s.skLetter} /> : null}
      {Array.from({ length: n }, (_, i) => <SkThumbRow key={i} i={i} small round lines={group.people[i] && !group.people[i].detail ? 1 : 2} />)}
    </View>
  );
}

const s = StyleSheet.create({
  section: { ...V2_TYPE.sectionTitle, paddingTop: ab(24), paddingBottom: ab(4) },
  letter: { ...V2_TYPE.meta, paddingTop: ab(16), paddingBottom: ab(2) },
  empty: { ...V2_TYPE.callout, paddingTop: ab(12) },
  skHead: { marginTop: ab(24), marginBottom: ab(4) },
  skLetter: { marginTop: ab(16), marginBottom: ab(2) },
});
