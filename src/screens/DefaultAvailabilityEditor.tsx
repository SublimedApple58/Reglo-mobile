import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useStackBase } from '../hooks/useStackBase';
import { useRangeLocations } from '../hooks/useRangeLocations';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Cascade, CascadeItem, ListRow, ListSection, SkDetailRows, SkText } from '../components/v2';
import { ToastTone } from '../components/ToastNotice';
import { DailyAvailabilityOverride, TimeRange } from '../types/regloApi';
import { timePickerStore } from '../stores/timePickerStore';
import { publishDayStore } from '../stores/publishDayStore';
import { availabilityExceptionStore } from '../stores/availabilityExceptionStore';
import { useSession } from '../context/SessionContext';
import { useDefaultAvailability } from '../hooks/queries/useDefaultAvailability';
import { useDailyOverrides } from '../hooks/queries/useDailyOverrides';
import { useSaveAvailability } from '../hooks/mutations/useSaveAvailability';
import { queryKeys } from '../hooks/queries/queryKeys';
import { V2, V2_MOTION, V2_TYPE, ab } from '../theme/v2';
import { softEnter, SOFT_SWAP_IN, SOFT_SWAP_OUT } from '../utils/motion';

// Render order Lun→Dom; values follow the backend convention 0=Sun..6=Sat.
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const DAY_FULL = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
const SHORT_DAYS = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const ITALIAN_MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

const DEFAULT_RANGE: TimeRange = { startMinutes: 540, endMinutes: 1080 };

type Schedule = Record<number, TimeRange[]>;

const pad = (n: number) => String(n).padStart(2, '0');
/** Fasce come testo: «08:00–13:00 · 14:00–19:00». */
const todayStr = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const formatExceptionDate = (dateStr: string): string => {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return `${SHORT_DAYS[date.getDay()]} ${d} ${ITALIAN_MONTHS[m - 1]}`;
};

// Stable key over the active days only, so toggled-off (empty) days don't count.
const keyOf = (s: Schedule): string =>
  JSON.stringify(
    Object.keys(s)
      .map(Number)
      .filter((d) => (s[d]?.length ?? 0) > 0)
      .sort((a, b) => a - b)
      .map((d) => [d, s[d].map((r) => [r.startMinutes, r.endMinutes])]),
  );

type Props = {
  instructorId: string;
  weeks: number;
  onToast: (text: string, tone?: ToastTone) => void;
  /** REG-794: nome (primo) dell'istruttore quando il titolare ne cura la disponibilità. */
  forName?: string;
};

/** Eccezioni mostrate prima di «Altre N». */
const FIRST_EXCEPTIONS = 5;

export const DefaultAvailabilityEditor = ({ instructorId, weeks, onToast, forName }: Props) => {
  const router = useRouter();
  // I fogli si aprono nello stack corrente (`home/` o `role/`).
  const stackBase = useStackBase();
  // REG-705c: nomi dei luoghi accanto alle fasce (solo con la funzione accesa).
  const rangeLocations = useRangeLocations();
  const queryClient = useQueryClient();
  const { activeCompanyId } = useSession();

  // ── Orari settimanali (per-weekday base) — editable local copy seeded from the
  // (cached, persisted) query; edits stay local until "Salva orari". ──
  const baseQuery = useDefaultAvailability(instructorId);
  // Dati già in cache (persistita): si parte con quelli, senza nemmeno un fotogramma di skeleton.
  const cachedAtMount = useRef(baseQuery.data ?? undefined).current;
  const [schedule, setSchedule] = useState<Schedule>(() => cachedAtMount?.scheduleByDay ?? {});
  const [loading, setLoading] = useState(() => !cachedAtMount);
  // key of last-saved schedule; '' until loaded
  const savedRef = useRef<string>(cachedAtMount ? keyOf(cachedAtMount.scheduleByDay) : '');
  const scheduleRef = useRef<Schedule>(schedule);
  scheduleRef.current = schedule;
  const overridesQuery = useDailyOverrides(instructorId);
  const saveMutation = useSaveAvailability();
  const saving = saveMutation.isPending;

  // ── Eccezioni (overrides) — straight off the query (cache-first, persisted) ──
  const overrides: DailyAvailabilityOverride[] = overridesQuery.data ?? [];
  const overridesLoading = overridesQuery.isLoading && !overridesQuery.data;

  // Seed the editable schedule from the query, unless the user has unsaved edits.
  useEffect(() => {
    if (baseQuery.isError && baseQuery.data === undefined) {
      if (savedRef.current === '') onToast('Errore caricando gli orari', 'danger');
      setLoading(false);
      return;
    }
    if (baseQuery.data === undefined) return; // still loading, no cache yet
    const dirty = savedRef.current !== '' && savedRef.current !== keyOf(scheduleRef.current);
    if (dirty) { setLoading(false); return; } // don't clobber the user's edits
    const res = baseQuery.data;
    if (res) {
      setSchedule(res.scheduleByDay);
      savedRef.current = keyOf(res.scheduleByDay);
    } else if (savedRef.current === '') {
      // New instructor: suggest Lun–Ven 09:00–18:00 (reads as dirty → prompts a save).
      const suggested: Schedule = {};
      [1, 2, 3, 4, 5].forEach((d) => { suggested[d] = [{ ...DEFAULT_RANGE }]; });
      setSchedule(suggested);
      savedRef.current = keyOf({});
    }
    setLoading(false);
  }, [baseQuery.data, baseQuery.isError, onToast]);

  // ── Time picker (shared route in role stack) ──
  const openTimePicker = useCallback(
    (current: Date, onPick: (d: Date) => void) => {
      timePickerStore.set({ selectedTime: current, onConfirm: onPick });
      router.push(`/(tabs)/${stackBase}/time-picker` as never);
    },
    [router],
  );

  // ── Per-day editor (reuses the publish-day formSheet) ──
  const openDaySheet = (day: number) => {
    const ranges = schedule[day] ?? [];
    publishDayStore.set({
      dayLabel: DAY_FULL[day],
      available: ranges.length > 0,
      ranges: ranges.length ? ranges : [{ ...DEFAULT_RANGE }],
      openTimePicker,
      onSave: (available, newRanges) => {
        setSchedule((prev) => ({ ...prev, [day]: available ? newRanges : [] }));
      },
    });
    router.push(`/(tabs)/${stackBase}/publish-day` as never);
  };

  const handleSave = async () => {
    const active = ORDER.filter((d) => (schedule[d]?.length ?? 0) > 0);
    if (!active.length) {
      onToast('Aggiungi orari ad almeno un giorno', 'danger');
      return;
    }
    for (const d of active) {
      for (const r of schedule[d]) {
        if (r.endMinutes <= r.startMinutes) {
          onToast(`Orario non valido (${DAY_FULL[d]})`, 'danger');
          return;
        }
      }
    }
    try {
      const scheduleByDay: Schedule = {};
      active.forEach((d) => { scheduleByDay[d] = schedule[d]; });

      // Representative day → flat startsAt/endsAt the backend still expects.
      const rep = schedule[active[0]][0];
      const anchor = new Date();
      anchor.setHours(0, 0, 0, 0);
      const sd = new Date(anchor);
      sd.setHours(Math.floor(rep.startMinutes / 60), rep.startMinutes % 60, 0, 0);
      const ed = new Date(anchor);
      ed.setHours(Math.floor(rep.endMinutes / 60), rep.endMinutes % 60, 0, 0);

      await saveMutation.mutateAsync({
        ownerType: 'instructor',
        ownerId: instructorId,
        startsAt: sd.toISOString(),
        endsAt: ed.toISOString(),
        weeks,
        scheduleByDay,
      });
      // Mark this as the saved baseline; the mutation invalidates
      // ['default-availability'] so the query refetches the canonical value.
      savedRef.current = keyOf(scheduleByDay);
      onToast('Orari salvati', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Errore nel salvataggio', 'danger');
    }
  };

  // ── Exceptions list (upcoming, sorted) ──
  const upcomingOverrides = useMemo(() => {
    const t = todayStr();
    return overrides
      .filter((o) => o.date.slice(0, 10) >= t)
      .sort((a, b) => a.date.slice(0, 10).localeCompare(b.date.slice(0, 10)));
  }, [overrides]);

  const [allExceptions, setAllExceptions] = useState(false);
  const shownOverrides = allExceptions ? upcomingOverrides : upcomingOverrides.slice(0, FIRST_EXCEPTIONS);
  const hiddenOverrides = upcomingOverrides.length - shownOverrides.length;

  const markedDates = useMemo(() => overrides.map((o) => o.date.slice(0, 10)), [overrides]);

  const openExceptionSheet = (override?: DailyAvailabilityOverride) => {
    availabilityExceptionStore.set({
      instructorId,
      markedDates,
      editDate: override ? override.date.slice(0, 10) : undefined,
      editRanges: override ? override.ranges : undefined,
      // A sentinel [{0,0}] override (web "giorno non disponibile") = absent too.
      editIsAbsent: override ? !override.ranges.some((r) => r.endMinutes > r.startMinutes) : undefined,
      openTimePicker,
      onSaved: () => queryClient.invalidateQueries({ queryKey: queryKeys.dailyOverrides(activeCompanyId, instructorId) }),
    });
    router.push(`/(tabs)/${stackBase}/availability-exception` as never);
  };

  const weekly = useMemo(() => {
    let mins = 0;
    let days = 0;
    for (const d of ORDER) {
      const ranges = schedule[d] ?? [];
      const m = ranges.reduce((acc, r) => acc + Math.max(0, r.endMinutes - r.startMinutes), 0);
      if (m > 0) days += 1;
      mins += m;
    }
    const h = Math.floor(mins / 60);
    const rest = mins % 60;
    return { days, label: rest ? `${h} h ${rest} min` : `${h} h` };
  }, [schedule]);

  const isDirty = !loading && savedRef.current !== '' && savedRef.current !== keyOf(schedule);

  // Piano 013: impalcatura subito (totale, binari, righe) con gli ossi dal primo fotogramma, anche sopra la
  // cache; poi una dissolvenza di 200 ms, i dati entrano a cascata (§4.2) e le barre crescono. Si aspettano
  // anche le eccezioni (query a parte): una dissolvenza sola.
  return (
    <Cascade fast={!!cachedAtMount} pending={loading || overridesLoading}>
    <View>
      {/* La settimana a colpo d'occhio: il totale e una colonna per giorno. */}
        <CascadeItem index={0} bones={TOTAL_BONES}>
          {loading ? <TotalLine /> : (
          <Text style={st.total} testID="availability-weekly-total">
            {weekly.days > 0 ? (
              <>
                <Text style={st.totalNum}>{weekly.label}</Text>
                {` a settimana · ${weekly.days === 1 ? '1 giorno' : `${weekly.days} giorni`}`}
              </>
            ) : ' '}
          </Text>
          )}
        </CascadeItem>
      <WeekStrip schedule={loading ? null : schedule} onPressDay={openDaySheet} grow={!cachedAtMount} />

      <ListSection title="Ogni settimana" detail>
        {loading
          ? ORDER.map((d, i) => <CascadeItem key={d} index={i + 1} bones={ROW_BONES} />)
          : ORDER.map((day, i) => {
              const ranges = schedule[day] ?? [];
              return (
                <CascadeItem key={day} index={i + 1} bones={ROW_BONES}>
                  <ListRow
                    label={DAY_FULL[day]}
                    subtitle={ranges.length ? rangeLocations.rangesText(ranges) : 'Giorno libero'}
                    chevron
                    onPress={() => openDaySheet(day)}
                    testID={`availability-day-${day}`}
                  />
                </CascadeItem>
              );
            })}
      </ListSection>

      {isDirty ? (
        <Animated.View entering={SOFT_SWAP_IN} exiting={SOFT_SWAP_OUT} style={st.save}>
          <Button label="Salva orari" onPress={handleSave} busy={saving} testID="availability-save" />
        </Animated.View>
      ) : null}

      <ListSection title="Eccezioni" detail>
        {overridesLoading
          ? [0, 1].map((i) => <CascadeItem key={i} index={8 + i} bones={ROW_BONES} />)
          : [
              ...shownOverrides.map((o, i) => {
                // Giorno non disponibile = nessuna fascia di durata positiva (il web
                // salva un [{0,0}] sentinella per «giorno non disponibile»).
                const absent = !o.ranges.some((r) => r.endMinutes > r.startMinutes);
                return (
                  <CascadeItem key={o.id} index={8 + i} bones={ROW_BONES}>
                  <ListRow
                    label={formatExceptionDate(o.date)}
                    subtitle={absent ? 'Non disponibile' : rangeLocations.rangesText(o.ranges)}
                    chevron
                    onPress={() => openExceptionSheet(o)}
                    testID="availability-exception-row"
                  />
                  </CascadeItem>
                );
              }),
              ...(hiddenOverrides > 0
                ? [
                    <ListRow
                      key="more"
                      label={`Altre ${hiddenOverrides}`}
                      onPress={() => setAllExceptions(true)}
                      testID="availability-exceptions-more"
                    />,
                  ]
                : []),
            ]}
      </ListSection>

      <Button
        label="Aggiungi eccezione"
        variant="secondary"
        size="medium"
        onPress={() => openExceptionSheet()}
        style={st.add}
        testID="availability-add-exception"
      />
    </View>
    </Cascade>
  );
};

/**
 * La settimana a colpo d'occhio: una colonna per giorno, le fasce in nero
 * sulla stessa scala oraria su un binario grigio tenue. Tocco = orari del giorno.
 */
const WeekStrip = ({ schedule, onPressDay, grow = false }: { schedule: Schedule | null; onPressDay: (day: number) => void; grow?: boolean }) => {
  const all = schedule ? ORDER.flatMap((d) => schedule[d] ?? []) : [];
  const from = all.length ? Math.floor(Math.min(...all.map((r) => r.startMinutes)) / 60) * 60 : 8 * 60;
  const to = all.length ? Math.ceil(Math.max(...all.map((r) => r.endMinutes)) / 60) * 60 : 20 * 60;
  const span = Math.max(to - from, 60);
  return (
    <View style={st.strip}>
      {ORDER.map((day) => (
        <Pressable
          key={day}
          style={st.stripCol}
          onPress={() => onPressDay(day)}
          disabled={!schedule}
          accessibilityRole="button"
          accessibilityLabel={`${DAY_FULL[day]}, cambia orari`}
        >
          <Text style={st.stripDay}>{SHORT_DAYS[day].toLowerCase()}</Text>
          <View style={st.stripTrack}>
            {(schedule?.[day] ?? []).map((r, i) => (
              <StripFill
                key={i}
                grow={grow}
                delay={ORDER.indexOf(day) * 40}
                top={`${((r.startMinutes - from) / span) * 100}%`}
                height={`${((r.endMinutes - r.startMinutes) / span) * 100}%`}
              />
            ))}
          </View>
        </Pressable>
      ))}
    </View>
  );
};

/**
 * Fascia nera di un giorno. Arrivata coi dati (`grow`) cresce dall'alto in 280 ms
 * (scala verticale e opacità, sul thread UI: nessuna misura di layout animata),
 * 40 ms dopo il giorno prima. Dalla cache è già al suo posto.
 */
const StripFill = ({ grow, delay, top, height }: { grow: boolean; delay: number; top: `${number}%`; height: `${number}%` }) => {
  const p = useSharedValue(grow ? 0 : 1);
  useEffect(() => {
    if (!grow) return;
    const id = setTimeout(() => { p.value = withTiming(1, V2_MOTION.enter); }, delay);
    return () => clearTimeout(id);
  }, [grow, delay, p]);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value * 2), transform: [{ scaleY: 0.2 + 0.8 * p.value }] }));
  return <Animated.View style={[st.stripFill, { top, height }, a]} />;
};

/** Ossi del totale («50 h a settimana · 5 giorni», 8 sopra, riga alta 24) e di una riga «Ogni settimana» / eccezione. */
const TOTAL_BONES = <SkText w={190} line={ab(24)} h={14} style={{ marginTop: ab(8) }} />;
/** La riga del totale vuota (stessa struttura di quella vera): tiene il posto sotto gli ossi, niente salti. */
const TotalLine = () => (
  <Text style={st.total}>
    <Text style={st.totalNum}> </Text>
  </Text>
);
const ROW_BONES = <SkDetailRows n={1} icon={false} />;

/**
 * Impalcatura della pagina Disponibilità finché non si sa la modalità: la stessa
 * dell'editor (totale, binari dei 7 giorni, «Ogni settimana» con le righe), così
 * il passaggio all'editor non cambia forma.
 */
export const AvailabilitySkeleton = () => (
  <Cascade pending>
    <CascadeItem index={0} bones={TOTAL_BONES}>
      <TotalLine />
    </CascadeItem>
    <WeekStrip schedule={null} onPressDay={() => undefined} />
    <ListSection title="Ogni settimana" detail>
      {ORDER.map((d, i) => <CascadeItem key={d} index={i + 1} bones={ROW_BONES} />)}
    </ListSection>
  </Cascade>
);

const st = StyleSheet.create({
  total: { ...V2_TYPE.callout, marginTop: ab(8) },
  totalNum: { ...V2_TYPE.rowTitle, fontSize: ab(18), fontVariant: ['tabular-nums'] },
  strip: { flexDirection: 'row', marginTop: ab(20) },
  stripCol: { flex: 1, alignItems: 'center' },
  stripDay: { ...V2_TYPE.meta },
  stripTrack: { marginTop: ab(8), width: ab(32), height: ab(112), borderRadius: 10, backgroundColor: V2.fill, overflow: 'hidden' },
  stripFill: { position: 'absolute', left: 0, right: 0, borderRadius: 8, backgroundColor: V2.ink, transformOrigin: 'top' },
  save: { marginTop: ab(16) },
  add: { alignSelf: 'flex-start', marginTop: ab(16) },
});
