import React, { useCallback, useMemo, useState } from 'react';
// eslint-disable-next-line @typescript-eslint/no-deprecated -- expo-clipboard non è nel binario: il Clipboard di RN è OTA-safe.
import { Clipboard, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { ToastNotice, type ToastTone } from '../components/ToastNotice';
import { useProfileRoutes } from '../components/StudentProfileParts';
import { Cascade, CascadeItem, GrowIn, LineIcon, ListRow, ListSection, ProfileHeroCard, SkHero, SkListSection, TabPage, type HeroStat, type LineIconName } from '../components/v2';
import { useBookingOptions } from '../hooks/queries/useBookingOptions';
import { isMotoLicenseCategory } from '../utils/license';
import { formatQuizCode, useMyQuizCode } from '../hooks/queries/useQuiz';
import * as Haptics from '../utils/haptics';
import { EditableFace } from '../profile/EditableFace';
import { useDeleteAccount, useNotificationsRow } from '../profile/useAccountRows';
import { useWhatsAppAlerts } from '../profile/useWhatsAppAlerts';
import { WhatsAppWaitNote } from '../profile/WhatsAppWaitNote';
import { useMyProfileData } from '../hooks/queries/useMyProfileData';
import { useMyStudentAvailability } from '../hooks/queries/useMyStudentAvailability';
import { useStudentRecap } from '../hooks/useStudentHistory';
import { useStudentPhase } from '../hooks/useStudentPhase';
import { useSession } from '../context/SessionContext';
import { V2, V2_GUTTER, V2_TYPE } from '../theme/v2';
import { formatDrivingTime } from '../utils/date';
import { isStudent } from '../utils/roles';
import { DEFAULT_BANDS, payloadRanges, summaryText } from '../utils/studentAvailability';

/**
 * Tab «Profilo» dell'allievo — design system v2, pattern Profilo di Airbnb
 * (§3.1, piano 004 fase 1): lo stesso scheletro della «Tu» di istruttore e
 * titolare. Titolo grande con l'header che collassa, card protagonista (volto
 * col tondino della foto, nome, autoscuola; in pratica i numeri: guide fatte e
 * ore al volante, che aprono la tab Guide), poi le righe con l'icona a linea:
 * la pratica («I tuoi dati», «Documenti», col modulo Gestionale), Contatti,
 * Guide, Preferenze, Account. Nessuna riga in meno rispetto a prima; la
 * versione dell'app passa in «Informazioni», come nella «Tu».
 *
 * `awaiting` (REG-966 fase 3): il profilo aperto dal volto della home in
 * attesa, pagina spinta nello stack della Home. Ha il tondo indietro e non
 * mostra ciò che in attesa non serve: guide, disponibilità, QR dell'istruttore.
 */
export const SettingsScreen = ({ awaiting = false }: { awaiting?: boolean } = {}) => {
  const router = useRouter();
  const profileRoutes = useProfileRoutes();
  const { user, companies, activeCompanyId, refreshMe, signOut, autoscuolaRole } = useSession();
  // REG-802: disponibilità a fasce. In attesa la riga non c'è: niente lettura.
  const availabilityQ = useMyStudentAvailability(!awaiting);

  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const showToast = useCallback((text: string, tone: ToastTone) => setToast({ text, tone }), []);
  const notifications = useNotificationsRow(showToast);
  const deletion = useDeleteAccount({ student: true, signOut, onError: setError });
  const profileData = useMyProfileData();
  const whatsapp = useWhatsAppAlerts(isStudent(autoscuolaRole));
  // REG-975: codice per i PC della sala quiz. Solo se il server lo manda (allievo col posto quiz e backend REG-975).
  const quizCode = useMyQuizCode(isStudent(autoscuolaRole));
  const copyQuizCode = useCallback(() => {
    if (!quizCode) return;
    Clipboard.setString(quizCode.toUpperCase());
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    showToast('Codice copiato', 'success');
  }, [quizCode, showToast]);

  // REG-786: in pratica le guide stanno nella tab Guide; qui la riga resta per le altre fasi.
  const { phase, licenseCategory, transmission, needsLicensePath } = useStudentPhase();
  const practice = phase === 'PRATICA';
  // Piano 021 fase 7 (variante A, Tiziano 19/12/2026): patente in corso e istruttore assegnato, due righe calme
  // sotto la card come «Il mio lavoro / Vivo a» del profilo Airbnb. Dati già in cache (fase, booking-options della
  // Home): nessuna chiamata nuova. Solo la categoria in corso; una riga senza dato non c'è.
  const bookingOptions = useBookingOptions(awaiting ? null : user?.id ?? null).data;
  const licenseLine =
    licenseCategory && !needsLicensePath
      ? `Patente ${licenseCategory}${
          !isMotoLicenseCategory(licenseCategory) && (transmission === 'manual' || transmission === 'automatic')
            ? transmission === 'manual'
              ? ' · cambio manuale'
              : ' · cambio automatico'
            : ''
        }`
      : null;
  const instructorName = bookingOptions?.assignedInstructorName?.trim() || null;
  const instructorLine = instructorName ? `Il tuo istruttore è ${instructorName}` : null;
  const showLessonsRow = !awaiting && !practice;
  const recapQ = useStudentRecap(!awaiting && practice ? user?.id ?? null : null);

  const school = useMemo(
    () => companies.find((item) => item.id === activeCompanyId)?.name ?? null,
    [companies, activeCompanyId],
  );

  const openEdit = useCallback(
    (campo: 'cellulare' | 'nome') => router.push({ pathname: profileRoutes.edit, params: { campo } } as never),
    [router, profileRoutes.edit],
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      await refreshMe();
      await recapQ.refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Non riesco ad aggiornare');
    } finally {
      setRefreshing(false);
    }
  }, [refreshMe, recapQ]);

  // I numeri solo in pratica e con almeno una guida fatta (a zero non dicono niente).
  const recap = recapQ.recap;
  const stats: HeroStat[] | null =
    !practice || awaiting
      ? null
      : recap
        ? recap.count > 0
          ? [
              { value: String(recap.count), label: recap.count === 1 ? 'guida fatta' : 'guide fatte' },
              { value: formatDrivingTime(recap.minutes), label: 'al volante' },
            ]
          : null
        : recapQ.loading
          ? [
              { value: null, label: 'guide fatte' },
              { value: null, label: 'al volante' },
            ]
          : null;

  // Nella card il nome breve, come Airbnb; quello intero sta in «Nome».
  const name = user?.name?.trim() || user?.email?.split('@')[0] || 'Il tuo profilo';
  const phone = user?.phone?.trim() || null;
  const availabilityText =
    summaryText(payloadRanges(availabilityQ.data), availabilityQ.data?.bands ?? DEFAULT_BANDS) ?? 'Non ancora indicate';
  // Skeleton (piano 013): ossi sopra il contenuto finché la tab non è a fuoco e non ci sono numeri, iscrizione,
  // documenti e disponibilità; poi una dissolvenza di 200 ms. Niente ossi a mano dentro le righe.
  const pending =
    (!!stats && !stats[0]?.value) || profileData.deciding || profileData.loading || (!awaiting && availabilityQ.isLoading);
  const contactRows = [...(profileData.gestionale || profileData.deciding ? [] : [1 as const]), 1 as const, ...(user?.email ? [1 as const] : []), 1 as const];
  const prefRows = [...(showLessonsRow ? [1 as const] : []), ...(awaiting ? [] : [2 as const, 2 as const]), 2 as const];

  return (
    <>
      <StatusBar style="dark" />
      <ToastNotice message={toast?.text ?? null} tone={toast?.tone} onHide={() => setToast(null)} />
      <TabPage
        title="Profilo"
        refreshing={refreshing}
        onRefresh={onRefresh}
        onBack={awaiting ? () => router.back() : undefined}
        testID="profile-screen"
      >
        <Cascade fast={!!stats?.[0]?.value || !stats} pending={pending}>
          <CascadeItem index={0} style={s.hero} bones={<SkHero stats={stats ? 2 : 0} style={s.heroBones} />}>
            <ProfileHeroCard
              face={<EditableFace />}
              name={name.split(' ')[0]}
              subtitle={school}
              stats={stats}
              onStatsPress={stats ? () => router.navigate('/(tabs)/guide' as never) : undefined}
              statsLabel="Le tue guide"
              testID="profile-hero"
            />
            <GrowIn show={!!licenseLine}>
              <AboutLine icon="license" text={licenseLine} first testID="profile-license" />
            </GrowIn>
            <GrowIn show={!!instructorLine}>
              <AboutLine icon="person" text={instructorLine} first={!licenseLine} testID="profile-instructor" />
            </GrowIn>
          </CascadeItem>

          {error ? <Text style={s.error}>{error}</Text> : null}

          {profileData.gestionale ? (
            <CascadeItem index={1} bones={<SkListSection rows={[2, 2]} />}>
              <ListSection title="La tua iscrizione">
                <ListRow
                  key="dati"
                  icon="clipboard"
                  label="I tuoi dati"
                  subtitle="Anagrafica, contratto, privacy"
                  onPress={() => router.push(profileRoutes.dati as never)}
                  testID="profile-data"
                />
                <ListRow
                  key="documenti"
                  icon="license"
                  label="Documenti"
                  subtitle={profileData.documentsRow.text}
                  subtitleTodo={profileData.documentsRow.todo}
                  onPress={() => router.push(profileRoutes.documenti as never)}
                  testID="profile-documents"
                />
              </ListSection>
            </CascadeItem>
          ) : null}

          <GrowIn show={!!quizCode}>
            <ListSection title="Sala quiz">
              <ListRow
                icon="document"
                label="Codice quiz"
                subtitle="Per i PC della sala quiz"
                value={quizCode ? formatQuizCode(quizCode) : null}
                noChevron
                onPress={copyQuizCode}
                testID="profile-quiz-code"
              />
            </ListSection>
          </GrowIn>

          <CascadeItem index={2} bones={<SkListSection rows={contactRows} />}>
            <ListSection title="Contatti">
              {profileData.gestionale || profileData.deciding ? null : (
                <ListRow key="nome" icon="person" label="Nome" value={user?.name?.trim() || null} onPress={() => openEdit('nome')} testID="profile-name" />
              )}
              <ListRow
                key="cellulare"
                icon="phone"
                label="Cellulare"
                value={phone ?? 'Da aggiungere'}
                valueEmpty={!phone}
                onPress={() => openEdit('cellulare')}
                testID="profile-phone"
              />
              {user?.email ? <ListRow key="email" icon="mail" label="Email" value={user.email} testID="profile-email" /> : null}
              <ListRow
                key="whatsapp"
                icon="chatDots"
                label="Avvisi su WhatsApp"
                subtitle={<WhatsAppWaitNote phase={whatsapp.phase} />}
                toggle={{ value: whatsapp.enabled, busy: whatsapp.busy || whatsapp.phase === 'waiting', onChange: (v) => void whatsapp.change(v) }}
                testID="profile-whatsapp"
              />
            </ListSection>
          </CascadeItem>

          <CascadeItem index={3} bones={<SkListSection rows={prefRows} />}>
            <ListSection title="Preferenze">
              {showLessonsRow ? (
                <ListRow key="guide" icon="car" label="Le tue guide" onPress={() => router.push('/(tabs)/settings/le-tue-guide')} testID="profile-lessons" />
              ) : null}
              {/* REG-966: in attesa non si prenota né ci si associa all'istruttore. */}
              {awaiting ? null : (
                <ListRow
                  key="disponibilita"
                  icon="clock"
                  label="Disponibilità"
                  subtitle={availabilityText}
                  onPress={() => router.push('/(tabs)/settings/availability')}
                  testID="profile-availability"
                />
              )}
              {/* REG-451: la card stampata dice «tab Profilo → Scansiona QR». */}
              {awaiting ? null : (
                <ListRow
                  key="qr"
                  icon="personCheck"
                  label="Scansiona QR"
                  subtitle="Associati al tuo istruttore"
                  onPress={() => router.push('/(tabs)/settings/associa-istruttore')}
                  testID="profile-scan-qr"
                />
              )}
              <ListRow
                key="notifiche"
                icon="bell"
                label="Notifiche"
                subtitle={notifications.enabled ? 'Attive' : 'Disattivate'}
                onPress={notifications.tap}
                testID="profile-notifications"
              />
            </ListSection>
          </CascadeItem>

          <CascadeItem index={4} bones={<SkListSection rows={[1, 1, 1]} />}>
            <ListSection title="Account">
              <ListRow key="about" icon="info" label="Informazioni" onPress={() => router.push(profileRoutes.about as never)} testID="profile-about" />
              <ListRow key="esci" icon="logout" label="Esci" noChevron onPress={() => void signOut()} testID="profile-sign-out" />
              <ListRow
                key="elimina"
                icon="trash"
                label="Elimina account"
                danger
                noChevron
                disabled={deletion.deleting}
                onPress={deletion.ask}
                testID="profile-delete-account"
              />
            </ListSection>
          </CascadeItem>
        </Cascade>
      </TabPage>
    </>
  );
};

/** Riga «chi sei» sotto la card (Airbnb: icona a linea 24 + una riga 16/400, niente filo, niente chevron). */
function AboutLine({ icon, text, first, testID }: { icon: LineIconName; text: string | null; first?: boolean; testID?: string }) {
  return (
    <View style={[s.about, first && s.aboutFirst]} testID={testID}>
      <LineIcon name={icon} />
      <Text style={s.aboutText} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { paddingHorizontal: V2_GUTTER, marginBottom: 8 },
  // Margine DENTRO la riga (GrowIn misura l'altezza del contenuto).
  about: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingTop: 12 },
  aboutFirst: { paddingTop: 24 },
  aboutText: { ...V2_TYPE.body, flex: 1 },
  heroBones: { marginHorizontal: V2_GUTTER, marginBottom: 8 },
  error: { fontSize: 14, lineHeight: 20, color: V2.danger, marginTop: 14, paddingHorizontal: V2_GUTTER },
});
