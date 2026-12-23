import React, { useEffect, useMemo, useState } from 'react';
import { Image, RefreshControl, StyleSheet, Text, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Cascade, CascadeItem, ListRow, ListSection, PushPage, SkBars, SkBigNumber, SkSectionTitle, SkStatBox, StatBox } from '../components/v2';
import { V2, V2_TYPE, ab } from '../theme/v2';
import { V2_FONT } from '../theme/fonts';
import { VITA_ART } from '../theme/vitaArt';
import { useInstructorHours } from '../hooks/queries/useInstructorHours';
import { useSession } from '../context/SessionContext';
import { hoursPeriodStore } from '../stores/hoursPeriodStore';
import type { InstructorHoursBucket } from '../types/regloApi';

const pad = (n: number) => String(n).padStart(2, '0');
const isoOfDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d: Date, n: number) => { const c = new Date(d); c.setDate(c.getDate() + n); return c; };
const MONTHS = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
const MONTHS_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

const fmtShort = (isoStr: string) => {
  const [, m, d] = isoStr.split('-').map(Number);
  return `${d} ${MONTHS_SHORT[m - 1]}`;
};

function currentWeek() {
  const today = new Date();
  const dow = (today.getDay() + 6) % 7;
  const monday = addDays(today, -dow);
  return { from: isoOfDate(monday), to: isoOfDate(addDays(monday, 6)) };
}

function periodPresets() {
  const today = new Date();
  const dow = (today.getDay() + 6) % 7;
  const monday = addDays(today, -dow);
  const mFirst = new Date(today.getFullYear(), today.getMonth(), 1);
  const mLast = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  return {
    week: { from: isoOfDate(monday), to: isoOfDate(addDays(monday, 6)) },
    month: { from: isoOfDate(mFirst), to: isoOfDate(mLast) },
    last30: { from: isoOfDate(addDays(today, -29)), to: isoOfDate(today) },
  };
}

function formatPeriodLabel(from: string, to: string): string {
  const p = periodPresets();
  if (from === p.week.from && to === p.week.to) return 'Questa settimana';
  if (from === p.month.from && to === p.month.to) {
    const [, m] = from.split('-').map(Number);
    return `${MONTHS[m - 1]} ${from.slice(0, 4)}`;
  }
  if (from === p.last30.from && to === p.last30.to) return 'Ultimi 30 giorni';
  if (from === to) return fmtShort(from);
  return `${fmtShort(from)} – ${fmtShort(to)}`;
}

function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/** Numero protagonista: «11 h 30», «45 min», «6 h». */
function heroParts(minutes: number): { value: string; unit: string } {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return { value: String(m), unit: 'min' };
  if (m === 0) return { value: String(h), unit: 'h' };
  return { value: String(h), unit: `h ${pad(m)}` };
}

const COLUMN_HEIGHT = 132;

function BucketColumn({
  bucket, maxMinutes, isToday, showValue,
}: { bucket: InstructorHoursBucket; maxMinutes: number; isToday: boolean; showValue: boolean }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(maxMinutes > 0 ? bucket.totalMinutes / maxMinutes : 0, { duration: 300, reduceMotion: ReduceMotion.Never });
  }, [bucket.totalMinutes, maxMinutes, progress]);
  const barStyle = useAnimatedStyle(() => ({ height: progress.value * COLUMN_HEIGHT }));

  const isEmpty = bucket.totalMinutes === 0;
  const outsideFrac = bucket.totalMinutes > 0
    ? Math.min(bucket.outsideWorkingHoursMinutes / bucket.totalMinutes, 1) : 0;

  return (
    <View style={s.column}>
      {showValue && !isEmpty ? <Text style={s.colValue}>{formatMinutes(bucket.totalMinutes)}</Text> : <View style={s.colValueSlot} />}
      <View style={s.colTrack}>
        {isEmpty ? (
          <View style={s.colEmpty} />
        ) : (
          <Animated.View style={[s.bar, barStyle]}>
            {outsideFrac > 0 ? <View style={[s.barOutside, { flex: outsideFrac }]} /> : null}
            <View style={[s.barInside, { flex: Math.max(1 - outsideFrac, 0.0001) }]} />
          </Animated.View>
        )}
      </View>
      <Text style={[s.colLabel, isToday && s.colLabelToday]} numberOfLines={1}>{bucket.label}</Text>
    </View>
  );
}

/**
 * «Ore di guida» — v2 (12/12/2026), pagina spinta (`PushPage`): titolo a
 * sinistra; il periodo come riga di dettaglio (apre il foglio del periodo);
 * il totale grande come il voto del Pagellino (numero 56/600, riga grigia
 * sotto), i due numeri nel riquadro grigio a colonne (`StatBox`), il grafico
 * piatto senza card. Barre nere = in orario, grigie = fuori orario (detto
 * nella nota sotto, niente pallini colorati).
 */
export const InstructorHoursScreen = () => {
  const router = useRouter();
  // Piano titolare/001 fase 2: il titolare la apre per un istruttore (dalla scheda o dalle ore del team), col periodo
  // che stava guardando. Senza parametri = le proprie ore, settimana in corso.
  const params = useLocalSearchParams<{ instructorId?: string; name?: string; from?: string; to?: string }>();
  const { instructorId: myInstructorId } = useSession();
  const forId = params.instructorId && params.instructorId !== myInstructorId ? params.instructorId : null;
  const forName = forId ? (params.name ?? '').trim() || null : null;
  // Sempre un id: il titolare-istruttore senza id riceverebbe TUTTI gli istruttori (e qui si legge il primo).
  const hoursId = forId ?? myInstructorId ?? null;
  const [period, setPeriod] = useState(() =>
    params.from && params.to ? { from: params.from, to: params.to } : currentWeek(),
  );

  const { data, isLoading, isError, refetch } = useInstructorHours(period.from, period.to, hoursId);
  // La rotella del «tira per aggiornare» solo quando tira l'utente: il
  // ricaricamento in sottofondo all'apertura resta muto (zero rotelle, §4.3).
  const [pulling, setPulling] = useState(false);
  const onPull = () => {
    setPulling(true);
    void refetch().finally(() => setPulling(false));
  };

  const periodLabel = useMemo(() => formatPeriodLabel(period.from, period.to), [period]);
  const todayISO = useMemo(() => isoOfDate(new Date()), []);
  const currentWeekMonday = useMemo(() => currentWeek().from, []);

  // Giro «memorabile»: sulla settimana in corso, una frase di confronto con la
  // settimana prima fino allo stesso giorno (mai «meno di…»).
  const isThisWeek = period.from === currentWeekMonday;
  const cmp = useMemo(() => {
    const today = new Date();
    const monday = new Date(`${currentWeekMonday}T00:00:00`);
    return { prevFrom: isoOfDate(addDays(monday, -7)), prevTo: isoOfDate(addDays(today, -7)) };
  }, [currentWeekMonday]);
  const soFar = useInstructorHours(isThisWeek ? currentWeekMonday : '', isThisWeek ? todayISO : '', hoursId);
  const prevWeek = useInstructorHours(isThisWeek ? cmp.prevFrom : '', isThisWeek ? cmp.prevTo : '', hoursId);
  const compare = (() => {
    if (!isThisWeek || !soFar.data || !prevWeek.data) return null;
    const diff = soFar.data.total.totalMinutes - prevWeek.data.total.totalMinutes;
    if (diff >= 30) return `${formatMinutes(diff)} in più della settimana scorsa a questo punto`;
    if (Math.abs(diff) < 30 && soFar.data.total.totalMinutes > 0) return 'Come la settimana scorsa a questo punto';
    return null;
  })();

  const openPicker = () => {
    hoursPeriodStore.set({
      from: period.from,
      to: period.to,
      onApply: (from, to) => setPeriod({ from, to }),
    });
    router.push('/(tabs)/more/hours-period');
  };

  const maxBucketMinutes = useMemo(
    () => (data ? Math.max(...data.buckets.map((b) => b.totalMinutes), 1) : 1),
    [data],
  );
  const showBarValues = !!data && data.buckets.length <= 8;

  const chartNote = data
    ? [
        data.workingHoursStart && data.workingHoursEnd
          ? `Orario di lavoro ${data.workingHoursStart}–${data.workingHoursEnd}.`
          : null,
        data.total.outsideWorkingHoursMinutes > 0 ? 'In grigio le ore fuori orario.' : null,
      ]
        .filter(Boolean)
        .join(' ')
    : '';

  return (
    <PushPage
      title="Ore di guida"
      lead={forName}
      testID="instructor-hours"
      scrollProps={{ refreshControl: <RefreshControl refreshing={pulling} onRefresh={onPull} tintColor={V2.ink3} /> }}
    >
      <ListSection flush first detail style={s.period}>
        <ListRow label="Periodo" subtitle={periodLabel} chevron onPress={openPicker} testID="hours-period-row" />
      </ListSection>

      {/* Piano 013: ossi con l'impalcatura vera (totale, riquadro dei numeri, colonne) finché il periodo non è
          caricato, poi una dissolvenza di 200 ms. La cascata riparte a ogni periodo (key): tornano gli ossi. */}
      <Cascade key={`${period.from}|${period.to}`} pending={isLoading}>
      {isError && !data ? (
        <Text style={s.lead}>Ore non caricate. Trascina verso il basso per riprovare.</Text>
      ) : !isLoading && (!data || data.total.totalMinutes === 0) ? (
        // Stato vuoto a tutta pagina (§3.4): icona 3D grande, titolo, una riga.
        <CascadeItem index={0}>
        <View style={s.empty}>
          <Image source={VITA_ART.orologio} style={s.emptyArt} resizeMode="contain" />
          <Text style={s.emptyTitle}>Nessuna guida nel periodo</Text>
          <Text style={s.emptyText}>Le ore di guida compaiono qui dopo le lezioni completate.</Text>
        </View>
        </CascadeItem>
      ) : (
        <>
          <CascadeItem index={0} bones={<SkBigNumber top={ab(24)} />}>
          {data ? (
          <View style={s.hero}>
            <Text style={s.big}>
              {heroParts(data.total.totalMinutes).value}
              <Text style={s.bigUnit}>{` ${heroParts(data.total.totalMinutes).unit}`}</Text>
            </Text>
            <Text style={s.caption}>
              {`${data.total.appointmentCount} ${data.total.appointmentCount === 1 ? 'guida' : 'guide'} · ${periodLabel.toLowerCase()}`}
            </Text>
            {compare ? <Text style={s.caption}>{compare}</Text> : null}
            {data.total.theoryMinutes > 0 ? (
              <Text style={s.caption}>Lezione teorica · {formatMinutes(data.total.theoryMinutes)}</Text>
            ) : null}
          </View>
          ) : null}
          </CascadeItem>

          <CascadeItem index={1} bones={<SkStatBox cols={2} top={ab(24)} />}>
          {data ? (
          <StatBox
            style={s.stats}
            items={[
              { value: formatMinutes(Math.max(data.total.totalMinutes - data.total.outsideWorkingHoursMinutes, 0)), label: forId ? 'Nei suoi orari' : 'Nei tuoi orari' },
              { value: formatMinutes(data.total.outsideWorkingHoursMinutes), label: 'Fuori orario' },
            ]}
          />
          ) : null}
          </CascadeItem>

          <CascadeItem
            index={2}
            bones={
              <View>
                <SkSectionTitle w={170} style={s.boneSection} />
                <SkBars n={data?.buckets.length ?? 7} height={COLUMN_HEIGHT} />
              </View>
            }
          >
          {data ? (
          <>
          <Text style={s.section}>{data.granularity === 'day' ? 'Giorno per giorno' : 'Settimana per settimana'}</Text>
          <View style={s.chartRow}>
            {data.buckets.map((b) => {
              const isToday = data.granularity === 'day' ? b.startDate === todayISO : b.startDate === currentWeekMonday;
              return <BucketColumn key={b.key} bucket={b} maxMinutes={maxBucketMinutes} isToday={isToday} showValue={showBarValues} />;
            })}
          </View>
          {chartNote ? <Text style={s.foot}>{chartNote}</Text> : null}
          </>
          ) : null}
          </CascadeItem>
        </>
      )}
      </Cascade>
    </PushPage>
  );
};

const s = StyleSheet.create({
  period: { marginTop: ab(16) },
  lead: { ...V2_TYPE.callout, marginTop: ab(24) },
  empty: { alignItems: 'center', paddingTop: ab(48) },
  emptyArt: { width: 132, height: 132 },
  emptyTitle: { ...V2_TYPE.headline, marginTop: ab(16), textAlign: 'center' },
  emptyText: { ...V2_TYPE.callout, marginTop: ab(6), textAlign: 'center' },
  // Il totale come il voto del Pagellino: numero grande 56/600, righe grigie sotto.
  hero: { marginTop: ab(24) },
  big: { fontFamily: V2_FONT.semibold, fontSize: ab(56), lineHeight: ab(64), letterSpacing: -1.5, color: V2.ink },
  bigUnit: { fontFamily: V2_FONT.semibold, fontSize: ab(24), letterSpacing: -0.5, color: V2.ink },
  caption: { ...V2_TYPE.callout, marginTop: ab(4) },
  stats: { marginTop: ab(24) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(32), marginBottom: ab(16) },
  boneSection: { marginTop: ab(32), marginBottom: ab(16) },
  chartRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 5, height: COLUMN_HEIGHT + 40 },
  column: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  colTrack: { width: '100%', height: COLUMN_HEIGHT, justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '58%', borderTopLeftRadius: 4, borderTopRightRadius: 4, minHeight: 4, overflow: 'hidden', flexDirection: 'column' },
  barInside: { width: '100%', backgroundColor: V2.ink },
  barOutside: { width: '100%', backgroundColor: '#CECECE' },
  colEmpty: { width: '58%', height: 4, borderRadius: 2, backgroundColor: V2.fill },
  colValueSlot: { height: 16 },
  colValue: { ...V2_TYPE.footnote, fontSize: 11, lineHeight: 16, fontVariant: ['tabular-nums'] },
  colLabel: { ...V2_TYPE.footnote, fontSize: 12, lineHeight: 16, color: V2.ink3 },
  colLabelToday: { color: V2.ink, fontFamily: V2_FONT.semibold },
  foot: { ...V2_TYPE.meta, marginTop: ab(16) },
});
