import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button, FormSheet, ListRow, ListSection } from '../../../src/components/v2';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';

import { sickLeaveSheetStore } from '../../../src/stores/sickLeaveSheetStore';
import { timePickerStore } from '../../../src/stores/timePickerStore';
import { dayPickerStore } from '../../../src/stores/dayPickerStore';
import { dateRangeStore } from '../../../src/stores/dateRangeStore';
import { regloApi } from '../../../src/services/regloApi';
import { useStackBase } from '../../../src/hooks/useStackBase';

const pad2 = (n: number) => String(n).padStart(2, '0');
const toYMD = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const fromYMD = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmtDay = (d: Date) => {
  const x = d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
  return x.charAt(0).toUpperCase() + x.slice(1);
};
const fmtTime = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const sameYMD = (a: Date, b: Date) => toYMD(a) === toYMD(b);


/* ───────── Route — il form sheet unico (FORM_SHEET + FormSheet, REG-639 clay) ───────── */
export default function SickLeaveScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(sickLeaveSheetStore.subscribe, sickLeaveSheetStore.get);
  // REG-794: il foglio vive negli stack di Agenda e di Oggi; i selettori si aprono nello stesso.
  const stackBase = useStackBase('home');
  const vacation = data?.kind === 'vacation';

  const [startDate, setStartDate] = useState<Date>(() => new Date());
  const [endDate, setEndDate] = useState<Date>(() => new Date());
  const [multiDay, setMultiDay] = useState(false);
  const [halfDay, setHalfDay] = useState(false);
  const [startTime, setStartTime] = useState<Date>(() => { const t = new Date(); t.setHours(14, 0, 0, 0); return t; });
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!data) return;
    const d = new Date(data.initialDate);
    const t = new Date(); t.setHours(14, 0, 0, 0);
    setStartDate(d);
    setEndDate(d);
    // Le ferie sono un periodo: la riga «Periodo» c'è sempre.
    setMultiDay(data.kind === 'vacation');
    setHalfDay(false);
    setStartTime(t);
    setPending(false);
  }, [data]);

  const invalidRange = useMemo(
    () => multiDay && fromYMD(toYMD(endDate)).getTime() < fromYMD(toYMD(startDate)).getTime(),
    [multiDay, startDate, endDate],
  );

  if (!data) return <View style={s.empty} />;

  const openDatePicker = (current: Date, onSelect: (d: Date) => void) => {
    dayPickerStore.set({
      selectedDate: toYMD(current), markedDates: new Set(), monthsBack: 0, monthsCount: 4,
      allowPast: false, title: 'Giorno', onSelect: (ymd) => onSelect(fromYMD(ymd)),
    });
    router.push(`/(tabs)/${stackBase}/select-date` as never);
  };

  const openTimePicker = () => {
    timePickerStore.set({ selectedTime: startTime, onConfirm: setStartTime });
    router.push(`/(tabs)/${stackBase}/time-picker` as never);
  };

  const openRangePicker = () => {
    dateRangeStore.set({
      from: toYMD(startDate),
      to: toYMD(endDate),
      title: vacation ? 'Periodo di ferie' : 'Periodo di malattia',
      minISO: toYMD(new Date()),
      onApply: (from, to) => { setStartDate(fromYMD(from)); setEndDate(fromYMD(to)); },
    });
    router.push(`/(tabs)/${stackBase}/select-date-range` as never);
  };

  const setMulti = (val: boolean) => {
    setMultiDay(val);
    if (!val) setEndDate(startDate);
  };

  const rangeDays = Math.round((fromYMD(toYMD(endDate)).getTime() - fromYMD(toYMD(startDate)).getTime()) / 86400000) + 1;

  // Non-optimistic: keep the sheet open with a button spinner, register the sick
  // leave (the BE creates the block(s) and cancels the overlapping guides), then
  // refresh the parent's agenda from the BE so the cancelled guides drop out, and
  // close.
  const confirm = () => {
    if (invalidRange) { Alert.alert('Periodo non valido', 'La data di fine deve essere uguale o successiva a quella di inizio.'); return; }
    setPending(true);
    void (async () => {
      try {
        const input = {
          ...(data.forInstructorName ? { instructorId: data.instructorId } : {}),
          startDate: toYMD(startDate),
          endDate: toYMD(multiDay ? endDate : startDate),
          ...(halfDay ? { startTime: fmtTime(startTime) } : {}),
        };
        const result = vacation
          ? await regloApi.createInstructorVacation(input)
          : await regloApi.createInstructorSickLeave(input);
        await data.onApplied();
        data.onDone(`${vacation ? 'Ferie registrate' : 'Malattia registrata'}. ${result.appointmentsCancelled} guide cancellate.`);
        router.back();
      } catch (err) {
        setPending(false);
        Alert.alert('Errore', err instanceof Error ? err.message : `Errore nella registrazione ${vacation ? 'ferie' : 'malattia'}`);
      }
    })();
  };

  const summaryMain = multiDay && !sameYMD(startDate, endDate)
    ? `${fmtDay(startDate)} – ${fmtDay(endDate)}`
    : fmtDay(startDate);
  const summarySub = halfDay ? `Dalle ${fmtTime(startTime)}` : 'Tutto il giorno';

  // Mentre registra il modulo è fermo: le righe non aprono nulla.
  const guard = (fn: () => void) => () => { if (!pending) fn(); };

  /*
   * v2 (fase Agenda-L, 13/12/2026): titolo centrato accanto alla X, sotto il
   * riepilogo; via il termometro e la frase. Righe di dettaglio: Giorno (o
   * Periodo), «Più giorni» e «Mezza giornata» interruttori, «Dalle» quando
   * serve. L'unica riga sotto dice la conseguenza che non si vede (le guide
   * annullate e gli allievi avvisati).
   */
  return (
    <FormSheet
      title={`${vacation ? 'Ferie' : 'Malattia'}${data.forInstructorName ? ` di ${data.forInstructorName.trim().split(/\s+/)[0]}` : ''}`}
      subtitle={`${summaryMain} · ${summarySub}`}
      onClose={() => { if (!pending) router.back(); }}
      busy={pending}
      testID="sick-leave-sheet"
      cta={
        <Button
          label={vacation ? 'Conferma ferie' : 'Conferma malattia'}
          busy={pending}
          disabled={pending || invalidRange}
          onPress={confirm}
          testID="sick-leave-submit"
        />
      }
    >
      <ListSection first flush detail>
        {!multiDay ? (
          <ListRow key="giorno" icon="calendar" label="Giorno" subtitle={fmtDay(startDate)} chevron onPress={guard(() => openDatePicker(startDate, (d) => { setStartDate(d); setEndDate(d); }))} testID="sick-day" />
        ) : (
          <ListRow
            key="periodo"
            icon="calendar"
            label="Periodo"
            subtitle={`${sameYMD(startDate, endDate) ? fmtDay(startDate) : `${fmtDay(startDate)} – ${fmtDay(endDate)}`} · ${rangeDays} giorn${rangeDays === 1 ? 'o' : 'i'}`}
            chevron
            onPress={guard(openRangePicker)}
            testID="sick-range"
          />
        )}
        {vacation ? null : (
          <ListRow key="multi" icon="calendar" label="Più giorni" toggle={{ value: multiDay, busy: pending, onChange: setMulti }} testID="sick-multi-toggle" />
        )}
        <ListRow key="mezza" icon="clock" label="Mezza giornata" toggle={{ value: halfDay, busy: pending, onChange: setHalfDay }} testID="sick-half-toggle" />
        {halfDay ? (
          <ListRow key="dalle" icon="clock" label="Dalle" subtitle={fmtTime(startTime)} chevron onPress={guard(openTimePicker)} testID="sick-from" />
        ) : null}
      </ListSection>
      <Text style={s.note}>Le guide di quei giorni vengono annullate e gli allievi avvisati</Text>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: V2.bg, height: 1 },
  note: { ...V2_TYPE.meta, marginTop: ab(12) },
});
