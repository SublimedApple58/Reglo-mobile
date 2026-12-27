import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated from 'react-native-reanimated';

import { Button, FormSheet, ListRow, ListSection, Segmented, SwapText, TextField } from '../v2';
import { useTheoryAttendance } from '../../hooks/queries/useTheoryAttendance';
import { presentCountOf } from '../../utils/theoryAttendance';
import { useDoneAccessory } from '../KeyboardDoneAccessory';
import { blockSheetStore } from '../../stores/blockSheetStore';
import { timePickerStore } from '../../stores/timePickerStore';
import { dayPickerStore } from '../../stores/dayPickerStore';
import { regloApi } from '../../services/regloApi';
import { optionsPickerPath, optionsPickerStore } from '../../stores/optionsPickerStore';
import { V2, V2_SECTION_GAP, V2_TYPE, ab } from '../../theme/v2';
import { SOFT_SWAP_IN, SOFT_SWAP_OUT } from '../../utils/motion';
import { retimeGhost } from '../agenda/ghost';

const WEEK_OPTIONS = [2, 4, 8, 12];

const pad2 = (n: number) => String(n).padStart(2, '0');

const normalizeToQuarter = (value: Date) => {
  const next = new Date(value);
  next.setSeconds(0, 0);
  const rounded = Math.ceil(next.getMinutes() / 15) * 15;
  if (rounded === 60) next.setHours(next.getHours() + 1, 0, 0, 0);
  else next.setMinutes(rounded, 0, 0);
  return next;
};

/** Build a Date on `isoDay` at `minutes` from midnight (for the gesture preset). */
const minutesOf = (d: Date) => d.getHours() * 60 + d.getMinutes();
const dateAtMinutes = (isoDay: string, minutes: number) => {
  const d = new Date(isoDay);
  d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return d;
};

const toYMD = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const fromYMD = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmtDay = (d: Date) => {
  const x = d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
  return x.charAt(0).toUpperCase() + x.slice(1);
};
const fmtTime = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

const fmtLongDay = (d: Date) => {
  const t = d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/* ───────── Shared block-slot form (block-slot, theory-lesson, agenda) ─────────
 * REG-639 clay: un `FormSheet` (titolo, riepilogo come sottotitolo, CTA in
 * fondo). Variante `quick` (REG-671, dall'agenda: fantasma → Blocca / Teoria):
 * «Blocca l'orario» con la fascia del fantasma in una riga (toccandola si
 * aprono inizio e fine), istruttore per il titolare, «Ripeti ogni settimana»
 * e il motivo (o la descrizione per la teoria).
 * `presetStartMinutes` seeds the start time (end = +60') from the
 * released-scrub position. */
export function BlockForm({ variant = 'full' }: { variant?: 'full' | 'quick' }) {
  const quick = variant === 'quick';
  const router = useRouter();
  const data = useSyncExternalStore(blockSheetStore.subscribe, blockSheetStore.get);

  const [date, setDate] = useState<Date>(() => new Date());
  const [startTime, setStartTime] = useState<Date>(() => normalizeToQuarter(new Date()));
  const [endTime, setEndTime] = useState<Date>(() => { const e = normalizeToQuarter(new Date()); e.setMinutes(e.getMinutes() + 60); return e; });
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [recurring, setRecurring] = useState(false);
  const [recurringWeeks, setRecurringWeeks] = useState(4);
  const [pending, setPending] = useState(false);
  const [pickedInstructorId, setPickedInstructorId] = useState('');
  // Modifica: «Salva» spento finché non cambia niente.
  const [initialKey, setInitialKey] = useState('');
  const reasonRef = useRef<TextInput>(null);
  const descriptionRef = useRef<TextInput>(null);
  const { accessoryID, accessory } = useDoneAccessory();

  useEffect(() => {
    if (!data) return;
    const start = data.presetStartMinutes != null
      ? dateAtMinutes(data.initialDate, data.presetStartMinutes)
      : normalizeToQuarter(new Date());
    // Keep the grid ghost's exact duration for a block (no snap); default 60'.
    const end = new Date(start); end.setMinutes(end.getMinutes() + (data.presetDurationMinutes ?? 60));
    setDate(new Date(data.initialDate));
    setStartTime(start);
    setEndTime(end);
    setReason(data.reason ?? '');
    setDescription(data.description ?? '');
    setRecurring(false);
    setRecurringWeeks(4);
    setPending(false);
    setPickedInstructorId(data.presetInstructorId ?? '');
    setInitialKey(`${toYMD(new Date(data.initialDate))}|${fmtTime(start)}|${fmtTime(end)}|${data.reason ?? ''}|${data.description ?? ''}`);
  }, [data]);

  // REG-1004: presenti della teorica in modifica (query prefetchata dall'agenda).
  const attendanceQ = useTheoryAttendance(data?.kind === 'theory' ? data.blockId : null);
  const attendanceLine = useMemo(() => {
    const a = attendanceQ.data;
    if (!a) return attendanceQ.isError ? 'Non caricati' : ' ';
    const n = presentCountOf(a);
    const k = a.rows.length - n;
    const head = n === 0 ? (k ? '' : 'Nessuno') : `${n} ${n === 1 ? 'presente' : 'presenti'}`;
    return k ? `${head ? `${head} · ` : ''}${k} da confermare` : head;
  }, [attendanceQ.data, attendanceQ.isError]);
  const attendanceTodo = !!attendanceQ.data && attendanceQ.data.rows.some((r) => r.status === 'proposed');

  const invalidRange = useMemo(() => {
    const s2 = startTime.getHours() * 60 + startTime.getMinutes();
    const e2 = endTime.getHours() * 60 + endTime.getMinutes();
    return e2 <= s2;
  }, [startTime, endTime]);

  if (!data) return <View style={s.empty} />;

  // 'theory' = Lezione teorica: reason forzato, niente campo motivo, avviso bloccante.
  const isTheory = data.kind === 'theory';
  // blockId valorizzato → modalità MODIFICA (PATCH, niente ricorrenza).
  const isEditing = !!data.blockId;

  const openDatePicker = () => {
    dayPickerStore.set({
      selectedDate: toYMD(date), markedDates: new Set(), monthsBack: 0, monthsCount: 4,
      allowPast: false, title: 'Giorno', onSelect: (ymd) => setDate(fromYMD(ymd)),
    });
    router.push('/(tabs)/home/select-date');
  };

  const openTimePicker = (current: Date, onConfirm: (d: Date) => void) => {
    timePickerStore.set({ selectedTime: current, onConfirm });
    router.push('/(tabs)/home/time-picker');
  };

  // Non-optimistic: keep the sheet open with a button spinner, create the block(s)
  // (one, or N for recurring — the BE creates N offset by 1 week), refresh the
  // parent's agenda from the BE, then close.
  const confirm = () => {
    if (!data) return;
    const startsAt = new Date(date); startsAt.setHours(startTime.getHours(), startTime.getMinutes(), 0, 0);
    const endsAt = new Date(date); endsAt.setHours(endTime.getHours(), endTime.getMinutes(), 0, 0);
    if (endsAt <= startsAt) { Alert.alert('Orario non valido', "L'ora di fine deve essere dopo l'inizio."); return; }
    const reasonVal = isTheory ? 'theory_lesson' : (reason.trim() || null);
    const descVal = description.trim();
    setPending(true);
    void (async () => {
      try {
        if (data.blockId) {
          // ── MODIFICA (blocco singolo) ──
          await regloApi.updateInstructorBlock(data.blockId, {
            startsAt: startsAt.toISOString(),
            endsAt: endsAt.toISOString(),
            ...(isTheory ? {} : { reason: reason.trim() }),
            description: descVal || null,
          });
          await data.onApplied();
          data.onDone(isTheory ? 'Lezione teorica aggiornata.' : 'Evento aggiornato.');
          router.back();
          return;
        }
        // ── CREAZIONE ──
        await regloApi.createInstructorBlock({
          ...(pickedInstructorId ? { instructorId: pickedInstructorId } : {}),
          startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(),
          ...(reasonVal ? { reason: reasonVal } : {}),
          ...(descVal ? { description: descVal } : {}),
          ...(recurring ? { recurring: true, recurringWeeks } : {}),
        });
        await data.onApplied();
        data.onDone(isTheory ? 'Lezione teorica creata.' : 'Slot bloccato.');
        router.back();
      } catch (err) {
        setPending(false);
        Alert.alert('Errore', err instanceof Error ? err.message : (isTheory ? 'Errore nella lezione teorica' : 'Errore nel blocco slot'));
      }
    })();
  };

  const handleDelete = () => {
    if (!data?.blockId) return;
    Alert.alert(
      isTheory ? 'Eliminare la lezione teorica?' : "Sbloccare l'orario?",
      undefined,
      [
        { text: 'Annulla', style: 'cancel' },
        {
          text: isTheory ? 'Elimina' : 'Sblocca',
          style: 'destructive',
          onPress: () => {
            const blockId = data.blockId!;
            setPending(true);
            void (async () => {
              try {
                await regloApi.deleteInstructorBlock(blockId);
                await data.onApplied();
                data.onDone(isTheory ? 'Lezione teorica eliminata.' : 'Evento eliminato.');
                router.back();
              } catch (err) {
                setPending(false);
                Alert.alert('Errore', err instanceof Error ? err.message : 'Errore eliminazione');
              }
            })();
          },
        },
      ],
    );
  };

  const instructorOptions = data.instructorOptions ?? [];
  const pickInstructor = instructorOptions.length > 0 && !isEditing;
  const canConfirm = !pending && !invalidRange && (!pickInstructor || !!pickedInstructorId);
  const openInstructor = () => {
    optionsPickerStore.set({
      title: 'Istruttore', multi: false, look: 'v2', selected: pickedInstructorId ? [pickedInstructorId] : [],
      options: instructorOptions.map((i) => ({ value: i.id, label: i.name })),
      onConfirm: (v) => setPickedInstructorId(v[0] ?? ''),
    });
    router.push(optionsPickerPath());
  };

  const dirty = `${toYMD(date)}|${fmtTime(startTime)}|${fmtTime(endTime)}|${reason}|${description}` !== initialKey;
  const title = isEditing
    ? (isTheory ? 'Lezione teorica' : 'Orario bloccato')
    : (isTheory ? 'Lezione teorica' : 'Blocca un orario');
  // Dalla bozza (`quick`): la bozza sulla griglia segue inizio e fine. Cambiato
  // l'inizio, la fine scorre con lui (la durata resta), come trascinando la bozza.
  const pickStart = (d: Date) => {
    const dur = minutesOf(endTime) - minutesOf(startTime);
    setStartTime(d);
    if (!quick) return;
    const keep = dur > 0 ? dur : 60;
    const end = new Date(d); end.setMinutes(end.getMinutes() + keep);
    if (minutesOf(end) > minutesOf(d)) { setEndTime(end); retimeGhost(minutesOf(d), keep); }
  };
  const pickEnd = (d: Date) => {
    setEndTime(d);
    const dur = minutesOf(d) - minutesOf(startTime);
    if (quick && dur > 0) retimeGhost(minutesOf(startTime), dur);
  };
  // Mentre salva il modulo è fermo: le righe non aprono nulla.
  const guard = (fn: () => void) => () => { if (!pending) fn(); };

  /*
   * v2 (fase Agenda-L, 13/12/2026), un solo modulo per «Nuovo» e per il
   * fantasma (`quick`) e per la modifica: titolo centrato accanto alla X,
   * sotto il giorno; righe di dettaglio con l'icona (Giorno, Inizio, Fine,
   * Istruttore), «Ripeti ogni settimana» interruttore con le settimane nel
   * segmentato v2, il motivo (o la descrizione per la teoria) nel campo v2.
   * In modifica «Elimina» è la riga rossa in fondo. Niente frasi di servizio.
   */
  return (
    <FormSheet
      title={title}
      subtitle={quick || isEditing ? fmtLongDay(date) : undefined}
      onClose={() => { if (!pending) router.back(); }}
      busy={pending}
      testID={quick ? 'quick-block-sheet' : 'block-sheet'}
      cta={
        <Button
          label={isEditing ? 'Salva' : isTheory ? 'Crea lezione' : 'Blocca orario'}
          busy={pending}
          disabled={!canConfirm || (isEditing && !dirty)}
          onPress={confirm}
          testID="block-submit"
        />
      }
    >
      <ListSection first flush detail>
        {!quick ? (
          <ListRow key="giorno" icon="calendar" label="Giorno" subtitle={fmtDay(date)} chevron onPress={guard(openDatePicker)} testID="block-day" />
        ) : null}
        <ListRow key="inizio" icon="clock" label="Inizio" subtitle={fmtTime(startTime)} chevron onPress={guard(() => openTimePicker(startTime, pickStart))} testID="block-start" />
        <ListRow
          key="fine"
          icon="clock"
          label="Fine"
          subtitle={invalidRange ? `${fmtTime(endTime)} · prima dell’inizio` : fmtTime(endTime)}
          subtitleTodo={invalidRange}
          chevron
          onPress={guard(() => openTimePicker(endTime, pickEnd))}
          testID="block-end"
        />
        {isTheory && isEditing ? (
          <ListRow
            key="presenti"
            icon="personCheck"
            label="Presenti"
            subtitle={
              <SwapText style={[s.attLine, attendanceTodo && s.attTodo]} containerStyle={s.attWrap}>
                {attendanceLine}
              </SwapText>
            }
            chevron={!!data.canEditAttendance}
            onPress={data.canEditAttendance ? guard(() => router.push('/(tabs)/home/theory-attendance')) : undefined}
            testID="block-attendance"
          />
        ) : null}
        {pickInstructor ? (
          <ListRow
            key="istruttore"
            icon="person"
            label="Istruttore"
            subtitle={instructorOptions.find((i) => i.id === pickedInstructorId)?.name ?? 'Da scegliere'}
            subtitleTodo={!pickedInstructorId}
            chevron
            onPress={guard(openInstructor)}
            testID="quick-block-instructor"
          />
        ) : null}
        {!isEditing ? (
          <ListRow
            key="ripeti"
            icon="calendar"
            label="Ripeti ogni settimana"
            toggle={{ value: recurring, busy: pending, onChange: setRecurring }}
            testID="block-recurring-toggle"
          />
        ) : null}
      </ListSection>
      {recurring && !isEditing ? (
        <Animated.View entering={SOFT_SWAP_IN} exiting={SOFT_SWAP_OUT} style={s.weeks}>
          <Text style={s.weeksTitle}>Per quante settimane</Text>
          <Segmented
            options={WEEK_OPTIONS.map((w) => ({ value: String(w), label: `${w} sett.` }))}
            value={String(recurringWeeks)}
            onChange={(w) => { if (!pending) setRecurringWeeks(Number(w)); }}
          />
        </Animated.View>
      ) : null}
      {isTheory ? (
        <TextField
          ref={descriptionRef}
          label="Argomento"
          value={description}
          onChangeText={setDescription}
          editable={!pending}
          multiline
          maxLength={500}
          inputAccessoryViewID={accessoryID}
          containerStyle={[s.field, recurring && !isEditing && s.fieldAfterWeeks]}
          testID="block-description"
        />
      ) : (
        <TextField
          ref={reasonRef}
          label="Motivo"
          value={reason}
          onChangeText={setReason}
          editable={!pending}
          returnKeyType="done"
          inputAccessoryViewID={accessoryID}
          containerStyle={[s.field, recurring && !isEditing && s.fieldAfterWeeks]}
          testID="block-reason"
        />
      )}
      {accessory}
      {isEditing ? (
        <ListSection flush detail style={s.del}>
          <ListRow key="elimina" icon="trash" label={isTheory ? 'Elimina lezione teorica' : 'Sblocca l’orario'} danger onPress={guard(handleDelete)} testID="block-delete" />
        </ListSection>
      ) : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: V2.bg, height: 1 },
  weeks: { marginTop: ab(16) },
  weeksTitle: { ...V2_TYPE.sectionTitle, marginBottom: ab(12) },
  // Dopo le righe basta il loro respiro; dopo il segmentato (niente padding
  // sotto) serve lo stacco pieno fra sezioni del design system.
  field: { marginTop: ab(4) },
  fieldAfterWeeks: { marginTop: V2_SECTION_GAP },
  del: { marginTop: ab(16) },
  // Come il sottotitolo delle righe di dettaglio (`dSub` di List: 3,5 sotto l'etichetta; `subNode` ne mette 6).
  attWrap: { marginTop: ab(3.5) - 6 },
  attLine: { ...V2_TYPE.rowDetail },
  attTodo: { color: V2.ink },
});
