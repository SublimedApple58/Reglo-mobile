import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { Button, FormSheet, GrowIn, PickRow, Segmented } from '../../components/v2';
import { SheetToggle } from '../../owner/SettingsGroup';
import { useCloseSheet } from '../../components/SheetScaffold';
import {
  EXCEPTION_ROWS,
  MODE_OPTIONS,
  PATH_BUCKETS,
  bookingState,
  bookingValueOf,
  chooseBooking,
  useSaveSchoolSettings,
  useSchoolSettings,
  type BookingChoice,
  type BookingMode,
  type BookingValue,
} from '../../owner/schoolSettings';
import type { StudentBookingExceptions } from '../../types/regloApi';
import { V2, V2_TYPE, ab } from '../../theme/v2';

const LAST_MINUTE_HOURS = [1, 2, 3, 6, 12, 24];

/**
 * «Prenotazione dall'app» (titolare): chi prenota le guide dall'app. Stessa
 * logica del pannello web (quattro campi salvati insieme): scelta della
 * modalità, poi le eccezioni o una regola per percorso. «Salva» alla prima
 * modifica, una richiesta sola.
 */
export function SchoolBookingAppSheet() {
  const { settings } = useSchoolSettings();
  const save = useSaveSchoolSettings();
  const [initial] = useState(() => bookingValueOf(settings));
  const [draft, setDraft] = useState<BookingValue>(initial);
  const [busy, setBusy] = useState(false);
  const [closing, close] = useCloseSheet();

  const st = bookingState(draft);
  const changed = JSON.stringify(draft) !== JSON.stringify(initial);

  const setExceptions = (ex: StudentBookingExceptions) => setDraft((d) => ({ ...d, studentBookingExceptions: ex }));

  const exceptionsEditor = (ex: StudentBookingExceptions, onChange: (next: StudentBookingExceptions) => void) => (
    <View>
      {EXCEPTION_ROWS.map((row) => (
        <SheetToggle
          key={row.key}
          title={row.title}
          subtitle={row.description}
          value={ex[row.key]}
          onChange={(v) => {
            const next = { ...ex, [row.key]: v };
            // Spente tutte le eccezioni la modalità diventerebbe «Disattivata»: se ne lascia almeno una.
            if (!next.slotFill && !next.groupSeats && !next.lastMinute) return;
            onChange({ ...next, enabled: true });
          }}
        />
      ))}
      <GrowIn show={ex.lastMinute}>
        <Text style={s.label}>Quante ore prima</Text>
        <Segmented
          options={Array.from(new Set([...LAST_MINUTE_HOURS, ex.lastMinuteHours]))
            .sort((a, b) => a - b)
            .map((h) => ({ value: String(h), label: `${h}h` }))}
          value={String(ex.lastMinuteHours)}
          onChange={(v) => onChange({ ...ex, lastMinuteHours: Number(v) })}
        />
      </GrowIn>
    </View>
  );

  const onSave = async () => {
    setBusy(true);
    const ok = await save({
      appBookingActors: draft.appBookingActors,
      appBookingActorsByPath: draft.appBookingActorsByPath,
      studentBookingExceptions: draft.studentBookingExceptions,
      studentBookingExceptionsByPath: draft.studentBookingExceptionsByPath,
    });
    setBusy(false);
    if (ok) close();
  };

  const choices: Array<{ value: BookingChoice; label: string; sub: string }> = [
    ...MODE_OPTIONS,
    { value: 'per_path', label: 'Diversa per percorso', sub: 'Una regola per auto, moto e patenti superiori.' },
  ];

  return (
    <FormSheet
      testID="school-booking-app"
      busy={busy}
      dirty={changed && !closing}
      cta={
        changed || busy ? (
          <Animated.View entering={FadeIn.duration(200).reduceMotion(ReduceMotion.Never)}>
            <Button label="Salva" onPress={() => void onSave()} busy={busy} testID="school-booking-app-save" />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">Prenotazione dall'app</Text>
      <Text style={s.lead}>Chi può prenotare le guide dall'app.</Text>
      <View style={s.list}>
        {choices.map((c) => (
          <PickRow key={c.value} label={c.label} sub={c.sub} on={st.choice === c.value} onPress={() => setDraft((d) => chooseBooking(d, c.value))} />
        ))}
      </View>

      <GrowIn show={st.choice === 'exceptions'}>
        <Text style={s.section}>Quando possono prenotare</Text>
        {exceptionsEditor(draft.studentBookingExceptions, setExceptions)}
      </GrowIn>

      <GrowIn show={st.choice === 'per_path'}>
        {PATH_BUCKETS.map((b) => {
          const mode = st.bucketMode(b.key);
          const ex = st.bucketExceptions(b.key);
          return (
            <View key={b.key}>
              <Text style={s.section}>{b.label}</Text>
              <Text style={s.cats}>{b.cats}</Text>
              <Segmented<BookingMode>
                options={[
                  { value: 'open', label: 'Attiva' },
                  { value: 'exceptions', label: 'Eccezioni' },
                  { value: 'closed', label: 'Spenta' },
                ]}
                value={mode}
                onChange={(v) =>
                  setDraft((d) => {
                    const cur = bookingState(d);
                    const next = cur.applyMode(v, cur.bucketExceptions(b.key));
                    return cur.setBucket(b.key, next.actors, next.exceptions);
                  })
                }
              />
              <GrowIn show={mode === 'exceptions'}>
                {exceptionsEditor(ex, (nextEx) =>
                  setDraft((d) => {
                    const cur = bookingState(d);
                    return cur.setBucket(b.key, 'instructors', nextEx);
                  }),
                )}
              </GrowIn>
            </View>
          );
        })}
      </GrowIn>
      {st.choice === 'exceptions' || st.choice === 'per_path' ? (
        <Animated.Text entering={FadeIn.duration(200).reduceMotion(ReduceMotion.Never)} style={s.note}>
          Gli scambi tra allievi non dipendono da qui: stanno in «Guide e app allievi».
        </Animated.Text>
      ) : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.meta, marginTop: ab(6) },
  list: { marginTop: ab(12) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(28), marginBottom: ab(4) },
  cats: { ...V2_TYPE.meta, marginBottom: ab(12) },
  label: { ...V2_TYPE.body, marginTop: ab(16), marginBottom: ab(10) },
  note: { ...V2_TYPE.meta, color: V2.ink2, marginTop: ab(20) },
});
