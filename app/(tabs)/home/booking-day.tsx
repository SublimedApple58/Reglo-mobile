import React, { useMemo, useRef, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { bookingFlowStore } from '../../../src/stores/bookingFlowStore';
import { CalendarWeekHeader, FormSheet, MonthsCalendar, isoDay, useScrollToDay } from '../../../src/components/v2';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { useSession } from '../../../src/context/SessionContext';
import { useBookingOptions } from '../../../src/hooks/queries/useBookingOptions';
import { resolveStudentBookingPolicy } from '../../../src/utils/studentBookingPolicy';
import { fullWeekLine, fullWeekOf } from '../../../src/utils/weeklyLimit';

const dateIso = (d: Date) => isoDay(d.getFullYear(), d.getMonth(), d.getDate());
const isoDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const WEEKDAYS = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

/**
 * «Quando?» della prenotazione (allievo) — v2 (13/12/2026, piano 001,
 * anteprima `prenota/50`): un foglio sopra «Prenota una guida», non più il
 * modale fatto a mano. Stesso calendario di `select-date` (titolo a sinistra,
 * L M M G V S D fermi, mesi che scorrono, giorno scelto al centro), ma qui i
 * giorni fuori finestra, senza disponibilità o in una settimana piena sono
 * spenti e la riga sopra i giorni dice perché. Tocco = sceglie e torna giù.
 */
export default function BookingDayScreen() {
  const router = useRouter();
  const live = useSyncExternalStore(bookingFlowStore.subscribe, bookingFlowStore.get);
  const lastRef = useRef(live);
  if (live) lastRef.current = live;
  const data = live ?? lastRef.current;
  const cal = useScrollToDay();

  const { user } = useSession();
  const policy = resolveStudentBookingPolicy(useBookingOptions(user?.id ?? null).data);
  const lastMinuteUntil =
    policy && !policy.hold && policy.mode === 'exceptions' && policy.exceptions.lastMinute && policy.lastMinuteUntil
      ? new Date(policy.lastMinuteUntil)
      : null;

  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }, []);
  const calendarMonths = data?.calendarMonths;
  const calFrom = useMemo(
    () => (calendarMonths?.length ? new Date(calendarMonths[0].year, calendarMonths[0].month, 1) : new Date()),
    [calendarMonths],
  );
  const bookedDatesSet = data?.bookedDatesSet;
  const markedIso = useMemo(() => {
    const out = new Set<string>();
    bookedDatesSet?.forEach((k) => {
      const [y, m, d] = k.split('-').map(Number);
      out.add(isoDay(y, m, d));
    });
    return out;
  }, [bookedDatesSet]);
  const bookingMaxDate = data?.bookingMaxDate ?? today;
  // Con l'ultimo minuto la finestra finisce prima del limite di prenotazione.
  const maxDate = lastMinuteUntil && lastMinuteUntil < bookingMaxDate ? lastMinuteUntil : bookingMaxDate;
  const weeklyLimit = data?.weeklyLimit ?? null;
  // La prima settimana piena ancora in vista: la riga sopra i giorni dice
  // perché quei giorni sono spenti e da quando si può scegliere.
  const fullLine = useMemo(() => {
    if (!weeklyLimit) return null;
    const first = Object.keys(weeklyLimit.weeks)
      .filter((k) => weeklyLimit.weeks[k].full)
      .sort()
      .map((k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); })
      .find((monday) => monday.getTime() + 7 * 86_400_000 > today.getTime() && monday <= maxDate);
    return first ? fullWeekLine(weeklyLimit, first, today) : null;
  }, [weeklyLimit, today, maxDate]);

  if (!data) return <View style={s.empty} />;
  const { preferredDate, unavailableDatesSet } = data;

  return (
    <FormSheet
      testID="booking-day-sheet"
      scrollProps={cal.scrollProps}
      fixedTop={
        <View>
          <Text style={s.title} accessibilityRole="header">Quando?</Text>
          <Text style={s.sub}>{`${WEEKDAYS[preferredDate.getDay()]} ${preferredDate.getDate()} ${MONTHS[preferredDate.getMonth()]}`}</Text>
          {fullLine ? <Text style={s.note} testID="booking-day-week-full">{fullLine}</Text> : null}
          <CalendarWeekHeader style={s.week} />
        </View>
      }
    >
      <View ref={cal.calRef} onLayout={cal.measure}>
        <MonthsCalendar
          from={calFrom}
          count={calendarMonths?.length ?? 2}
          selection={{ kind: 'single', value: dateIso(preferredDate) }}
          onPress={(d) => {
            bookingFlowStore.set({ preferredDate: isoDate(d) });
            router.back();
          }}
          isDisabled={(d) => {
            const date = isoDate(d);
            const dk = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
            return !(date >= today && date <= maxDate) || unavailableDatesSet.has(dk) || !!fullWeekOf(weeklyLimit, date);
          }}
          marked={markedIso}
          onMeasureSelected={cal.onMeasureSelected}
          testID="booking-day-calendar"
        />
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  title: { ...V2_TYPE.title },
  sub: { ...V2_TYPE.body, color: V2.ink2, marginTop: ab(4) },
  note: { ...V2_TYPE.body, color: V2.ink, marginTop: ab(16) },
  week: { marginTop: ab(24) },
});
