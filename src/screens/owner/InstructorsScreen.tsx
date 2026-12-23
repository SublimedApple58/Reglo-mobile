import React, { useCallback, useMemo } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Cascade, CascadeItem, IconButton, ListRow, ListSection, PushPage, SkListSection, SkRows } from '../../components/v2';
import { useInstructorsList, useInstructorsOverview } from '../../hooks/queries/useInstructors';
import { PersonRow } from '../../owner/PersonRow';
import { absenceText, nextAbsence } from '../../owner/instructors';
import { V2, V2_TYPE, ab } from '../../theme/v2';

/**
 * «Istruttori» del titolare (piano titolare/001 fase 2) — Impostazioni › Istruttori del web. Lista di persone come
 * Messaggi di Airbnb: volto, nome, sotto la cosa che conta oggi (malattia o ferie in corso o in arrivo, se no il
 * telefono). Tocco → scheda istruttore (push: lista lunga, nessun elemento che cresce nel dettaglio).
 * Gli istruttori non attivi stanno in fondo, sotto il loro titolo.
 */
export function InstructorsScreen() {
  const router = useRouter();
  const list = useInstructorsList();
  const overview = useInstructorsOverview();
  const [pulling, setPulling] = React.useState(false);

  const onPull = () => {
    setPulling(true);
    void Promise.all([list.refetch(), overview.refetch()]).finally(() => setPulling(false));
  };

  const rows = useMemo(() => {
    const blocks = overview.data?.blocks ?? [];
    const byName = [...(list.data ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'it'));
    const map = (i: (typeof byName)[number]) => {
      const abs = nextAbsence(blocks, i.id);
      return { id: i.id, userId: i.userId ?? null, name: i.name, sub: abs ? absenceText(abs) : i.phone?.trim() || null };
    };
    return {
      active: byName.filter((i) => i.status !== 'inactive').map(map),
      inactive: byName.filter((i) => i.status === 'inactive').map(map),
    };
  }, [list.data, overview.data]);

  const open = useCallback(
    (id: string) => {
      const who = list.data?.find((i) => i.id === id);
      router.push({ pathname: '/(tabs)/more/instructor', params: { id, name: who?.name ?? '' } } as never);
    },
    [router, list.data],
  );

  const empty = !list.isLoading && rows.active.length === 0 && rows.inactive.length === 0;

  return (
    <PushPage
      title="Istruttori"
      testID="owner-instructors"
      right={<IconButton icon="add" onPress={() => router.push('/(tabs)/more/instructor-add' as never)} label="Aggiungi istruttore" testID="owner-instructors-add" />}
      scrollProps={{ refreshControl: <RefreshControl refreshing={pulling} onRefresh={onPull} tintColor={V2.ink3} /> }}
    >
      <Cascade still={!!list.data} pending={list.isLoading}>
        <CascadeItem
          index={0}
          bones={
            <>
              <SkListSection first title={false} rows={[1, 1]} />
              <View style={s.top}>
                <SkRows n={4} avatar={48} />
              </View>
            </>
          }
        >
          {/* Pagine del team che sul web stanno fuori dalle Impostazioni (Utenti, Ore guida): qui, sopra le persone. */}
          <ListSection first>
            <ListRow icon="person" label="Utenti" onPress={() => router.push('/(tabs)/more/staff' as never)} testID="more-staff" />
            <ListRow icon="chart" label="Ore di guida del team" onPress={() => router.push('/(tabs)/more/team-hours' as never)} testID="more-team-hours" />
          </ListSection>
          <View style={s.top}>
            {empty ?<Text style={s.empty}>Non ci sono ancora istruttori. Aggiungili col +.</Text> : null}
            {rows.active.map((r) => (
              <PersonRow key={r.id} {...r} onOpen={open} testID={`instructor-row-${r.id}`} />
            ))}
            {rows.inactive.length ? (
              <>
                <Text style={s.section}>Non attivi</Text>
                {rows.inactive.map((r) => (
                  <PersonRow key={r.id} {...r} onOpen={open} testID={`instructor-row-${r.id}`} />
                ))}
              </>
            ) : null}
          </View>
        </CascadeItem>
      </Cascade>
    </PushPage>
  );
}

const s = StyleSheet.create({
  top: { marginTop: ab(16) }, // sotto le righe «Utenti» e «Ore di guida del team»
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(32), marginBottom: 4 },
  empty: { ...V2_TYPE.callout, marginTop: ab(16) },
});
