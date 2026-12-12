import React, { useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { Button, FormSheet, StepperRow, ToggleRow } from '../../../src/components/v2';
import { useCloseSheet } from '../../../src/components/SheetScaffold';
import { bookingExceptionsDraftStore } from '../../../src/stores/bookingExceptionsDraftStore';
import type { BookingExceptionCases } from '../../../src/stores/bookingExceptionsDraftStore';
import { V2_TYPE, ab } from '../../../src/theme/v2';

const HOURS_MIN = 1;
const HOURS_MAX = 168;

/**
 * «Solo eccezioni»: i casi in cui gli allievi prenotano da soli (stesse voci
 * della web app). Bozza locale, «Conferma» la restituisce al foglio padre che
 * salva tutto insieme.
 *
 * v2 (12/12/2026): il titolo dice per chi valgono («Quando prenotano» o il
 * percorso), niente sottotitolo; righe con l'interruttore e il contatore di
 * Airbnb per le ore. «Conferma» compare alla prima modifica e solo con almeno
 * un caso acceso (con tutti spenti la riga sotto dice cosa fare).
 */
export default function BookingExceptionsScreen() {
  const data = useSyncExternalStore(bookingExceptionsDraftStore.subscribe, bookingExceptionsDraftStore.get);
  const [closing, close] = useCloseSheet();
  const [draft, setDraft] = useState<BookingExceptionCases | null>(() => (data ? { ...data.value } : null));
  if (!data || !draft) return <View style={s.empty} />;

  const patch = (p: Partial<BookingExceptionCases>) => setDraft((d) => (d ? { ...d, ...p } : d));
  const anyOn = draft.slotFill || draft.groupSeats || draft.lastMinute;
  const changed = (Object.keys(draft) as (keyof BookingExceptionCases)[]).some((k) => draft[k] !== data.value[k]);
  const showCta = changed && anyOn;

  return (
    <FormSheet
      dirty={changed && !closing}
      testID="booking-exceptions-sheet"
      cta={
        showCta ? (
          <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}>
            <Button
              label="Conferma"
              onPress={() => {
                data.onConfirm(draft);
                close();
              }}
              testID="booking-exceptions-done"
            />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">{data.title}</Text>
      <View style={s.rows}>
        <ToggleRow
          title="Slot liberato da un annullamento"
          subtitle="Quando un allievo annulla, gli altri ricevono una notifica: il primo che conferma prende il posto."
          value={draft.slotFill}
          onChange={(v) => patch({ slotFill: v })}
          testID="booking-exceptions-slot-fill"
        />
        <ToggleRow
          title="Posti liberi nelle guide di gruppo"
          subtitle="Quando si libera un posto in una guida di gruppo, chi partecipa alle guide di gruppo può prenderlo."
          value={draft.groupSeats}
          onChange={(v) => patch({ groupSeats: v })}
          testID="booking-exceptions-group-seats"
        />
        <ToggleRow
          title="Ultimo minuto"
          subtitle="Gli allievi prenotano da soli i posti ancora vuoti nelle prossime ore."
          value={draft.lastMinute}
          onChange={(v) => patch({ lastMinute: v })}
          testID="booking-exceptions-last-minute"
        />
        {draft.lastMinute ? (
          <StepperRow
            title="Ore prima della guida"
            value={draft.lastMinuteHours}
            min={HOURS_MIN}
            max={HOURS_MAX}
            onChange={(v) => patch({ lastMinuteHours: v })}
            testID="booking-exceptions-hours"
          />
        ) : null}
      </View>
      {!anyOn ? <Text style={s.note}>Accendi almeno un caso. Se non ne vuoi nessuno, scegli «Disattiva».</Text> : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  title: { ...V2_TYPE.title },
  rows: { marginTop: ab(12) },
  note: { ...V2_TYPE.meta, marginTop: ab(12) },
});
