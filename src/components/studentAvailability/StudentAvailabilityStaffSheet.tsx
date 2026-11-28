import React, { useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FormSheet } from '../SheetScaffold';
import { ClayList, ClayListRow } from '../clay';
import { StudentWeekCard } from './StudentWeekCard';
import { studentAvailabilitySheetStore } from '../../stores/studentAvailabilitySheetStore';
import { CLAY } from '../../theme/clay';
import { DEFAULT_BANDS, WEEK, dayTextWithHours, payloadRanges } from '../../utils/studentAvailability';

const confirmedLabel = (iso: string) =>
  new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', timeZone: 'Europe/Rome' });

/**
 * REG-802 — «Disponibilità di Giulia»: quello che l'allievo ha indicato, in
 * sola lettura per istruttore e titolare (nessuna CTA). Si apre dal dettaglio
 * allievo; i dati li ha già caricati lui.
 */
export function StudentAvailabilityStaffSheet() {
  const data = useSyncExternalStore(studentAvailabilitySheetStore.subscribe, studentAvailabilitySheetStore.get);
  if (!data) return <View style={s.empty} />;
  const { firstName, payload } = data;
  const bands = payload?.bands?.length ? payload.bands : DEFAULT_BANDS;
  const days = payloadRanges(payload);
  const has = Boolean(payload?.hasAvailability);
  const subtitle = !has
    ? 'Non ancora indicate'
    : payload?.confirmedAt
      ? `Indicate da ${firstName} il ${confirmedLabel(payload.confirmedAt)}`
      : `Indicate da ${firstName}`;

  return (
    <FormSheet title={`Disponibilità di ${firstName}`} subtitle={subtitle} testID="student-availability-staff-sheet">
      <StudentWeekCard days={days} bands={bands} rules={payload?.rules} title={`La settimana di ${firstName}`} style={s.week} />
      <ClayList style={s.gap}>
        {WEEK.map((d) => {
          const label = dayTextWithHours(days[d.key], bands);
          return (
            <ClayListRow
              key={d.key}
              title={d.full}
              subtitle={label ?? <NotAvailable />}
            />
          );
        })}
      </ClayList>
      <Text style={s.foot}>
        {has
          ? `Non vincolano le prenotazioni: ${firstName} può prenotare anche in altri orari.`
          : `L'app gliele chiede al prossimo accesso. Finché mancano non riceve gli avvisi dei posti liberi.`}
      </Text>
    </FormSheet>
  );
}

/** «Non disponibile» più tenue degli orari scelti. */
const NotAvailable = () => (
  <Text style={s.none} numberOfLines={1}>
    Non disponibile
  </Text>
);

const s = StyleSheet.create({
  none: { flexShrink: 1, fontSize: 13.5, color: CLAY.ink4 },
  empty: { flex: 1, backgroundColor: '#FFFFFF' },
  week: { marginTop: 0 },
  gap: { marginTop: 14 },
  foot: { fontSize: 13.5, lineHeight: 19, color: CLAY.ink3, marginTop: 14, paddingHorizontal: 4 },
});
