import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { ScrollableMonthsCalendar } from '../../../src/components/ScrollableMonthsCalendar';
import { Button, CalendarWeekHeader, FormSheet, ListRow, ListSection, Segmented } from '../../../src/components/v2';
import RangesEditor from '../../../src/components/RangesEditor';
import { useRangeLocations } from '../../../src/hooks/useRangeLocations';
import { availabilityExceptionStore } from '../../../src/stores/availabilityExceptionStore';
import { regloApi } from '../../../src/services/regloApi';
import { TimeRange } from '../../../src/types/regloApi';
import { V2, V2_SECTION_GAP, V2_TYPE, ab } from '../../../src/theme/v2';
import { SOFT_SWAP_IN, SOFT_SWAP_OUT } from '../../../src/utils/motion';

const WEEK_DAYS: { label: string; value: number }[] = [
  { label: 'Lun', value: 1 },
  { label: 'Mar', value: 2 },
  { label: 'Mer', value: 3 },
  { label: 'Gio', value: 4 },
  { label: 'Ven', value: 5 },
  { label: 'Sab', value: 6 },
  { label: 'Dom', value: 0 },
];

const WEEK_OPTIONS = [2, 4, 8, 12];

const DEFAULT_RANGES: TimeRange[] = [{ startMinutes: 540, endMinutes: 1080 }];

const ITALIAN_DAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const ITALIAN_MONTHS_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const formatShort = (dateStr: string): string => {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return `${ITALIAN_DAYS_SHORT[date.getDay()]} ${d} ${ITALIAN_MONTHS_SHORT[m - 1]}`;
};

const minutesToDate = (m: number): Date => {
  const d = new Date();
  d.setHours(Math.floor(m / 60), m % 60, 0, 0);
  return d;
};

/**
 * Eccezione alla disponibilità (giorno libero o orari speciali) — v2 (fase
 * Agenda-M, 13/12/2026): titolo centrato accanto alla X; Una volta /
 * Ricorrente e Non disponibile / Orari diversi = `Segmented`; il calendario
 * si apre sotto la riga «Giorni» (uno o più, REG-794); le fasce sono
 * righe v2; «Rimuovi eccezione» riga rossa; CTA nera in fondo.
 */
export default function AvailabilityExceptionScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(availabilityExceptionStore.subscribe, availabilityExceptionStore.get);
  // REG-705c: luogo della fascia (solo con la disponibilità per luogo accesa).
  const rangeLocations = useRangeLocations();

  const editing = !!data?.editDate;

  const [mode, setMode] = useState<'once' | 'recurring'>('once');
  // REG-794: una nuova eccezione «una volta» vale per uno o più giorni insieme (come sul web).
  const [dates, setDates] = useState<string[]>(data?.editDate ? [data.editDate] : []);
  const [weekday, setWeekday] = useState(1);
  const [weeks, setWeeks] = useState(4);
  const [absent, setAbsent] = useState<boolean>(data?.editIsAbsent ?? false);
  const [ranges, setRanges] = useState<TimeRange[]>(
    // Ignore sentinel [{0,0}] (unavailable) ranges → seed a sensible default so
    // switching to "Disponibile" doesn't show 00:00–00:00.
    data?.editRanges && data.editRanges.some((r) => r.endMinutes > r.startMinutes)
      ? data.editRanges
      : [...DEFAULT_RANGES],
  );
  // In modifica «Salva» resta spento finché non cambia niente.
  const [initialKey] = useState(() => JSON.stringify([data?.editIsAbsent ?? false, data?.editRanges ?? []]));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Calendario aperto finché non c'è una data (nuova eccezione «una volta»).
  const [calendarOpen, setCalendarOpen] = useState(!editing);

  const markedSet = useMemo(() => new Set(data?.markedDates ?? []), [data?.markedDates]);
  const selectedSet = useMemo(() => new Set(dates), [dates]);
  const toggleDate = (d: string) => {
    setError(null);
    setDates((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));
  };

  if (!data) return <View style={s.empty} />;

  const handlePickTime = (index: number, field: 'start' | 'end') => {
    const range = ranges[index];
    if (!range) return;
    const mins = field === 'start' ? range.startMinutes : range.endMinutes;
    const key = field === 'start' ? 'startMinutes' : 'endMinutes';
    data.openTimePicker(minutesToDate(mins), (d) => {
      const m = d.getHours() * 60 + d.getMinutes();
      setRanges((prev) => prev.map((r, i) => (i === index ? { ...r, [key]: m } : r)));
    });
  };

  const validate = (): boolean => {
    if (mode === 'once' && !dates.length) {
      setError('Seleziona una data.');
      return false;
    }
    if (!absent) {
      for (let i = 0; i < ranges.length; i++) {
        if (ranges[i].endMinutes <= ranges[i].startMinutes) {
          setError(`Orario non valido nella fascia ${i + 1}.`);
          return false;
        }
      }
    }
    return true;
  };

  const handleSave = async () => {
    setError(null);
    if (!validate()) return;
    setSaving(true);
    try {
      const payloadRanges = absent ? [] : ranges;
      if (mode === 'once') {
        // Un giorno alla volta: è la stessa rotta dell'eccezione singola.
        for (const date of dates) {
          await regloApi.setDailyAvailabilityOverride({
            ownerType: 'instructor',
            ownerId: data.instructorId,
            date,
            ranges: payloadRanges,
          });
        }
      } else {
        await regloApi.setRecurringAvailabilityOverride({
          ownerType: 'instructor',
          ownerId: data.instructorId,
          dayOfWeek: weekday,
          ranges: payloadRanges,
          weeksAhead: weeks,
        });
      }
      data.onSaved();
      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel salvataggio.');
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!data.editDate) return;
    setError(null);
    setSaving(true);
    try {
      await regloApi.deleteDailyAvailabilityOverride({
        ownerType: 'instructor',
        ownerId: data.instructorId,
        date: data.editDate,
      });
      data.onSaved();
      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nella rimozione.');
      setSaving(false);
    }
  };

  const dirty = !editing || JSON.stringify([absent, absent ? data.editRanges ?? [] : ranges]) !== initialKey;
  const whenComplete = (mode === 'once' ? dates.length > 0 : true) && dirty;
  const manyDays = mode === 'once' && dates.length > 1;
  const daysText = dates.length
    ? `${dates.map(formatShort).join(', ')}${dates.length > 1 ? ` · ${dates.length} giorni` : ''}`
    : 'Seleziona uno o più giorni';

  const cta = (
    <View>
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Button
        label={manyDays ? `Salva ${dates.length} eccezioni` : 'Salva eccezione'}
        onPress={handleSave}
        busy={saving}
        disabled={!whenComplete}
        testID="availability-exception-save"
      />
    </View>
  );

  return (
    <FormSheet
      title={editing ? 'Eccezione' : 'Nuova eccezione'}
      subtitle={editing && data.editDate ? formatShort(data.editDate) : undefined}
      testID="availability-exception-sheet"
      cta={cta}
    >
      {!editing ? (
        <>
          <Segmented
            options={[
              { value: 'once', label: 'Una volta' },
              { value: 'recurring', label: 'Ogni settimana' },
            ]}
            value={mode}
            onChange={(v) => { setMode(v); setError(null); }}
            testID="availability-exception-mode"
          />

          {mode === 'once' ? (
            <Animated.View key="once" entering={SOFT_SWAP_IN} exiting={SOFT_SWAP_OUT}>
              <ListSection flush detail style={s.after}>
                <ListRow
                  key="day"
                  icon="calendar"
                  label={dates.length > 1 ? 'Giorni' : 'Giorno'}
                  subtitle={daysText}
                  subtitleTodo={!dates.length}
                  chevron={!calendarOpen}
                  onPress={() => setCalendarOpen((o) => !o)}
                  testID="availability-exception-day"
                />
              </ListSection>
              {calendarOpen ? (
                <Animated.View entering={SOFT_SWAP_IN} exiting={SOFT_SWAP_OUT} style={s.calendar}>
                  <CalendarWeekHeader />
                  <ScrollableMonthsCalendar
                    selectedDate={null}
                    selectedDates={selectedSet}
                    onSelectDate={toggleDate}
                    markedDates={markedSet}
                    monthsCount={12}
                    hideWeekHeader
                  />
                </Animated.View>
              ) : null}
            </Animated.View>
          ) : (
            <Animated.View key="recurring" entering={SOFT_SWAP_IN} exiting={SOFT_SWAP_OUT}>
              <Text style={s.label}>Giorno</Text>
              <Segmented
                options={WEEK_DAYS.map((d) => ({ value: String(d.value), label: d.label }))}
                value={String(weekday)}
                onChange={(v) => setWeekday(Number(v))}
                testID="availability-exception-weekday"
              />
              <Text style={s.label}>Per quante settimane</Text>
              <Segmented
                options={WEEK_OPTIONS.map((w) => ({ value: String(w), label: `${w} sett.` }))}
                value={String(weeks)}
                onChange={(v) => setWeeks(Number(v))}
                testID="availability-exception-weeks"
              />
            </Animated.View>
          )}
        </>
      ) : null}

      <Text style={[s.label, editing && s.labelFirst]}>Disponibilità</Text>
      <Segmented
        options={[
          { value: 'absent', label: 'Non disponibile' },
          { value: 'hours', label: 'Orari diversi' },
        ]}
        value={absent ? 'absent' : 'hours'}
        onChange={(v) => setAbsent(v === 'absent')}
        testID="availability-exception-availability"
      />
      {!absent ? (
        <Animated.View entering={SOFT_SWAP_IN} exiting={SOFT_SWAP_OUT} style={s.ranges}>
          <RangesEditor
            ranges={ranges}
            onChange={setRanges}
            onPickTime={handlePickTime}
            onAddRange={() => setRanges((prev) => [...prev, { startMinutes: 540, endMinutes: 1080 }])}
            disabled={saving}
            {...(rangeLocations.enabled
              ? {
                  locationLabel: rangeLocations.nameFor,
                  onPickLocation: (index: number) => {
                    const range = ranges[index];
                    if (!range) return;
                    rangeLocations.pickLocation({
                      range,
                      onPick: (locationId) =>
                        setRanges((prev) => prev.map((r, i) => (i === index ? { ...r, locationId } : r))),
                    });
                  },
                }
              : {})}
          />
        </Animated.View>
      ) : null}

      {editing ? (
        <ListSection flush detail style={s.after}>
          <ListRow
            key="del"
            icon="trash"
            label="Rimuovi eccezione"
            danger
            chevron={false}
            disabled={saving}
            onPress={handleDelete}
            testID="availability-exception-delete"
          />
        </ListSection>
      ) : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  after: { marginTop: ab(8) },
  calendar: { marginTop: ab(4) },
  label: { ...V2_TYPE.rowTitle, marginTop: V2_SECTION_GAP, marginBottom: ab(12) },
  labelFirst: { marginTop: ab(8) },
  ranges: { marginTop: ab(8) },
  error: { ...V2_TYPE.meta, color: V2.danger, textAlign: 'center', marginBottom: ab(10) },
});
