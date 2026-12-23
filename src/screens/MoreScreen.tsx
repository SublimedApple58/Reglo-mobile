import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ToastNotice, type ToastTone } from '../components/ToastNotice';
import { Cascade, CascadeItem, ListRow, ListSection, ProfileHeroCard, SkHero, SkListSection, TabPage, type HeroStat } from '../components/v2';
import { EditableFace } from '../profile/EditableFace';
import { useDeleteAccount, useNotificationsRow } from '../profile/useAccountRows';
import { useStaffSettings } from '../profile/useStaffSettings';
import { useSession } from '../context/SessionContext';
import { useVehiclesEnabled } from '../hooks/useVehiclesEnabled';
import { useInstructorHours } from '../hooks/queries/useInstructorHours';
import { V2_GUTTER } from '../theme/v2';
import { isInstructor, isOwner } from '../utils/roles';
import { useStudentsTab } from '../hooks/queries/useStudentsTab';
import { useInstructorsList } from '../hooks/queries/useInstructors';
import { useBroadcastAudience, useCompanyStaff, useSalaQuiz, useVoiceOverview } from '../hooks/queries/useOwnerStudents';

const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** «46 h», «12,5 h»: mezz'ora di precisione, virgola italiana. */
const hoursText = (min: number) => `${String(Math.round((min / 60) * 2) / 2).replace('.', ',')} h`;

/**
 * Tab «Tu» di istruttore e titolare — design system v2, pattern «Profilo» di
 * Airbnb (fase 6, §V2.0: impostazioni e profilo → card protagonista + righe
 * semplici). Titolo grande, card protagonista (volto col tondino della foto, nome,
 * autoscuola; per chi guida i numeri del mese, che aprono «Ore di guida» col
 * grafico delle settimane), poi UNA lista compatta di voci senza titoli né
 * sottotitoli (Tiziano 23/12/2026): il titolare «Impostazioni dell'account»,
 * l'istruttore «Il tuo profilo» e le voci di lavoro; Notifiche, Informazioni;
 * un filo e in fondo «Esci» (nero) ed «Elimina account» (rosso).
 */
export const MoreScreen = () => {
  const router = useRouter();
  const { user, companies, activeCompanyId, autoscuolaRole, instructorId, signOut, refreshMe } = useSession();
  const { enabled: vehiclesEnabled } = useVehiclesEnabled();
  const instructor = isInstructor(autoscuolaRole);
  const owner = isOwner(autoscuolaRole);

  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const showToast = useCallback((text: string, tone: ToastTone) => setToast({ text, tone }), []);

  const settings = useStaffSettings(autoscuolaRole, setError, (text) => showToast(text, 'success'));
  const notifications = useNotificationsRow(showToast);
  const deletion = useDeleteAccount({ student: false, signOut, onError: setError });

  const school = useMemo(
    () => companies.find((c) => c.id === activeCompanyId)?.name ?? null,
    [companies, activeCompanyId],
  );

  const go = (route: string) => router.push(`/(tabs)/more/${route}` as never);

  const month = useMonthStats(instructor ? instructorId : null);
  // Card come quella host di Airbnb (Tiziano 23/12/2026): a destra 2-3 numeri grandi con una parola sotto, mai
  // contatti (stanno in «Il tuo profilo»). Solo dati già in cache persistita: lista Allievi ed elenco istruttori.
  // Numero in arrivo = osso (`null`); un dato che non arriva (errore) toglie il suo numero, mai ossi per sempre.
  const students = useStudentsTab();
  const teachersQ = useInstructorsList();
  const studentList = students.isError ? undefined : students.data?.students;
  const heroStats: HeroStat[] | null = useMemo(() => {
    const stat = (n: number | null | undefined, one: string, many: string, failed: boolean): HeroStat[] =>
      failed && n == null ? [] : [{ value: n == null ? null : String(n), label: n === 1 ? one : many }];
    if (instructor && instructorId) {
      // Chi guida: ore e guide del mese (aprono «Ore di guida»), poi gli allievi assegnati a lui.
      const mine = studentList?.filter((st) => st.assignedInstructorId === instructorId).length;
      return month.stats ? [...month.stats, ...stat(mine, 'allievo seguito', 'allievi seguiti', students.isError)] : null;
    }
    if (!owner) return null;
    // Titolare che non guida: allievi, quanti in pratica, istruttori attivi.
    const teachers = teachersQ.isError ? undefined : teachersQ.data?.filter((i) => i.status !== 'inactive').length;
    const out = [
      ...stat(studentList?.length, 'allievo', 'allievi', students.isError),
      ...stat(studentList?.filter((st) => st.phase === 'PRATICA').length, 'in pratica', 'in pratica', students.isError),
      ...stat(teachers, 'istruttore', 'istruttori', teachersQ.isError),
    ];
    return out.length ? out : null;
  }, [instructor, instructorId, owner, month.stats, studentList, students.isError, teachersQ.data, teachersQ.isError]);
  const statsPending = !!heroStats && heroStats.some((st) => st.value === null);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      await refreshMe();
      await settings.reload();
      await month.refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refreshMe, settings, month]);

  // Nella card il nome breve, come Airbnb («Tiziano»); quello intero sta in «Nome».
  const name = user?.name?.trim() || user?.email?.split('@')[0] || 'Il tuo profilo';

  // Titolare (Tiziano 23/12/2026, «organizziamole come Airbnb»): UNA riga «Impostazioni dell'account» apre la
  // pagina con le voci del web; qui si precaricano i dati delle sue pagine (staff, comunicato, Segretaria), così
  // si aprono senza attese. L'istruttore tiene «Lavoro» con le voci di tutto lo staff.
  useBroadcastAudience(owner);
  useCompanyStaff(owner);
  useVoiceOverview(owner);
  useSalaQuiz(owner);
  // Voci della lista (prima del filo): il titolare apre le Impostazioni dell'account (contatti compresi, in «Il tuo
  // profilo»); l'istruttore ha «Il tuo profilo» e le voci di lavoro di tutto lo staff.
  const menuRows = [
    owner ? <ListRow key="settings" icon="gear" label="Impostazioni dell'account" onPress={() => go('account-settings')} testID="more-account-settings" /> : null,
    !owner ? <ListRow key="profile" icon="person" label="Il tuo profilo" onPress={() => go('profile')} testID="more-profile" /> : null,
    instructor ? <ListRow key="availability" icon="clock" label="Disponibilità" onPress={() => go('availability-mode')} testID="more-availability-mode" /> : null,
    !owner && vehiclesEnabled ? <ListRow key="vehicles" icon="car" label="Veicoli" onPress={() => go('vehicles')} testID="more-vehicles" /> : null,
    !owner ? <ListRow key="locations" icon="pin" label="Luoghi guida" onPress={() => go('locations')} testID="more-locations" /> : null,
    !owner ? <ListRow key="evaluation" icon="clipboard" label="Pagellino" onPress={() => go('evaluation-sheet')} testID="more-evaluation-sheet" /> : null,
    !owner ? <ListRow key="appearance" icon="palette" label="Aspetto agenda" onPress={() => go('appearance')} testID="more-appearance" /> : null,
    <ListRow key="notifications" icon="bell" label="Notifiche" onPress={notifications.tap} testID="more-notifications" />,
    // REG-773: solo il titolare. Apre il foglio di conferma.
    owner ? <ListRow key="maintenance" icon="wrench" label="Modalità manutenzione" onPress={() => go('maintenance')} testID="more-maintenance" /> : null,
    // Piano 002 fase 5: versione e attribuzione delle mappe.
    <ListRow key="about" icon="info" label="Informazioni" onPress={() => go('about')} testID="more-about" />,
  ].filter(Boolean);

  return (
    <>
      <StatusBar style="dark" />
      <ToastNotice message={toast?.text ?? null} tone={toast?.tone} onHide={() => setToast(null)} />
      <TabPage title="Tu" refreshing={refreshing} onRefresh={onRefresh} testID="more-screen">
        {/* Skeleton (piano 013): ogni blocco porta la sua forma, sopra il contenuto finché la tab non è a fuoco e
            i dati non ci sono (numeri del mese, impostazioni dello staff); poi una dissolvenza di 200 ms. Le righe
            delle sezioni sono le stesse del contenuto vero (1 = solo la voce, 2 = voce + riga grigia). */}
        <Cascade fast={!!heroStats && !statsPending} pending={settings.loading || month.pending || statsPending}>
          <CascadeItem index={0} style={s.hero} bones={<SkHero stats={heroStats?.length ?? 0} style={s.heroBones} />}>
            <ProfileHeroCard
              face={<EditableFace />}
              name={name.split(' ')[0]}
              subtitle={school}
              stats={heroStats}
              onStatsPress={instructor && instructorId ? () => go('instructor-hours') : undefined}
              statsHref={instructor && instructorId ? '/(tabs)/more/instructor-hours' : undefined}
              statsLabel={`Ore di guida di ${month.label}`}
              testID="profile-hero"
            />
          </CascadeItem>

          {error ? <Text style={s.error}>{error}</Text> : null}

          {/* Tiziano 23/12/2026: UNA lista di voci senza titoli di sezione né sottotitoli, con le righe standard
              (filo fra una voce e l'altra); Esci ed Elimina account in un blocco a parte in fondo. */}
          <CascadeItem index={1} bones={<SkListSection title={false} rows={menuRows.map(() => 1 as const)} />}>
            <ListSection>{menuRows}</ListSection>
          </CascadeItem>
          <CascadeItem index={2} bones={<SkListSection title={false} rows={[1, 1]} />}>
            <ListSection>
              <ListRow key="esci" icon="logout" label="Esci" noChevron onPress={() => void signOut()} testID="more-sign-out" />
              <ListRow
                key="elimina"
                icon="trash"
                label="Elimina account"
                danger
                noChevron
                disabled={deletion.deleting}
                onPress={deletion.ask}
                testID="more-delete-account"
              />
            </ListSection>
          </CascadeItem>
        </Cascade>
      </TabPage>
    </>
  );
};

/** Numeri del mese per la card protagonista: ore guidate e guide (cache della query ore). */
function useMonthStats(instructorId: string | null | undefined) {
  const { from, to, label } = useMemo(() => {
    const now = new Date();
    return {
      from: ymd(new Date(now.getFullYear(), now.getMonth(), 1)),
      to: ymd(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
      label: MONTHS[now.getMonth()],
    };
  }, []);
  const q = useInstructorHours(instructorId ? from : '', instructorId ? to : '', instructorId);
  const stats: HeroStat[] | null = q.data
    ? [
        { value: hoursText(q.data.total.totalMinutes), label: `guidate a ${label}` },
        { value: String(q.data.total.appointmentCount), label: q.data.total.appointmentCount === 1 ? 'guida' : 'guide' },
      ]
    : q.isLoading
      ? [
          { value: null, label: `guidate a ${label}` },
          { value: null, label: 'guide' },
        ]
      : null;
  // Senza niente in cache i numeri aspettano sotto lo skeleton della card (mai un osso a parte dentro la card).
  return { stats, label, refetch: q.refetch, pending: !!instructorId && q.isLoading };
}

const s = StyleSheet.create({
  hero: { paddingHorizontal: V2_GUTTER, marginBottom: 8 },
  // Gli ossi coprono il blocco intero (margini compresi): la card ossea rientra degli stessi margini.
  heroBones: { marginHorizontal: V2_GUTTER, marginBottom: 8 },
  error: { fontSize: 14, lineHeight: 20, color: '#C13515', marginTop: 14, paddingHorizontal: V2_GUTTER },
});
