import React, { useCallback, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Cascade, CascadeItem, ListRow, ListSection, PushPage, SkBigNumber, SkRows, SkStatBox, StatBox } from '../../components/v2';
import { useInstructorsList, useTeamHours } from '../../hooks/queries/useInstructors';
import { PersonRow } from '../../owner/PersonRow';
import { formatMinutes, heroParts, periodLabel, periodPresets } from '../../owner/instructors';
import { hoursPeriodStore } from '../../stores/hoursPeriodStore';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

/**
 * «Ore di guida del team» (piano titolare/001 fase 2) — Ore guida del web. Stessa pagina di «Ore di guida»
 * dell'istruttore: periodo (foglio `hours-period`), totale grande, riquadro dei numeri; sotto una riga per istruttore
 * con le sue ore a destra (dal più impegnato). Tocco → «Ore di guida» di quell'istruttore col grafico (push).
 */
export function TeamHoursScreen() {
  const router = useRouter();
  const [period, setPeriod] = useState(() => periodPresets().month);
  const { data, isLoading, isError, refetch } = useTeamHours(period.from, period.to);
  // Le foto dei volti: dall'elenco istruttori in cache (le ore non portano l'id utente).
  const instructors = useInstructorsList();
  const userIdOf = useMemo(() => new Map((instructors.data ?? []).map((i) => [i.id, i.userId ?? null])), [instructors.data]);
  const [pulling, setPulling] = useState(false);
  const onPull = () => {
    setPulling(true);
    void refetch().finally(() => setPulling(false));
  };

  const label = useMemo(() => periodLabel(period.from, period.to), [period]);
  const rows = useMemo(
    () => [...(data ?? [])].sort((a, b) => b.total.totalMinutes - a.total.totalMinutes || a.instructorName.localeCompare(b.instructorName, 'it')),
    [data],
  );
  const total = useMemo(
    () => rows.reduce(
      (acc, r) => ({
        minutes: acc.minutes + r.total.totalMinutes,
        outside: acc.outside + r.total.outsideWorkingHoursMinutes,
        count: acc.count + r.total.appointmentCount,
      }),
      { minutes: 0, outside: 0, count: 0 },
    ),
    [rows],
  );

  const openPicker = () => {
    hoursPeriodStore.set({ from: period.from, to: period.to, onApply: (from, to) => setPeriod({ from, to }) });
    router.push('/(tabs)/more/hours-period');
  };
  const open = useCallback(
    (id: string) => {
      const r = rows.find((x) => x.instructorId === id);
      router.push({ pathname: '/(tabs)/more/instructor-hours', params: { instructorId: id, name: r?.instructorName ?? '', from: period.from, to: period.to } } as never);
    },
    [rows, router, period],
  );

  const hero = heroParts(total.minutes);

  return (
    <PushPage
      title="Ore di guida del team"
      testID="team-hours"
      scrollProps={{ refreshControl: <RefreshControl refreshing={pulling} onRefresh={onPull} tintColor={V2.ink3} /> }}
    >
      <ListSection flush first detail style={s.period}>
        <ListRow label="Periodo" subtitle={label} chevron onPress={openPicker} testID="team-hours-period" />
      </ListSection>

      <Cascade key={`${period.from}|${period.to}`} pending={isLoading}>
        {isError && !data ? (
          <Text style={s.lead}>Ore non caricate. Trascina verso il basso per riprovare.</Text>
        ) : (
          <>
            <CascadeItem index={0} bones={<SkBigNumber top={ab(24)} />}>
              <View style={s.hero}>
                <Text style={s.big}>
                  {hero.value}
                  <Text style={s.bigUnit}>{` ${hero.unit}`}</Text>
                </Text>
                <Text style={s.caption}>{`${total.count} ${total.count === 1 ? 'guida' : 'guide'} · ${label.toLowerCase()}`}</Text>
              </View>
            </CascadeItem>
            <CascadeItem index={1} bones={<SkStatBox cols={2} top={ab(24)} />}>
              <StatBox
                style={s.stats}
                items={[
                  { value: formatMinutes(Math.max(total.minutes - total.outside, 0)), label: 'In orario' },
                  { value: formatMinutes(total.outside), label: 'Fuori orario' },
                ]}
              />
            </CascadeItem>
            <CascadeItem index={2} bones={<View style={s.listBones}><SkRows n={4} avatar={48} /></View>}>
              <Text style={s.section}>Per istruttore</Text>
              {rows.map((r) => (
                <PersonRow
                  key={r.instructorId}
                  id={r.instructorId}
                  userId={userIdOf.get(r.instructorId) ?? null}
                  name={r.instructorName}
                  sub={`${r.total.appointmentCount} ${r.total.appointmentCount === 1 ? 'guida' : 'guide'}`}
                  value={r.total.totalMinutes ? formatMinutes(r.total.totalMinutes) : '0h'}
                  onOpen={open}
                  testID={`team-hours-row-${r.instructorId}`}
                />
              ))}
            </CascadeItem>
          </>
        )}
      </Cascade>
    </PushPage>
  );
}

const s = StyleSheet.create({
  period: { marginTop: ab(16) },
  lead: { ...V2_TYPE.callout, marginTop: ab(24) },
  hero: { marginTop: ab(24) },
  big: { fontFamily: V2_FONT.semibold, fontSize: ab(56), lineHeight: ab(64), letterSpacing: -1.5, color: V2.ink },
  bigUnit: { fontFamily: V2_FONT.semibold, fontSize: ab(24), letterSpacing: -0.5, color: V2.ink },
  caption: { ...V2_TYPE.callout, marginTop: ab(4) },
  stats: { marginTop: ab(24) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(32), marginBottom: 4 },
  listBones: { marginTop: ab(60) },
});
