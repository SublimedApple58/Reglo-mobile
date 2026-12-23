import React, { useCallback, useMemo } from 'react';
import { Linking, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Cascade, CascadeItem, Face, ListRow, ListSection, ProfileHeroCard, PushPage, SkHero, SkListSection, type HeroStat } from '../../components/v2';
import { HERO_FACE } from '../../components/v2/ProfileHeroCard';
import { useInstructorHours } from '../../hooks/queries/useInstructorHours';
import { ToastNotice } from '../../components/ToastNotice';
import { useSession } from '../../context/SessionContext';
import { useInstructorsList, useInstructorsOverview } from '../../hooks/queries/useInstructors';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { absenceText, nextAbsence, periodPresets } from '../../owner/instructors';
import { sickLeaveSheetStore, type LeaveKind } from '../../stores/sickLeaveSheetStore';
import { ab } from '../../theme/v2';

/**
 * Scheda istruttore del titolare (piano titolare/001 fase 2) — la scheda di Impostazioni › Istruttori del web nelle
 * parti che servono dal telefono: contatti, disponibilità, assenze (malattia, ferie), ore di guida.
 * Aperture: Disponibilità e Ore di guida = push (pagine intere, già esistenti); Segna malattia / Segna ferie = il form
 * sheet dell'Agenda (`sick-leave`, lo stesso componente, registrato anche nella tab «Tu»).
 * Restano sul web: modalità autonoma e codice QR.
 */
export function InstructorDetailScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { activeCompanyId, instructorId: myInstructorId } = useSession();
  const params = useLocalSearchParams<{ id: string; name?: string }>();
  const list = useInstructorsList();
  const overview = useInstructorsOverview();
  const [toast, setToast] = React.useState<string | null>(null);

  const who = useMemo(() => list.data?.find((i) => i.id === params.id) ?? null, [list.data, params.id]);
  const name = who?.name ?? params.name ?? 'Istruttore';
  const phone = who?.phone?.trim() || null;
  const email = overview.data?.emails?.[params.id] ?? null;
  const absence = useMemo(() => nextAbsence(overview.data?.blocks ?? [], params.id), [overview.data, params.id]);
  const me = params.id === myInstructorId;

  // La disponibilità «per conto di» vuole id, nome e telefono (stessi parametri del menu dell'Agenda); per sé niente.
  const forParams = me ? undefined : { instructorId: params.id, name, phone: phone ?? '' };

  const openLeave = useCallback(
    (kind: LeaveKind) => {
      sickLeaveSheetStore.set({
        kind,
        initialDate: new Date().toISOString(),
        instructorId: params.id,
        forInstructorName: me ? null : name,
        onApplied: async () => {
          await qc.invalidateQueries({ queryKey: queryKeys.instructorsOverview(activeCompanyId) });
          await qc.invalidateQueries({ queryKey: ['agenda-bootstrap'] });
          await qc.invalidateQueries({ queryKey: ['instructor-blocks'] });
        },
        onDone: (message) => setToast(message),
      });
      router.push('/(tabs)/more/sick-leave' as never);
    },
    [params.id, me, name, qc, activeCompanyId, router],
  );

  // Card protagonista (Hiro 23/12, profilo di Airbnb): due numeri veri. Settimana = guide da lunedì a domenica,
  // mese = ore guidate; la stessa API di «Ore di guida», già in cache se la pagina del team è stata aperta.
  const periods = useMemo(() => periodPresets(), []);
  const week = useInstructorHours(periods.week.from, periods.week.to, params.id);
  const month = useInstructorHours(periods.month.from, periods.month.to, params.id);
  const monthName = MONTHS_LOWER[new Date().getMonth()];
  const heroStats: HeroStat[] = [
    { value: week.data ? String(week.data.total.appointmentCount) : week.isLoading ? null : '0', label: 'guide in settimana' },
    { value: month.data ? hoursText(month.data.total.totalMinutes) : month.isLoading ? null : '0 h', label: `guidate a ${monthName}` },
  ];

  return (
    <>
      <ToastNotice message={toast} tone="success" onHide={() => setToast(null)} />
      <PushPage title="Istruttore" testID="owner-instructor">
        <Cascade still={!!list.data} pending={list.isLoading || overview.isLoading}>
          <CascadeItem index={0} style={s.hero} bones={<SkHero stats={2} />}>
            <ProfileHeroCard
              face={<Face userId={who?.userId ?? params.id} name={name} size={HERO_FACE} />}
              name={name}
              // L'assenza in corso o la prossima: l'unico stato che conta per chi organizza l'agenda.
              subtitle={absence ? absenceText(absence) : null}
              stats={heroStats}
              onStatsPress={() => router.push({ pathname: '/(tabs)/more/instructor-hours', params: { instructorId: params.id, name } } as never)}
              statsLabel={`Ore di guida di ${name}`}
              testID="instructor-hero"
            />
          </CascadeItem>
          <CascadeItem index={1} bones={<SkListSection rows={[1, 1]} />}>
            <ListSection title="Contatti">
              <ListRow
                icon="phone"
                label="Telefono"
                value={phone ?? 'Non indicato'}
                valueEmpty={!phone}
                onPress={phone ? () => void Linking.openURL(`tel:${phone}`) : undefined}
                noChevron={!phone}
                testID="instructor-phone"
              />
              <ListRow
                icon="mail"
                label="Email"
                value={email ?? 'Non indicata'}
                valueEmpty={!email}
                onPress={email ? () => void Linking.openURL(`mailto:${email}`) : undefined}
                noChevron={!email}
                testID="instructor-email"
              />
            </ListSection>
          </CascadeItem>

          <CascadeItem index={2} bones={<SkListSection rows={[1, 2, 1]} />}>
            <ListSection title="Lavoro">
              <ListRow
                icon="clock"
                label="Disponibilità"
                onPress={() => router.push((forParams ? { pathname: '/(tabs)/more/availability', params: forParams } : '/(tabs)/more/availability') as never)}
                testID="instructor-availability"
              />
              <ListRow
                icon="calendar"
                label="Assenze"
                subtitle={absence ? absenceText(absence) : 'Nessuna in programma'}
                onPress={() => router.push({ pathname: '/(tabs)/more/availability', params: { ...(forParams ?? {}), focus: 'absences' } } as never)}
                testID="instructor-absences"
              />
              <ListRow
                icon="chart"
                label="Ore di guida"
                onPress={() => router.push({ pathname: '/(tabs)/more/instructor-hours', params: { instructorId: params.id, name } } as never)}
                testID="instructor-hours-row"
              />
            </ListSection>
          </CascadeItem>

          <CascadeItem index={3} bones={<SkListSection rows={[1, 1]} />}>
            <ListSection title="Segna un'assenza">
              <ListRow icon="medical" label="Malattia" onPress={() => openLeave('sick')} testID="instructor-sick" />
              <ListRow icon="calendar" label="Ferie" onPress={() => openLeave('vacation')} testID="instructor-vacation" />
            </ListSection>
          </CascadeItem>
        </Cascade>
      </PushPage>
    </>
  );
}

const MONTHS_LOWER = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
/** «46 h», «12,5 h»: come la card della tab Tu. */
const hoursText = (min: number) => `${String(Math.round((min / 60) * 2) / 2).replace('.', ',')} h`;

const s = StyleSheet.create({
  hero: { marginTop: ab(8), marginBottom: ab(8) },
});
