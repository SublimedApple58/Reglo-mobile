import React, { useCallback, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ClayLargeTitleScroll } from '../components/ClayLargeTitle';
import { AppVersionFooter, CLAY_DANGER } from '../components/ClayAccountParts';
import { MonthHoursCard } from '../components/MonthHoursCard';
import { ProfileHero } from '../components/StudentProfileParts';
import { SkeletonBlock } from '../components/Skeleton';
import { ToastNotice, type ToastTone } from '../components/ToastNotice';
import { ProfileCard, ProfileRow, ProfileSection } from '../profile/ProfileList';
import { useDeleteAccount, useNotificationsRow } from '../profile/useAccountRows';
import { useStaffSettings } from '../profile/useStaffSettings';
import { useWhatsAppAlerts } from '../profile/useWhatsAppAlerts';
import { CLAY } from '../theme/clay';
import { useSession } from '../context/SessionContext';
import { useVehiclesEnabled } from '../hooks/useVehiclesEnabled';
import { softStagger } from '../utils/motion';
import { isInstructor, isOwner } from '../utils/roles';

/**
 * Tab «Tu» di istruttore e titolare — piano 008, anteprime approvate 03–07
 * (11/12). Stesso linguaggio del Profilo allievo (REG-966): testata «chi sei»
 * col bollino della fotocamera, per chi guida la card del mese (apre «Ore di
 * guida»), poi Contatti, Autoscuola (titolare) o Lavoro (istruttore),
 * Preferenze, Account. Niente icone nelle righe; «Esci» nero, rosso solo
 * «Elimina account». La pagina «Impostazioni» e il foglio «Modifica profilo»
 * non ci sono più: le loro righe stanno qui, nome e cellulare si cambiano uno
 * alla volta (`more/profile-edit?campo=`).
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

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      await refreshMe();
      await settings.reload();
    } finally {
      setRefreshing(false);
    }
  }, [refreshMe, settings]);

  const loadingHint = (width: number) => <SkeletonBlock width={width} height={11} radius={6} />;

  // Veicoli, Luoghi, Pagellino e Aspetto agenda sono di tutto lo staff; il
  // titolare li trova sotto «Autoscuola» insieme ad «Agenda», l'istruttore
  // sotto «Lavoro».
  const workRows = [
    vehiclesEnabled ? <ProfileRow key="vehicles" label="Veicoli" onPress={() => go('vehicles')} testID="more-vehicles" /> : null,
    <ProfileRow key="locations" label="Luoghi guida" onPress={() => go('locations')} testID="more-locations" />,
    <ProfileRow key="evaluation" label="Pagellino" onPress={() => go('evaluation-sheet')} testID="more-evaluation-sheet" />,
    <ProfileRow key="appearance" label="Aspetto agenda" onPress={() => go('appearance')} testID="more-appearance" />,
  ];

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <ToastNotice message={toast?.text ?? null} tone={toast?.tone} onHide={() => setToast(null)} />
      <ClayLargeTitleScroll
        title="Tu"
        contentContainerStyle={s.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={CLAY.ink3} colors={[CLAY.ink]} />
        }
      >
        <Animated.View entering={softStagger(0)}>
          <ProfileHero user={user} school={school} />
        </Animated.View>

        {error ? <Text style={s.error}>{error}</Text> : null}

        {instructor && instructorId ? (
          <Animated.View entering={softStagger(1)} style={s.month}>
            <MonthHoursCard instructorId={instructorId} onPress={() => go('instructor-hours')} />
          </Animated.View>
        ) : null}

        <Animated.View entering={softStagger(2)}>
          <ProfileSection title="Contatti">
            <ProfileCard>
              <ProfileRow
                key="nome"
                label="Nome"
                value={user?.name?.trim() || null}
                onPress={() => openEdit('nome')}
                testID="more-name"
              />
              <ProfileRow
                key="cellulare"
                label="Cellulare"
                value={user?.phone?.trim() || 'Da aggiungere'}
                onPress={() => openEdit('cellulare')}
                testID="more-phone"
              />
              {user?.email ? <ProfileRow key="email" label="Email" value={user.email} testID="more-email" /> : null}
              <ProfileRow
                key="whatsapp"
                label="Avvisi su WhatsApp"
                toggle={{ value: whatsapp.enabled, busy: whatsapp.busy, onChange: (v) => void whatsapp.change(v) }}
                testID="more-whatsapp"
              />
            </ProfileCard>
          </ProfileSection>
        </Animated.View>

        <Animated.View entering={softStagger(3)}>
          <ProfileSection title={owner ? 'Autoscuola' : 'Lavoro'}>
            <ProfileCard>
              {owner ? (
                <ProfileRow
                  key="agenda"
                  label="Agenda"
                  subtitle={settings.loading ? loadingHint(120) : `${settings.availabilityWeeks} settimane prenotabili`}
                  onPress={() => go('agenda-settings')}
                  testID="more-agenda"
                />
              ) : null}
              {workRows}
            </ProfileCard>
          </ProfileSection>
        </Animated.View>

        <Animated.View entering={softStagger(4)}>
          <ProfileSection title="Preferenze">
            <ProfileCard>
              {instructor ? (
                <ProfileRow
                  key="availability"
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
              <ProfileRow
                key="notifications"
                label="Notifiche"
                subtitle={notifications.enabled ? 'Attive' : 'Disattivate'}
                onPress={notifications.tap}
                testID="more-notifications"
              />
            </ProfileCard>
          </ProfileSection>
        </Animated.View>

        <Animated.View entering={softStagger(5)}>
          <ProfileSection title="Account">
            <ProfileCard>
              {owner ? (
                // REG-773: solo il titolare. Apre il foglio di conferma.
                <ProfileRow
                  key="maintenance"
                  label="Modalità manutenzione"
                  subtitle="Blocca subito l’accesso all’account"
                  onPress={() => go('maintenance')}
                  testID="more-maintenance"
                />
              ) : null}
              <ProfileRow key="esci" label="Esci" noChevron onPress={() => void signOut()} testID="more-sign-out" />
              <ProfileRow
                key="elimina"
                label="Elimina account"
                danger
                noChevron
                disabled={deletion.deleting}
                onPress={deletion.ask}
                testID="more-delete-account"
              />
            </ProfileCard>
          </ProfileSection>
          <AppVersionFooter />
        </Animated.View>
      </ClayLargeTitleScroll>
    </View>
  );
};

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: CLAY.bg },
  content: { paddingHorizontal: 20, paddingBottom: 140 },
  // La card del mese esce di 4 come le ProfileCard: sta a 16 dal bordo.
  month: { marginTop: 24, marginHorizontal: -4 },
  error: { fontSize: 14, lineHeight: 20, color: CLAY_DANGER, marginTop: 14, paddingHorizontal: 4 },
});
