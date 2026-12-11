import React, { useCallback, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { SkeletonBlock } from '../components/Skeleton';
import { ToastNotice, ToastTone } from '../components/ToastNotice';
import { ClayLargeTitleScroll } from '../components/ClayLargeTitle';
import { AppVersionFooter, CLAY_DANGER } from '../components/ClayAccountParts';
import { ProfileHero, useProfileRoutes } from '../components/StudentProfileParts';
import { ProfileCard, ProfileRow, ProfileSection } from '../profile/ProfileList';
import { useDeleteAccount, useNotificationsRow } from '../profile/useAccountRows';
import { useWhatsAppAlerts } from '../profile/useWhatsAppAlerts';
import { useMyProfileData } from '../hooks/queries/useMyProfileData';
import { CLAY } from '../theme/clay';
import { softStagger } from '../utils/motion';
import { useSession } from '../context/SessionContext';
import { useMyStudentAvailability } from '../hooks/queries/useMyStudentAvailability';
import { DEFAULT_BANDS, payloadRanges, summaryText } from '../utils/studentAvailability';
import { isStudent } from '../utils/roles';
import { useStudentPhase } from '../hooks/useStudentPhase';

/**
 * `awaiting` (REG-966 fase 3): il profilo aperto dal volto della home in
 * attesa, pagina spinta nello stack della Home. Ha la freccia indietro e non
 * mostra ciò che in attesa non serve: guide, disponibilità, QR dell'istruttore.
 */
export const SettingsScreen = ({ awaiting = false }: { awaiting?: boolean } = {}) => {
  const router = useRouter();
  const profileRoutes = useProfileRoutes();
  const { user, companies, activeCompanyId, refreshMe, signOut, autoscuolaRole } = useSession();
  // REG-802: disponibilità a fasce (riga «Disponibilità» e la sua pagina, già piena all'apertura).
  // In attesa (REG-966) la riga Disponibilità non c'è: niente lettura.
  const availabilityQ = useMyStudentAvailability(!awaiting);

  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const showToast = useCallback((text: string, tone: ToastTone) => setToast({ text, tone }), []);
  const notifications = useNotificationsRow(showToast);
  const notificationsEnabled = notifications.enabled;
  const handleNotificationsTap = notifications.tap;
  const deletion = useDeleteAccount({ student: true, signOut, onError: setError });

  const activeCompany = useMemo(
    () => companies.find((item) => item.id === activeCompanyId) ?? null,
    [companies, activeCompanyId],
  );

  const handleSignOut = async () => {
    await signOut();
  };

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    setToast(null);
    try {
      await refreshMe();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel refresh');
    } finally {
      setRefreshing(false);
    }
  }, [refreshMe]);

  /* ─── Student render ─────────────────────────────────────────────── */
  // REG-786: in pratica le guide stanno nella tab Guide; qui restano per le altre fasi.
  const { phase: studentPhase } = useStudentPhase();
  const showLessonsRow = !awaiting && studentPhase !== 'PRATICA';

  const profileData = useMyProfileData();
  const whatsapp = useWhatsAppAlerts(isStudent(autoscuolaRole));
  const openEdit = useCallback(
    (campo: 'cellulare' | 'nome') => router.push({ pathname: profileRoutes.edit, params: { campo } } as never),
    [router, profileRoutes.edit],
  );

  // REG-966: pagina Profilo come le anteprime approvate (plans/gestionale/007,
  // 03–07 e 14–15). Testata «chi sei» col bollino della fotocamera; col modulo
  // Gestionale acceso la card «I tuoi dati / Documenti»; poi Contatti,
  // Preferenze, Account. Il nome si cambia qui solo a modulo spento (acceso
  // viene dall'anagrafica, lo cambia la segreteria).
  const renderStudentContent = () => (
    <>
      <Animated.View entering={softStagger(0)}>
        <ProfileHero user={user} school={activeCompany?.name ?? null} />
      </Animated.View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {profileData.gestionale ? (
        <Animated.View entering={softStagger(1)} style={styles.dossier}>
          <ProfileCard>
            <ProfileRow
              key="dati"
              label="I tuoi dati"
              subtitle="Anagrafica, contratto, privacy"
              onPress={() => router.push(profileRoutes.dati as never)}
              testID="profile-data"
            />
            <ProfileRow
              key="documenti"
              label="Documenti"
              subtitle={
                profileData.loading ? (
                  <SkeletonBlock width={120} height={11} radius={6} />
                ) : (
                  profileData.documentsRow.text
                )
              }
              subtitleTodo={profileData.documentsRow.todo}
              onPress={() => router.push(profileRoutes.documenti as never)}
              testID="profile-documents"
            />
          </ProfileCard>
        </Animated.View>
      ) : null}

      <Animated.View entering={softStagger(2)}>
        <ProfileSection title="Contatti">
          <ProfileCard>
            {profileData.gestionale || profileData.deciding ? null : (
              <ProfileRow
                key="nome"
                label="Nome"
                value={user?.name?.trim() || null}
                onPress={() => openEdit('nome')}
                testID="profile-name"
              />
            )}
            <ProfileRow
              key="cellulare"
              label="Cellulare"
              value={user?.phone?.trim() || 'Da aggiungere'}
              onPress={() => openEdit('cellulare')}
              testID="profile-phone"
            />
            {user?.email ? <ProfileRow key="email" label="Email" value={user.email} testID="profile-email" /> : null}
            <ProfileRow
              key="whatsapp"
              label="Avvisi su WhatsApp"
              toggle={{ value: whatsapp.enabled, busy: whatsapp.busy, onChange: (v) => void whatsapp.change(v) }}
              testID="profile-whatsapp"
            />
          </ProfileCard>
        </ProfileSection>
      </Animated.View>

      <Animated.View entering={softStagger(3)}>
        <ProfileSection title="Preferenze">
          <ProfileCard>
            {showLessonsRow ? (
              <ProfileRow key="guide" label="Le tue guide" onPress={() => router.push('/(tabs)/settings/le-tue-guide')} />
            ) : null}
            {/* REG-966: in attesa non si prenota né ci si associa all'istruttore. */}
            {awaiting ? null : (
              <ProfileRow
                key="disponibilita"
                label="Disponibilità"
                subtitle={
                  availabilityQ.isLoading ? (
                    <SkeletonBlock width={130} height={11} radius={6} />
                  ) : (
                    summaryText(payloadRanges(availabilityQ.data), availabilityQ.data?.bands ?? DEFAULT_BANDS) ??
                    'Non ancora indicate'
                  )
                }
                onPress={() => router.push('/(tabs)/settings/availability')}
                testID="profile-availability"
              />
            )}
            {/* REG-451: "Scansiona QR" — la card stampata dice "tab Profilo → Scansiona QR" */}
            {awaiting ? null : (
              <ProfileRow
                key="qr"
                label="Scansiona QR"
                subtitle="Associati al tuo istruttore"
                onPress={() => router.push('/(tabs)/settings/associa-istruttore')}
                testID="profile-scan-qr"
              />
            )}
            <ProfileRow
              key="notifiche"
              label="Notifiche"
              subtitle={notificationsEnabled ? 'Attive' : 'Disattivate'}
              onPress={handleNotificationsTap}
              testID="profile-notifications"
            />
          </ProfileCard>
        </ProfileSection>
      </Animated.View>

      <Animated.View entering={softStagger(4)}>
        <ProfileSection title="Account">
          <ProfileCard>
            <ProfileRow key="esci" label="Esci" onPress={handleSignOut} noChevron testID="profile-sign-out" />
            <ProfileRow
              key="elimina"
              label="Elimina account"
              danger
              noChevron
              disabled={deletion.deleting}
              onPress={deletion.ask}
              testID="profile-delete-account"
            />
          </ProfileCard>
        </ProfileSection>
        <AppVersionFooter />
      </Animated.View>
    </>
  );

  const refreshControl = (
    <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={CLAY.ink3} colors={[CLAY.ink]} />
  );

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ToastNotice message={toast?.text ?? null} tone={toast?.tone} onHide={() => setToast(null)} />

      {/* REG-966: barra nativa a titolo grande che si richiude scorrendo. Solo
          allievo: istruttore e titolare hanno tutto in «Tu» (piano 008). */}
      <ClayLargeTitleScroll
        title="Profilo"
        onBack={awaiting ? () => router.back() : undefined}
        contentContainerStyle={styles.content}
        refreshControl={refreshControl}
      >
        {renderStudentContent()}
      </ClayLargeTitleScroll>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CLAY.bg },
  content: { paddingHorizontal: 20, paddingBottom: 140 },
  dossier: { marginTop: 24 },
  error: { fontSize: 14, lineHeight: 20, color: CLAY_DANGER, marginTop: 14, paddingHorizontal: 4 },
});
