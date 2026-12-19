import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useRouter } from 'expo-router';

import { Button, FormSheet, InfoPair, ListRow, ListSection, Segmented } from '../components/v2';
import { rescheduleStore } from '../stores/rescheduleStore';
import { regloApi } from '../services/regloApi';
import { formatDrivingTime } from '../utils/date';
import { V2, V2_TYPE, ab } from '../theme/v2';

const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const WD = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const pad = (n: number) => String(n).padStart(2, '0');
const dateOnly = (d: Date) => `${WD[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
const timeOnly = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/**
 * «Sposta guida» (v2, 12/12/2026), dall'agenda e dal foglio «Guida»: titolo a
 * sinistra, poi il riquadro grigio a due colonne «Adesso / Nuova» (il
 * Check-in / Check-out di Airbnb), poi le righe «Data» e «Orario» col
 * selettore nativo a destra (iOS compatto; Android apre il suo). Niente
 * rotelle che si aprono dentro il foglio. CTA nera «Sposta la guida» solo
 * quando il nuovo orario è valido e diverso.
 *
 * Piano 022 (Tiziano 19/12/2026): lo stesso foglio sposta anche la guida di gruppo. Chi lo apre passa
 * `submit` (tutti gli iscritti insieme), `durations` (riga «Durata» col `Segmented`) e la riga
 * dell'avviso agli iscritti; il flusso, le misure e le animazioni restano quelli della guida singola.
 */
export function RescheduleLessonSheet() {
  const router = useRouter();
  const data = useSyncExternalStore(rescheduleStore.subscribe, rescheduleStore.get);
  const lesson = data?.lesson ?? null;

  const originalStart = useMemo(() => (lesson ? new Date(lesson.startsAt) : null), [lesson]);
  const durationMs = useMemo(() => {
    if (!lesson || !originalStart) return 60 * 60 * 1000;
    return lesson.endsAt ? new Date(lesson.endsAt).getTime() - originalStart.getTime() : 60 * 60 * 1000;
  }, [lesson, originalStart]);

  const [next, setNext] = useState<Date | null>(null);
  const [dur, setDur] = useState(durationMs);
  const [pending, setPending] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (!originalStart) return;
    setNext(new Date(originalStart));
    setDur(durationMs);
    setServerError(null);
    setPending(false);
  }, [originalStart, durationMs]);

  if (!data || !lesson || !originalStart || !next) {
    return <View style={s.empty} />;
  }

  const durations = data.durations;
  const sameTime = next.getTime() === originalStart.getTime();
  const isSame = sameTime && dur === durationMs;
  const isPast = next.getTime() < Date.now();
  const canSubmit = !isSame && !isPast && !pending;

  const setDay = (d: Date) => {
    const out = new Date(d);
    out.setHours(next.getHours(), next.getMinutes(), 0, 0);
    setNext(out);
    setServerError(null);
  };
  const setTime = (d: Date) => {
    const out = new Date(next);
    out.setHours(d.getHours(), d.getMinutes(), 0, 0);
    setNext(out);
    setServerError(null);
  };
  const openAndroid = (mode: 'date' | 'time') =>
    DateTimePickerAndroid.open({
      value: next,
      mode,
      is24Hour: true,
      onChange: (e, d) => {
        if (e.type === 'set' && d) (mode === 'date' ? setDay : setTime)(d);
      },
    });

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setPending(true);
    setServerError(null);
    try {
      const startsAt = next.toISOString();
      const endsAt = new Date(next.getTime() + dur).toISOString();
      const res = data.submit
        ? await data.submit(startsAt, endsAt)
        : await regloApi.rescheduleAppointment(lesson.id, { startsAt, endsAt });
      const successStart = (res as { startsAt?: string } | undefined)?.startsAt ?? next.toISOString();
      data.onSuccess(successStart);
      router.back();
    } catch (error) {
      const message = error instanceof Error && error.message ? error.message : 'Impossibile spostare la guida.';
      setServerError(message);
      data.onError(message);
    } finally {
      setPending(false);
    }
  };

  const picker = (mode: 'date' | 'time') =>
    Platform.OS === 'ios' ? (
      <DateTimePicker
        mode={mode}
        display="compact"
        value={next}
        locale="it-IT"
        accentColor={V2.ink}
        themeVariant="light"
        minimumDate={mode === 'date' ? new Date() : undefined}
        minuteInterval={5}
        onChange={(_e, d) => { if (d) (mode === 'date' ? setDay : setTime)(d); }}
        disabled={pending}
        testID={`reschedule-${mode}`}
      />
    ) : undefined;

  return (
    <FormSheet
      onClose={() => { if (!pending) router.back(); }}
      busy={pending}
      testID="reschedule-lesson-sheet"
      // Il bottone compare alla prima modifica valida (mai grigio fisso in fondo).
      cta={
        canSubmit || pending ? (
          <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}>
            <Button label={data.cta ?? 'Sposta la guida'} onPress={handleSubmit} busy={pending} testID="reschedule-lesson-confirm" />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">{data.title ?? 'Sposta guida'}</Text>
      <InfoPair
        style={s.pair}
        left={{
          title: 'Adesso',
          value: dateOnly(originalStart),
          sub: durations ? `${timeOnly(originalStart)} · ${formatDrivingTime(Math.round(durationMs / 60000))}` : timeOnly(originalStart),
        }}
        right={{
          title: 'Nuova',
          value: isSame ? 'Da scegliere' : dateOnly(next),
          sub: isSame ? null : durations ? `${timeOnly(next)} · ${formatDrivingTime(Math.round(dur / 60000))}` : timeOnly(next),
          empty: isSame,
        }}
      />
      <ListSection flush first detail style={s.rows}>
        <ListRow
          icon="calendar"
          label="Data"
          subtitle={Platform.OS === 'ios' ? undefined : dateOnly(next)}
          trailing={picker('date')}
          onPress={Platform.OS === 'ios' ? undefined : () => openAndroid('date')}
          chevron={Platform.OS !== 'ios'}
        />
        <ListRow
          icon="clock"
          label="Orario"
          subtitle={Platform.OS === 'ios' ? undefined : timeOnly(next)}
          trailing={picker('time')}
          onPress={Platform.OS === 'ios' ? undefined : () => openAndroid('time')}
          chevron={Platform.OS !== 'ios'}
        />
      </ListSection>
      {durations ? (
        <View style={s.dur}>
          <Text style={s.durLabel}>Durata</Text>
          <Segmented
            options={durations.map((m) => ({ value: String(m), label: formatDrivingTime(m) }))}
            value={String(Math.round(dur / 60000))}
            onChange={(v) => { setDur(Number(v) * 60000); setServerError(null); }}
            testID="reschedule-duration"
          />
        </View>
      ) : null}
      {data.note ? <Text style={s.note}>{data.note}</Text> : null}
      {isPast && !sameTime ? <Text style={s.error}>Non puoi spostare la guida a un orario passato.</Text> : null}
      {serverError ? <Text style={s.error}>{serverError}</Text> : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { height: 1 },
  title: { ...V2_TYPE.title },
  pair: { marginTop: ab(24) },
  rows: { marginTop: ab(16) },
  dur: { marginTop: ab(16), gap: ab(12) },
  durLabel: { ...V2_TYPE.body },
  note: { ...V2_TYPE.meta, marginTop: ab(24) },
  error: { ...V2_TYPE.meta, color: V2.danger, marginTop: ab(8) },
});
