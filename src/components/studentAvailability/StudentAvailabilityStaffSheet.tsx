import React, { useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Cascade, CascadeItem, FormSheet, ListRow, ListSection } from '../v2';
import { StudentWeekGrid } from './StudentWeekGrid';
import { studentAvailabilitySheetStore } from '../../stores/studentAvailabilitySheetStore';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { DEFAULT_BANDS, WEEK, dayTextWithHours, payloadRanges } from '../../utils/studentAvailability';
import { momentsCount, momentsText } from '../../utils/studentGrid';

const confirmedLabel = (iso: string) =>
  new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', timeZone: 'Europe/Rome' });

/**
 * REG-802 — «Disponibilità»: quello che l'allievo ha indicato, in sola
 * lettura per istruttore e titolare (nessuna CTA). Si apre dalla riga
 * «Disponibilità» della scheda allievo; i dati li ha già caricati lei.
 *
 * v2 (12/12/2026): titolo a sinistra senza sottotitolo; la settimana a
 * riquadri piatta (niente card) sotto il titolo di sezione col conteggio a
 * destra; poi i giorni come righe di dettaglio (giorno 16/600, orari grigi,
 * niente fili); in fondo una riga grigia con chi le ha indicate e quando e
 * che cosa vuol dire.
 */
export function StudentAvailabilityStaffSheet() {
  const data = useSyncExternalStore(studentAvailabilitySheetStore.subscribe, studentAvailabilitySheetStore.get);
  const firstName = data?.firstName ?? '';
  const payload = data?.payload ?? null;
  const bands = payload?.bands?.length ? payload.bands : DEFAULT_BANDS;
  const days = payloadRanges(payload);
  const has = Boolean(payload?.hasAvailability);
  const count = momentsCount(days, bands);
  const who = payload?.confirmedAt
    ? `Indicate da ${firstName} il ${confirmedLabel(payload.confirmedAt)}.`
    : `Indicate da ${firstName}.`;

  return (
    <Cascade pending={!data}>
      <FormSheet testID="student-availability-staff-sheet">
        <CascadeItem index={0}>
          <Text style={s.title} accessibilityRole="header">Disponibilità</Text>
        </CascadeItem>
        {data && !has ? (
          <CascadeItem index={1}>
            <Text style={s.lead}>
              {`${firstName} non le ha ancora indicate. L'app gliele chiede al prossimo accesso; finché mancano non riceve gli avvisi dei posti liberi.`}
            </Text>
          </CascadeItem>
        ) : null}
        {data && has ? (
          <>
            <CascadeItem index={1} style={s.section}>
              <View style={s.head}>
                <Text style={s.sectionTitle}>La settimana</Text>
                {count ? <Text style={s.count}>{momentsText(count)}</Text> : null}
              </View>
              <StudentWeekGrid days={days} bands={bands} rules={payload?.rules} compact />
            </CascadeItem>
            <CascadeItem index={2} style={s.section}>
              <Text style={s.sectionTitle}>Giorno per giorno</Text>
              <ListSection flush first detail>
                {WEEK.map((d) => {
                  const label = dayTextWithHours(days[d.key], bands);
                  return (
                    <ListRow
                      key={d.key}
                      label={d.full}
                      subtitle={label ?? <Text style={s.none}>Non disponibile</Text>}
                      testID={`availability-day-${d.key}`}
                    />
                  );
                })}
              </ListSection>
            </CascadeItem>
            <CascadeItem index={3}>
              <Text style={s.foot}>
                {`${who} Non vincolano le prenotazioni: ${firstName} può prenotare anche in altri orari.`}
              </Text>
            </CascadeItem>
          </>
        ) : null}
      </FormSheet>
    </Cascade>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.callout, marginTop: ab(8), lineHeight: 24 },
  section: { marginTop: ab(24) },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: ab(12), marginBottom: ab(8) },
  sectionTitle: { ...V2_TYPE.sectionTitle, marginBottom: ab(4) },
  count: { ...V2_TYPE.meta },
  none: { ...V2_TYPE.rowDetail, color: V2.ink3 },
  foot: { ...V2_TYPE.meta, marginTop: ab(16) },
});
