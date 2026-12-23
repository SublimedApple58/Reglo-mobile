import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ToastNotice, type ToastTone } from '../components/ToastNotice';
import { Cascade, CascadeItem, ListRow, ListSection, ProfileHeroCard, SkHero, SkListSection, TabPage, type HeroStat } from '../components/v2';
import { EditableFace } from '../profile/EditableFace';
import { useDeleteAccount, useNotificationsRow } from '../profile/useAccountRows';
import { useStaffSettings } from '../profile/useStaffSettings';
import { useWhatsAppAlerts } from '../profile/useWhatsAppAlerts';
import { WhatsAppWaitNote } from '../profile/WhatsAppWaitNote';
import { useSession } from '../context/SessionContext';
import { useVehiclesEnabled } from '../hooks/useVehiclesEnabled';
import { useRoadEnabled } from '../hooks/useRoadEnabled';
import { useInstructorHours } from '../hooks/queries/useInstructorHours';
import { V2_GUTTER } from '../theme/v2';
import { isInstructor, isOwner } from '../utils/roles';
import { useBroadcastAudience, useCompanyStaff, useStudentsBootstrap, useVoiceOverview } from '../hooks/queries/useOwnerStudents';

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
 * grafico delle settimane), poi Contatti, Autoscuola (titolare) o Lavoro
 * (istruttore), Preferenze, Account: le stesse righe di prima, nessuna in
 * meno. Righe con l'icona a linea; «Esci» nero, rosso solo «Elimina account».
 */
export const MoreScreen = () => {
  const router = useRouter();
  const { user, companies, activeCompanyId, autoscuolaRole, instructorId, signOut, refreshMe } = useSession();
  const { enabled: vehiclesEnabled } = useVehiclesEnabled();
  const { enabled: roadEnabled } = useRoadEnabled();
  const instructor = isInstructor(autoscuolaRole);
  const owner = isOwner(autoscuolaRole);

  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const showToast = useCallback((text: string, tone: ToastTone) => setToast({ text, tone }), []);

  const settings = useStaffSettings(autoscuolaRole, setError, (text) => showToast(text, 'success'));
  const notifications = useNotificationsRow(showToast);
  const whatsapp = useWhatsAppAlerts(instructor || owner);
  const deletion = useDeleteAccount({ student: false, signOut, onError: setError });

  const school = useMemo(
    () => companies.find((c) => c.id === activeCompanyId)?.name ?? null,
    [companies, activeCompanyId],
  );

  const go = (route: string) => router.push(`/(tabs)/more/${route}` as never);
  const openEdit = (campo: 'nome' | 'cellulare') =>
    router.push({ pathname: '/(tabs)/more/profile-edit', params: { campo } } as never);

  const month = useMonthStats(instructor ? instructorId : null);
  const heroStats = instructor && instructorId ? month.stats : null;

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

  // Veicoli, Luoghi, Pagellino e Aspetto agenda sono di tutto lo staff; il
  // titolare li trova sotto «Autoscuola» insieme ad «Agenda», l'istruttore
  // sotto «Lavoro».
  const lateCount = useStudentsBootstrap(owner).data?.late.length ?? 0;
  useBroadcastAudience(owner);
  useCompanyStaff(owner);
  const voice = useVoiceOverview(owner);
  const workRows = [
    // Piano titolare/001 fase 2: il team, solo per il titolare (in cima: è la voce più usata della sezione).
    owner ? <ListRow key="instructors" icon="people" label="Istruttori" onPress={() => go('instructors')} testID="more-instructors" /> : null,
    // Fase 7: titolari, istruttori e inviti (la pagina Utenti del web, senza gli allievi).
    owner ? <ListRow key="staff" icon="person" label="Utenti" onPress={() => go('staff')} testID="more-staff" /> : null,
    owner ? <ListRow key="team-hours" icon="chart" label="Ore di guida del team" onPress={() => go('team-hours')} testID="more-team-hours" /> : null,
    // Fase 3: le cancellazioni tardive da decidere; il numero dice se c'è qualcosa (il bootstrap qui fa anche da prefetch).
    owner ? (
      <ListRow
        key="late"
        icon="clock"
        label="Cancellazioni tardive"
        value={lateCount ? String(lateCount) : null}
        onPress={() => go('late-cancellations')}
        testID="more-late-cancellations"
      />
    ) : null,
    // Fase 4: il comunicato push come nel menu del web (il conteggio dei destinatari è precaricato qui sotto).
    owner ? <ListRow key="broadcast" icon="chat" label="Invia comunicato" onPress={() => go('broadcast')} testID="more-broadcast" /> : null,
    owner && voice.data?.featureEnabled ? (
      <ListRow
        key="voice"
        icon="phone"
        label="Segretaria"
        value={voice.data.tasks.length ? `${voice.data.tasks.length} da richiamare` : null}
        onPress={() => go('voice')}
        testID="more-voice"
      />
    ) : null,
    owner ? <ListRow key="subscription" icon="card" label="Abbonamento" onPress={() => go('subscription')} testID="more-subscription" /> : null,
    vehiclesEnabled ? <ListRow key="vehicles" icon="car" label="Veicoli" onPress={() => go('vehicles')} testID="more-vehicles" /> : null,
    <ListRow key="locations" icon="pin" label="Luoghi guida" onPress={() => go('locations')} testID="more-locations" />,
    <ListRow key="evaluation" icon="clipboard" label="Pagellino" onPress={() => go('evaluation-sheet')} testID="more-evaluation-sheet" />,
    <ListRow key="appearance" icon="palette" label="Aspetto agenda" onPress={() => go('appearance')} testID="more-appearance" />,
  ];

  const schoolRows = [
    <ListRow key="bookings" icon="calendar" label="Prenotazioni" onPress={() => go('school-bookings')} testID="more-school-bookings" />,
    <ListRow key="limits" icon="sliders" label="Limiti" onPress={() => go('school-limits')} testID="more-school-limits" />,
    <ListRow key="lessons" icon="license" label="Guide e app allievi" onPress={() => go('school-lessons')} testID="more-school-lessons" />,
    <ListRow key="types" icon="flag" label="Tipi di guida" onPress={() => go('school-lesson-types')} testID="more-school-types" />,
    <ListRow key="credits" icon="wallet" label="Crediti e annullamenti" onPress={() => go('school-credits')} testID="more-school-credits" />,
    <ListRow key="reminders" icon="clock" label="Promemoria e notifiche" onPress={() => go('school-reminders')} testID="more-school-reminders" />,
    <ListRow key="holidays" icon="home" label="Festività e chiusure" onPress={() => go('school-holidays')} testID="more-school-holidays" />,
    ...(roadEnabled ? [<ListRow key="road" icon="pin" label="Reglo Road" onPress={() => go('school-road')} testID="more-school-road" />] : []),
  ];

  return (
    <>
      <StatusBar style="dark" />
      <ToastNotice message={toast?.text ?? null} tone={toast?.tone} onHide={() => setToast(null)} />
      <TabPage title="Tu" refreshing={refreshing} onRefresh={onRefresh} testID="more-screen">
        {/* Skeleton (piano 013): ogni blocco porta la sua forma, sopra il contenuto finché la tab non è a fuoco e
            i dati non ci sono (numeri del mese, impostazioni dello staff); poi una dissolvenza di 200 ms. Le righe
            delle sezioni sono le stesse del contenuto vero (1 = solo la voce, 2 = voce + riga grigia). */}
        <Cascade fast={!!month.stats?.[0]?.value} pending={settings.loading || month.pending}>
          <CascadeItem index={0} style={s.hero} bones={<SkHero stats={heroStats ? 2 : 0} style={s.heroBones} />}>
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

          <CascadeItem index={1} bones={<SkListSection rows={user?.email ? [1, 1, 1, 1] : [1, 1, 1]} />}>
          <ListSection title="Contatti">
            <ListRow key="nome" icon="person" label="Nome" value={user?.name?.trim() || null} onPress={() => openEdit('nome')} testID="more-name" />
            <ListRow
              key="cellulare"
              icon="phone"
              label="Cellulare"
              value={user?.phone?.trim() || 'Da aggiungere'}
              valueEmpty={!user?.phone?.trim()}
              onPress={() => openEdit('cellulare')}
              testID="more-phone"
            />
            {user?.email ? <ListRow key="email" icon="mail" label="Email" value={user.email} testID="more-email" /> : null}
            <ListRow
              key="whatsapp"
              icon="chatDots"
              label="Avvisi su WhatsApp"
              subtitle={<WhatsAppWaitNote phase={whatsapp.phase} />}
              toggle={{ value: whatsapp.enabled, busy: whatsapp.busy || whatsapp.phase === 'waiting', onChange: (v) => void whatsapp.change(v) }}
              testID="more-whatsapp"
            />
          </ListSection>
          </CascadeItem>

          <CascadeItem index={2} bones={<SkListSection rows={workRows.filter(Boolean).map(() => 1 as const)} />}>
          <ListSection title={owner ? 'Autoscuola' : 'Lavoro'}>
            {workRows}
          </ListSection>
          </CascadeItem>

          {/* Piano titolare/001 fase 1: le regole dell'autoscuola, come Impostazioni del web. Ogni riga = pagina
              spinta (liste lunghe senza un elemento che cresce nel dettaglio). */}
          {owner ? (
            <CascadeItem index={3} bones={<SkListSection rows={schoolRows.map(() => 1 as const)} />}>
              <ListSection title="Regole e avvisi">{schoolRows}</ListSection>
            </CascadeItem>
          ) : null}

          <CascadeItem index={owner ? 4 : 3} bones={<SkListSection rows={instructor ? [2, 2] : [2]} />}>
          <ListSection title="Preferenze">
            {instructor ? (
              <ListRow
                key="availability"
                icon="clock"
                label="Disponibilità"
                subtitle={settings.availabilityMode === 'publication' ? 'Pubblicazione' : 'Predefinita'}
                onPress={() => go('availability-mode')}
                testID="more-availability-mode"
              />
            ) : null}
            <ListRow
              key="notifications"
              icon="bell"
              label="Notifiche"
              subtitle={notifications.enabled ? 'Attive' : 'Disattivate'}
              onPress={notifications.tap}
              testID="more-notifications"
            />
          </ListSection>
          </CascadeItem>

          <CascadeItem index={owner ? 5 : 4} bones={<SkListSection rows={owner ? [2, 1, 1, 1] : [1, 1, 1]} />}>
          <ListSection title="Account">
            {owner ? (
              // REG-773: solo il titolare. Apre il foglio di conferma.
              <ListRow
                key="maintenance"
                icon="wrench"
                label="Modalità manutenzione"
                subtitle="Blocca subito l’accesso all’account"
                onPress={() => go('maintenance')}
                testID="more-maintenance"
              />
            ) : null}
            {/* Piano 002 fase 5: versione e attribuzione delle mappe (prima la versione era in fondo alla pagina). */}
            <ListRow key="about" icon="info" label="Informazioni" onPress={() => go('about')} testID="more-about" />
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
