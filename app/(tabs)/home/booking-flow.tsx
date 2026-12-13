import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { bookingFlowStore, type BookingFlowState } from '../../../src/stores/bookingFlowStore';
import { optionsPickerPath, optionsPickerStore } from '../../../src/stores/optionsPickerStore';
import { Button, FormSheet, ListRow, ListSection, Segmented } from '../../../src/components/v2';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { useSession } from '../../../src/context/SessionContext';
import { useBookingOptions } from '../../../src/hooks/queries/useBookingOptions';
import { resolveStudentBookingPolicy } from '../../../src/utils/studentBookingPolicy';
import { fullWeekLine } from '../../../src/utils/weeklyLimit';

/**
 * «Prenota una guida» (allievo) — v2 (13/12/2026, piano design-system 001,
 * anteprima `prenota/50`): IL form sheet v2 (titolo al centro, X tonda grigia),
 * righe di dettaglio con l'icona a linea (Giorno · Tipo di guida · Istruttore)
 * e il valore grigio sotto, Durata col `Segmented` v2, CTA nera «Cerca orari»
 * nella barra in fondo (tre puntini in attesa). Giorno apre «Quando?»
 * (`booking-day`), un foglio sopra questo; Tipo e Istruttore il foglio di
 * scelta condiviso. Stato e callback nel `bookingFlowStore` (li semina
 * `AllievoHomeScreen`).
 */

const formatLessonType = (value: string | null | undefined) => {
  const map: Record<string, string> = {
    manovre: 'Manovre', urbano: 'Urbano', extraurbano: 'Extraurbano',
    notturna: 'Notturna', autostrada: 'Autostrada', guida: 'Guida',
  };
  return map[(value ?? '').trim().toLowerCase()] ?? value ?? 'Guida';
};

const WEEKDAYS_LONG = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
const MONTHS_LONG = [
  'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
  'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
];
/** «Giovedì 13 novembre» */
const formatLongDay = (d: Date) => `${WEEKDAYS_LONG[d.getDay()]} ${d.getDate()} ${MONTHS_LONG[d.getMonth()]}`;

/** Oltre queste voci la durata passa dal segmentato a una riga con il picker. */
const MAX_SEGMENTS = 4;
const ALL_INSTRUCTORS = '__all__';

// YYYY-MM-DD (matches the backend date-availability map keys).
const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Recompute the visible instructor list from the live date. A missing
// `instructorsByDate` entry on a LOADED date means no instructor is available
// that day; a date not yet in `availabilityDates` means "still loading" → all.
const computeVisibleInstructors = (s: BookingFlowState) => {
  if (!s.canSelectInstructor || !s.instructors.length) return s.instructors;
  const key = ymd(s.preferredDate);
  if (!(key in s.availabilityDates)) return s.instructors;
  const ids = s.instructorsByDate[key] ?? [];
  return s.instructors.filter((i) => ids.includes(i.id));
};

const FADE = FadeIn.duration(180).reduceMotion(ReduceMotion.Never);

export default function BookingFlowScreen() {
  const router = useRouter();
  const live = useSyncExternalStore(bookingFlowStore.subscribe, bookingFlowStore.get);
  // Alla chiusura il genitore svuota lo store mentre il foglio sta ancora
  // scendendo: si continua a mostrare l'ultimo stato (niente foglio vuoto).
  const lastRef = useRef(live);
  if (live) lastRef.current = live;
  const data = live ?? lastRef.current;

  // Prenotazione «solo eccezioni» con l'ultimo minuto: il server filtra già gli
  // orari, qui lo si dice soltanto (stessa cache di React Query della home).
  const { user } = useSession();
  const bookingOptions = useBookingOptions(user?.id ?? null);
  const policy = resolveStudentBookingPolicy(bookingOptions.data);
  const lastMinuteOnly = !!policy && !policy.hold && policy.mode === 'exceptions' && policy.exceptions.lastMinute;
  const lastMinuteUntil = lastMinuteOnly && policy?.lastMinuteUntil ? new Date(policy.lastMinuteUntil) : null;

  // Lo store si svuota quando questo foglio si smonta (chiuso col gesto, con la
  // X o da codice dopo la prenotazione). Finché «Orari liberi» è aperto sopra,
  // questo foglio resta montato e lo store resta pieno.
  // Niente `closeOnGesture`: intercetterebbe anche la chiusura da codice
  // (`dismissTo` dopo la prenotazione) e il foglio resterebbe aperto.
  useEffect(() => () => bookingFlowStore.clear(), []);

  // If the selected instructor is no longer available on the chosen date, fall
  // back to "Tutti" so the search isn't filtered by an unavailable instructor.
  useEffect(() => {
    const d = bookingFlowStore.get();
    if (!d || !d.canSelectInstructor || d.isLockedToInstructor || !d.selectedInstructorId) return;
    const visibleIds = computeVisibleInstructors(d).map((i) => i.id);
    if (visibleIds.length && !visibleIds.includes(d.selectedInstructorId)) {
      bookingFlowStore.set({ selectedInstructorId: null });
    }
  }, [
    data?.preferredDate,
    data?.instructors,
    data?.instructorsByDate,
    data?.availabilityDates,
    data?.selectedInstructorId,
    data?.canSelectInstructor,
    data?.isLockedToInstructor,
  ]);

  // `calendarOpen` (lo alza `AllievoHomeScreen` per aprire subito il giorno):
  // apre «Quando?» sopra questo foglio e torna giù.
  const calendarOpen = data?.calendarOpen ?? false;
  useEffect(() => {
    if (!calendarOpen) return;
    bookingFlowStore.set({ calendarOpen: false });
    router.push('/(tabs)/home/booking-day');
  }, [calendarOpen, router]);

  if (!data) return <View style={s.empty} />;

  const {
    preferredDate, durationMinutes, selectedLessonTypes, selectedInstructorId,
    loading,
    availableDurations, availableLessonTypes, canSelectLessonType, canSelectInstructor,
    isLockedToInstructor, assignedInstructorName,
    unavailableDatesSet, weeklyLimit,
    onSearchSlots, onClose,
  } = data;

  // Reactive to the in-sheet date — NOT the value seeded when the sheet opened.
  const visibleInstructors = computeVisibleInstructors(data);

  const dateKey = `${preferredDate.getFullYear()}-${preferredDate.getMonth()}-${preferredDate.getDate()}`;
  // Settimana già al completo (limite settimanale): lo si dice qui, prima di
  // cercare orari che il server rifiuterebbe alla conferma.
  const weekFullLine = weeklyLimit ? fullWeekLine(weeklyLimit, preferredDate) : null;
  const isDateAvailable = !unavailableDatesSet.has(dateKey) && !weekFullLine;

  const handleClose = () => { router.back(); onClose(); };

  // ── Tipo: scelta multipla (almeno uno) nel picker condiviso ──
  const allTypesSelected =
    availableLessonTypes.length > 1 && availableLessonTypes.every((t) => selectedLessonTypes.includes(t));
  const typeValue = allTypesSelected
    ? 'Qualsiasi'
    : selectedLessonTypes.map(formatLessonType).join(', ') || 'Qualsiasi';
  const openTypes = () => {
    optionsPickerStore.set({
      title: 'Tipo di guida',
      hint: 'Puoi sceglierne più di uno.',
      options: availableLessonTypes.map((lt) => ({ value: lt, label: formatLessonType(lt) })),
      selected: selectedLessonTypes,
      multi: true,
      onConfirm: (values) => {
        if (values.length) bookingFlowStore.set({ selectedLessonTypes: values });
      },
    });
    router.push(optionsPickerPath());
  };

  // ── Istruttore: scelta singola, «Qualsiasi» se più di uno ──
  const showInstructorPicker = !isLockedToInstructor && canSelectInstructor && visibleInstructors.length > 0;
  const selectedInstructor = visibleInstructors.find((i) => i.id === selectedInstructorId) ?? null;
  const instructorValue = selectedInstructor?.name
    ?? (visibleInstructors.length === 1 ? visibleInstructors[0].name : 'Qualsiasi');
  const openInstructors = () => {
    optionsPickerStore.set({
      title: 'Istruttore',
      hint: visibleInstructors.length < 10
        ? 'Solo gli istruttori disponibili per questo giorno.'
        : 'Se non scegli, vedrai gli orari di tutti gli istruttori.',
      options: [
        ...(visibleInstructors.length > 1 ? [{ value: ALL_INSTRUCTORS, label: 'Qualsiasi' }] : []),
        ...visibleInstructors.map((i) => ({ value: i.id, label: i.name })),
      ],
      selected: [selectedInstructorId ?? ALL_INSTRUCTORS],
      multi: false,
      onConfirm: ([value]) => {
        bookingFlowStore.set({ selectedInstructorId: !value || value === ALL_INSTRUCTORS ? null : value });
      },
    });
    router.push(optionsPickerPath());
  };

  // ── Durata: segmentato (2–4 voci), riga con picker oltre, testo se una sola ──
  const durationLabel = (d: number) => `${d} min`;
  const durationSegmented = availableDurations.length > 1 && availableDurations.length <= MAX_SEGMENTS;
  const openDurations = () => {
    optionsPickerStore.set({
      title: 'Durata',
      options: availableDurations.map((d) => ({ value: String(d), label: durationLabel(d) })),
      selected: [String(durationMinutes)],
      multi: false,
      onConfirm: ([value]) => {
        const n = Number(value);
        if (Number.isFinite(n) && n > 0) bookingFlowStore.set({ durationMinutes: n });
      },
    });
    router.push(optionsPickerPath());
  };

  // Stato del giorno scelto (non un errore): resta scritto nel foglio, accanto
  // alla CTA spenta. I rifiuti della ricerca li dice l'Avviso.
  const notice = weekFullLine
    ?? (!isDateAvailable ? 'Nessuna disponibilità per il giorno scelto. Prova un altro giorno.' : null);

  // Solo l'avviso dell'ultimo minuto sotto il titolo; niente frase di servizio.
  const subtitle = lastMinuteOnly
    ? `Puoi prenotare tu solo le guide entro ${policy!.exceptions.lastMinuteHours} ore`
    : undefined;

  return (
    <FormSheet
      title="Prenota una guida"
      subtitle={subtitle}
      testID="booking-flow-sheet"
      onClose={handleClose}
      busy={loading}
      cta={
        <Button
          label="Cerca orari"
          onPress={onSearchSlots}
          busy={loading}
          disabled={!isDateAvailable}
          testID="booking-flow-search"
        />
      }
    >
      <ListSection detail flush first>
        <ListRow
          key="day"
          icon="calendar"
          label="Giorno"
          subtitle={formatLongDay(preferredDate)}
          chevron
          onPress={() => router.push('/(tabs)/home/booking-day')}
          testID="booking-flow-day"
        />
        {canSelectLessonType && availableLessonTypes.length > 1 ? (
          <ListRow key="type" icon="car" label="Tipo di guida" subtitle={typeValue} chevron onPress={openTypes} testID="booking-flow-type" />
        ) : null}
        {isLockedToInstructor && assignedInstructorName ? (
          <ListRow key="instr" icon="person" label="Istruttore" subtitle={assignedInstructorName} testID="booking-flow-instructor" />
        ) : showInstructorPicker ? (
          <ListRow
            key="instr"
            icon="person"
            label="Istruttore"
            subtitle={instructorValue}
            chevron={visibleInstructors.length > 1}
            onPress={visibleInstructors.length > 1 ? openInstructors : undefined}
            testID="booking-flow-instructor"
          />
        ) : null}
        {availableDurations.length === 1 ? (
          <ListRow key="dur" icon="clock" label="Durata" subtitle={durationLabel(availableDurations[0])} />
        ) : !durationSegmented && availableDurations.length > 0 ? (
          <ListRow
            key="dur"
            icon="clock"
            label="Durata"
            subtitle={durationLabel(durationMinutes)}
            chevron
            onPress={openDurations}
            testID="booking-flow-duration"
          />
        ) : null}
      </ListSection>

      {durationSegmented ? (
        <View style={s.section}>
          <Text style={s.sectionTitle} accessibilityRole="header">Durata</Text>
          <Segmented
            options={availableDurations.map((d) => ({ value: String(d), label: durationLabel(d), testID: `booking-duration-${d}` }))}
            value={String(durationMinutes)}
            onChange={(v) => bookingFlowStore.set({ durationMinutes: Number(v) })}
            testID="booking-flow-duration"
          />
        </View>
      ) : null}

      {notice ? (
        <Animated.Text key={notice} entering={FADE} style={s.notice} testID="booking-flow-notice">
          {notice}
        </Animated.Text>
      ) : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  section: { marginTop: ab(24) },
  sectionTitle: { ...V2_TYPE.sectionTitle, marginBottom: ab(16) },
  notice: { ...V2_TYPE.body, color: V2.ink, marginTop: ab(20) },
});
