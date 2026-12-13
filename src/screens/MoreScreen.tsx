import React, { useCallback, useMemo, useState } from 'react';
import { LoadingDots } from '../components/v2/LoadingDots';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SessionFace } from '../components/ClayAccountParts';
import { ToastNotice, type ToastTone } from '../components/ToastNotice';
import { Bone, Cascade, CascadeItem, ListRow, ListSection, PressableScale, ProfileHeroCard, SkeletonPulse, TabPage, type HeroStat } from '../components/v2';
import { HERO_BADGE, HERO_FACE } from '../components/v2/ProfileHeroCard';
import { useDeleteAccount, useNotificationsRow } from '../profile/useAccountRows';
import { useProfilePhoto } from '../profile/useProfilePhoto';
import { useStaffSettings } from '../profile/useStaffSettings';
import { useWhatsAppAlerts } from '../profile/useWhatsAppAlerts';
import { useSession } from '../context/SessionContext';
import { useVehiclesEnabled } from '../hooks/useVehiclesEnabled';
import { useInstructorHours } from '../hooks/queries/useInstructorHours';
import { V2, V2_GUTTER, V2_SHADOW } from '../theme/v2';
import { isInstructor, isOwner } from '../utils/roles';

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

  // Mai rotelle: finché il dato non c'è, un osso della sua misura.
  const loadingHint = (width: number) => (
    <SkeletonPulse>
      <Bone w={width} h={12} r={6} />
    </SkeletonPulse>
  );

  // Nella card il nome breve, come Airbnb («Tiziano»); quello intero sta in «Nome».
  const name = user?.name?.trim() || user?.email?.split('@')[0] || 'Il tuo profilo';

  // Veicoli, Luoghi, Pagellino e Aspetto agenda sono di tutto lo staff; il
  // titolare li trova sotto «Autoscuola» insieme ad «Agenda», l'istruttore
  // sotto «Lavoro».
  const workRows = [
    vehiclesEnabled ? <ListRow key="vehicles" icon="car" label="Veicoli" onPress={() => go('vehicles')} testID="more-vehicles" /> : null,
    <ListRow key="locations" icon="pin" label="Luoghi guida" onPress={() => go('locations')} testID="more-locations" />,
    <ListRow key="evaluation" icon="clipboard" label="Pagellino" onPress={() => go('evaluation-sheet')} testID="more-evaluation-sheet" />,
    <ListRow key="appearance" icon="palette" label="Aspetto agenda" onPress={() => go('appearance')} testID="more-appearance" />,
  ];

  return (
    <>
      <StatusBar style="dark" />
      <ToastNotice message={toast?.text ?? null} tone={toast?.tone} onHide={() => setToast(null)} />
      <TabPage title="Tu" refreshing={refreshing} onRefresh={onRefresh} testID="more-screen">
        <Cascade fast={!!month.stats?.[0]?.value}>
          <CascadeItem index={0} style={s.hero}>
            <ProfileHeroCard
              face={<EditableFace />}
              name={name.split(' ')[0]}
              subtitle={school}
              stats={instructor && instructorId ? month.stats : null}
              onStatsPress={instructor && instructorId ? () => go('instructor-hours') : undefined}
              statsHref={instructor && instructorId ? '/(tabs)/more/instructor-hours' : undefined}
              statsLabel={`Ore di guida di ${month.label}`}
              testID="profile-hero"
            />
          </CascadeItem>

          {error ? <Text style={s.error}>{error}</Text> : null}

          <CascadeItem index={1}>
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
              toggle={{ value: whatsapp.enabled, busy: whatsapp.busy, onChange: (v) => void whatsapp.change(v) }}
              testID="more-whatsapp"
            />
          </ListSection>
          </CascadeItem>

          <CascadeItem index={2}>
          <ListSection title={owner ? 'Autoscuola' : 'Lavoro'}>
            {owner ? (
              <ListRow
                key="agenda"
                icon="calendar"
                label="Agenda"
                subtitle={settings.loading ? loadingHint(120) : `${settings.availabilityWeeks} settimane prenotabili`}
                onPress={() => go('agenda-settings')}
                testID="more-agenda"
              />
            ) : null}
            {workRows}
          </ListSection>
          </CascadeItem>

          <CascadeItem index={3}>
          <ListSection title="Preferenze">
            {instructor ? (
              <ListRow
                key="availability"
                icon="clock"
                label="Disponibilità"
                subtitle={
                  settings.loading
                    ? loadingHint(90)
                    : settings.availabilityMode === 'publication'
                      ? 'Pubblicazione'
                      : 'Predefinita'
                }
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

          <CascadeItem index={4}>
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
  return { stats, label, refetch: q.refetch };
}

/**
 * Il volto della card col tondino che cambia la foto, nello stesso punto e
 * nella stessa proporzione del distintivo di Airbnb (95/308 del volto, in
 * basso a destra, a filo del volto): lime pieno con la fotocamera `V2.onLime`
 * (nera, regola «lime al posto del rosa»), ombra `thumb`. La pillola bianca
 * «Modifica» resta per i volti grandi dei fogli (§2.7).
 * Tocco su volto o tondino = cambia la foto.
 */
function EditableFace() {
  const { user } = useSession();
  const { choose, uploading } = useProfilePhoto();
  return (
    <PressableScale onPress={choose} accessibilityRole="button" accessibilityLabel="Cambia foto profilo" testID="profile-photo">
      <SessionFace user={user} size={HERO_FACE} />
      <View style={[s.badge, V2_SHADOW.thumb]}>
        {uploading ? <LoadingDots color={V2.onLime} size={4} /> : <Ionicons name="camera" size={Math.floor(HERO_BADGE * 0.42)} color={V2.onLime} />}
      </View>
    </PressableScale>
  );
}

const s = StyleSheet.create({
  hero: { paddingHorizontal: V2_GUTTER, marginBottom: 8 },
  badge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: HERO_BADGE,
    height: HERO_BADGE,
    borderRadius: HERO_BADGE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: V2.lime,
  },
  error: { fontSize: 14, lineHeight: 20, color: '#C13515', marginTop: 14, paddingHorizontal: V2_GUTTER },
});
