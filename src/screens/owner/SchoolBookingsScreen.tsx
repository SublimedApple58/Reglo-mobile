import React from 'react';
import { useRouter } from 'expo-router';
import { Cascade, CascadeItem, ListRow, PushPage, SkListSection } from '../../components/v2';
import { SettingsGroup } from '../../owner/SettingsGroup';
import {
  AVAILABILITY_WEEK_OPTIONS,
  BOOKABLE_DURATIONS,
  INSTRUCTOR_MODE_TEXT,
  bookingState,
  bookingSummary,
  bookingValueOf,
  fromIso,
  plural,
  usePickMany,
  usePickOne,
  useSaveSchoolSettings,
  useSchoolSettings,
  withInstructorsToo,
} from '../../owner/schoolSettings';
import { Alert } from 'react-native';

/**
 * Prenotazioni (titolare) — Impostazioni › Prenotazioni e allievi › Generali
 * del web. Pagina spinta da «Tu» (lista lunga, niente elemento che cresce);
 * ogni scelta apre un form sheet e si salva alla scelta.
 *
 * Aperture: «Prenotazione dall'app» → foglio `school-booking-app`; «Modalità
 * degli istruttori», «Settimane prenotabili», «Durate» → foglio di scelta;
 * «Prenotazioni aperte dal» → foglio `school-booking-start`.
 */
export function SchoolBookingsScreen() {
  const router = useRouter();
  const { settings, pending } = useSchoolSettings();
  const save = useSaveSchoolSettings();
  const pickOne = usePickOne();
  const pickMany = usePickMany();

  const booking = bookingValueOf(settings);
  const st = bookingState(booking);
  const instructorsInvolved = st.perPath
    ? [st.byPath.moto, st.byPath.auto, st.byPath.pro].some((v) => v === 'instructors' || v === 'both')
    : booking.appBookingActors === 'instructors' || booking.appBookingActors === 'both';

  const weeks = settings?.availabilityWeeks ?? 4;
  const durations = settings?.bookingSlotDurations ?? [30, 60];
  const start = settings?.bookingMinStartDate ?? null;
  const unit = settings?.lessonCreditUnit === 'minutes' ? 'minutes' : 'lessons';

  return (
    <PushPage title="Prenotazioni" testID="school-bookings">
      <Cascade still pending={pending}>
        <CascadeItem index={0} bones={<SkListSection first rows={[2, 2, 2]} />}>
          <SettingsGroup
            title="Prenotazione"
            first
            items={[
              {
                key: 'actors',
                node: (
                  <ListRow
                    label="Prenotazione degli allievi dall'app"
                    subtitle={bookingSummary(booking)}
                    subtitleLines={2}
                    onPress={() => router.push('/(tabs)/more/school-booking-app' as never)}
                    testID="school-booking-actors"
                  />
                ),
              },
              {
                key: 'instructors-too',
                show: st.openActors.length > 0,
                node: (
                  <ListRow
                    label="Anche gli istruttori prenotano"
                    subtitle={st.perPath ? 'Vale per i percorsi con prenotazione attiva.' : 'Fissano le guide degli allievi dal telefono.'}
                    subtitleLines={2}
                    toggle={{ value: st.instructorsToo, onChange: (v) => void save(withInstructorsToo(booking, v)) }}
                  />
                ),
              },
              {
                key: 'mode',
                show: instructorsInvolved,
                node: (
                  <ListRow
                    label="Modalità degli istruttori"
                    subtitle={INSTRUCTOR_MODE_TEXT[settings?.instructorBookingMode ?? ''] ?? 'Da scegliere'}
                    subtitleLines={2}
                    onPress={() =>
                      pickOne({
                        title: 'Modalità degli istruttori',
                        hint: 'Come gli istruttori fissano le guide.',
                        options: (['manual_full', 'manual_engine'] as const).map((k) => ({ value: k, label: INSTRUCTOR_MODE_TEXT[k] })),
                        selected: settings?.instructorBookingMode ?? null,
                        onPick: (v) => void save({ instructorBookingMode: v as 'manual_full' | 'manual_engine' }),
                      })
                    }
                  />
                ),
              },
            ]}
          />
        </CascadeItem>

        <CascadeItem index={1} bones={<SkListSection rows={[2, 2]} />}>
          <SettingsGroup
            title="Calendario"
            items={[
              {
                key: 'weeks',
                node: (
                  <ListRow
                    label="Settimane prenotabili"
                    subtitle="Quante settimane gli allievi vedono e prenotano."
                    subtitleLines={2}
                    value={plural(weeks, 'settimana', 'settimane')}
                    onPress={() =>
                      pickOne({
                        title: 'Settimane prenotabili',
                        options: Array.from(new Set([...AVAILABILITY_WEEK_OPTIONS, weeks]))
                          .sort((a, b) => a - b)
                          .map((w) => ({ value: String(w), label: plural(w, 'settimana', 'settimane') })),
                        selected: String(weeks),
                        onPick: (v) => void save({ availabilityWeeks: Number(v) }),
                      })
                    }
                    testID="school-weeks"
                  />
                ),
              },
              {
                key: 'start',
                node: (
                  <ListRow
                    label="Prenotazioni aperte dal"
                    subtitle={start ? `Dal ${fromIso(start).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Sempre aperte'}
                    onPress={() => router.push('/(tabs)/more/school-booking-start' as never)}
                  />
                ),
              },
            ]}
          />
        </CascadeItem>

        <CascadeItem index={2} bones={<SkListSection rows={[2, 2, 2]} />}>
          <SettingsGroup
            title="Guide"
            items={[
              {
                key: 'durations',
                node: (
                  <ListRow
                    label="Durate che l'allievo può scegliere"
                    subtitle={durations.map((d) => `${d}'`).join(' · ')}
                    onPress={() =>
                      pickMany({
                        title: 'Durate prenotabili',
                        hint: 'Almeno una.',
                        options: BOOKABLE_DURATIONS.map((d) => ({ value: String(d), label: `${d} minuti` })),
                        selected: durations.map(String),
                        onPick: (values) => {
                          if (!values.length) {
                            Alert.alert('Scegli almeno una durata');
                            return;
                          }
                          void save({ bookingSlotDurations: values.map(Number).sort((a, b) => a - b) });
                        },
                      })
                    }
                    testID="school-durations"
                  />
                ),
              },
              {
                key: 'rounded',
                node: (
                  <ListRow
                    label="Solo orari tondi"
                    subtitle="Proponi solo orari pieni (16:00, 17:00)."
                    subtitleLines={2}
                    toggle={{ value: !!settings?.roundedHoursOnly, onChange: (v) => void save({ roundedHoursOnly: v }) }}
                  />
                ),
              },
              {
                key: 'unit',
                node: (
                  <ListRow
                    label="Le guide si contano"
                    subtitle={unit === 'minutes' ? 'A ore: ogni guida conta con la sua durata.' : 'A guide: ogni guida vale uno.'}
                    subtitleLines={2}
                  />
                ),
              },
            ]}
          />
        </CascadeItem>
      </Cascade>
    </PushPage>
  );
}
