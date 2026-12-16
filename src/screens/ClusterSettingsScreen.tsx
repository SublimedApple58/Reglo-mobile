import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../hooks/queries/queryKeys';
import { useSession } from '../context/SessionContext';
import {
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- expo-clipboard non è nel binario
  // corrente (aggiungerlo richiede una build nativa): il Clipboard core di RN è OTA-safe.
  Clipboard,
  RefreshControl,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { WEEKLY_LIMIT_MINUTES_DEFAULT, formatHalfHours } from '../utils/weeklyLimit';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useFocusEffect, useRouter } from 'expo-router';
import { ToastNotice, ToastTone } from '../components/ToastNotice';
import { regloApi } from '../services/regloApi';
import type { StudentBookingExceptions } from '../types/regloApi';
import { timePickerStore } from '../stores/timePickerStore';
import { groupStudentsStore } from '../stores/groupStudentsStore';
import { clusterSettingsStore, type ClusterCompanyDefaults, type ClusterPatch } from '../stores/clusterSettingsStore';
import { Button, Cascade, CascadeItem, ListRow, ListSection, PushPage, SkListSection, type LineIconName } from '../components/v2';
import { V2, V2_TYPE, ab } from '../theme/v2';
import { V2_FONT } from '../theme/fonts';

const timeStringToDate = (hhmm: string | undefined | null): Date => {
  const safe = hhmm ?? '08:00';
  const [h, m] = safe.split(':').map(Number);
  const d = new Date();
  d.setHours(h ?? 8, m ?? 0, 0, 0);
  return d;
};
const dateToTimeString = (d: Date): string =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

const DEFAULTS: ClusterCompanyDefaults = {
  bookingSlotDurations: [30, 60],
  roundedHoursOnly: false,
  appBookingActors: 'students',
  instructorBookingMode: 'manual_engine',
  swapEnabled: false,
  studentCancellationEnabled: true,
  bookingCutoffEnabled: false,
  bookingCutoffTime: '18:00',
  weeklyBookingLimitEnabled: false,
  weeklyBookingLimit: 3,
  weeklyAbsenceEnabled: false,
  restrictedTimeRangeEnabled: false,
  restrictedTimeRangeStart: '08:00',
  restrictedTimeRangeEnd: '13:00',
};

export const ClusterSettingsScreen = () => {
  const router = useRouter();
  // Piano 006 punto 4: le impostazioni sono in cache persistita (`useInstructorSettings`):
  // si applicano prima del primo disegno, niente skeleton; senza cache le descrizioni
  // arrivano in dissolvenza al posto dello scheletro.
  const queryClient = useQueryClient();
  const { activeCompanyId } = useSession();
  const settingsKey = queryKeys.instructorSettings(activeCompanyId);
  const cached = useRef(queryClient.getQueryData<Awaited<ReturnType<typeof regloApi.getInstructorSettings>>>(settingsKey)).current;
  const cachedAtMount = !!cached;
  const [loading, setLoading] = useState(!cached);
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null);
  const [saving, setSaving] = useState(false);
  // La rotella solo quando l'utente tira giù (il primo caricamento è lo scheletro).
  const [pulling, setPulling] = useState(false);

  const [companyDefaults, setCompanyDefaults] = useState<ClusterCompanyDefaults>(DEFAULTS);
  const [bookingSlotDurations, setBookingSlotDurations] = useState<number[]>([30, 60]);
  const [roundedHoursOnly, setRoundedHoursOnly] = useState(false);
  const [appBookingActors, setAppBookingActors] = useState<string | undefined>(undefined);
  const [appBookingActorsByPath, setAppBookingActorsByPath] = useState<{ moto?: string; auto?: string; pro?: string } | undefined>(undefined);
  // Prenotazione «solo eccezioni»: serve solo al riepilogo della riga (le
  // eccezioni si modificano nel foglio booking-rules → booking-exceptions).
  const [bookingExceptions, setBookingExceptions] = useState<StudentBookingExceptions | undefined>(undefined);
  const [instructorBookingMode, setInstructorBookingMode] = useState<string | undefined>(undefined);
  const [swapEnabled, setSwapEnabled] = useState<boolean | undefined>(undefined);
  const [studentCancellationEnabled, setStudentCancellationEnabled] = useState<boolean | undefined>(undefined);
  const [bookingCutoffEnabled, setBookingCutoffEnabled] = useState<boolean | undefined>(undefined);
  const [bookingCutoffTime, setBookingCutoffTime] = useState<string | undefined>(undefined);
  const [weeklyLimitEnabled, setWeeklyLimitEnabled] = useState<boolean | undefined>(undefined);
  const [weeklyLimit, setWeeklyLimit] = useState<number | undefined>(undefined);
  const [weeklyLimitMinutes, setWeeklyLimitMinutes] = useState<number | undefined>(undefined);
  const [weeklyAbsenceEnabled, setWeeklyAbsenceEnabled] = useState<boolean | undefined>(undefined);
  const [restrictedTimeEnabled, setRestrictedTimeEnabled] = useState<boolean | undefined>(undefined);
  const [restrictedTimeStart, setRestrictedTimeStart] = useState<string | undefined>(undefined);
  const [restrictedTimeEnd, setRestrictedTimeEnd] = useState<string | undefined>(undefined);
  const [allStudents, setAllStudents] = useState<Array<{ id: string; firstName: string; lastName: string; assignedInstructorId: string | null; licenseCategory?: string | null; transmission?: string | null }>>([]);
  const [assignedStudentIds, setAssignedStudentIds] = useState<string[]>([]);
  const [autonomousMode, setAutonomousMode] = useState(false);
  const [inviteCode, setInviteCode] = useState<string | null>(null);

  const applySettings = useCallback((res: Awaited<ReturnType<typeof regloApi.getInstructorSettings>>) => {
      setCompanyDefaults(res.companyDefaults);
      setBookingSlotDurations(res.settings.bookingSlotDurations ?? res.companyDefaults.bookingSlotDurations);
      setRoundedHoursOnly(res.settings.roundedHoursOnly ?? res.companyDefaults.roundedHoursOnly);
      setAppBookingActors(res.settings.appBookingActors);
      setAppBookingActorsByPath(res.settings.appBookingActorsByPath);
      setBookingExceptions(res.settings.studentBookingExceptions ?? res.companyDefaults.studentBookingExceptions);
      setInstructorBookingMode(res.settings.instructorBookingMode);
      setSwapEnabled(res.settings.swapEnabled);
      setStudentCancellationEnabled(res.settings.studentCancellationEnabled);
      setBookingCutoffEnabled(res.settings.bookingCutoffEnabled);
      setBookingCutoffTime(res.settings.bookingCutoffTime);
      setWeeklyLimitEnabled(res.settings.weeklyBookingLimitEnabled);
      setWeeklyLimit(res.settings.weeklyBookingLimit);
      setWeeklyLimitMinutes(res.settings.weeklyBookingLimitMinutes);
      setWeeklyAbsenceEnabled(res.settings.weeklyAbsenceEnabled);
      setRestrictedTimeEnabled(res.settings.restrictedTimeRangeEnabled);
      setRestrictedTimeStart(res.settings.restrictedTimeRangeStart);
      setRestrictedTimeEnd(res.settings.restrictedTimeRangeEnd);
      setAllStudents(res.students ?? []);
      setAssignedStudentIds(res.assignedStudentIds ?? []);
      setAutonomousMode(res.autonomousMode === true);
      setInviteCode(res.inviteCode ?? null);
  }, []);
  useLayoutEffect(() => {
    if (cached) applySettings(cached);
    // Solo al montaggio: la cache del primo disegno.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadData = useCallback(async () => {
    try {
      const res = await queryClient.fetchQuery({ queryKey: settingsKey, queryFn: () => regloApi.getInstructorSettings(), staleTime: 0 });
      applySettings(res);
    } catch {
      setToast({ text: 'Errore nel caricamento', tone: 'danger' });
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applySettings, queryClient, activeCompanyId]);

  useEffect(() => { loadData(); }, [loadData]);
  // Al ritorno dal foglio «Chi prenota» aggiorna solo il riepilogo delle eccezioni.
  useFocusEffect(
    useCallback(() => {
      regloApi
        .getInstructorSettings()
        .then((res) =>
          setBookingExceptions(res.settings.studentBookingExceptions ?? res.companyDefaults.studentBookingExceptions),
        )
        .catch(() => {});
    }, []),
  );

  const assignedCount = useMemo(
    () => allStudents.filter((s) => assignedStudentIds.includes(s.id)).length,
    [allStudents, assignedStudentIds],
  );

  const openStudentsSheet = () => {
    groupStudentsStore.set({
      allStudents,
      assignedIds: assignedStudentIds,
      onConfirm: async (ids) => {
        // Salva subito il gruppo; la pagina cambia solo sulla risposta.
        try {
          await regloApi.updateInstructorSettings({ assignStudentIds: ids });
          setAssignedStudentIds(ids);
          setToast({ text: 'Gruppo aggiornato', tone: 'success' });
          return true;
        } catch {
          setToast({ text: 'Errore nel salvataggio', tone: 'danger' });
          return false;
        }
      },
    });
    router.push('/(tabs)/notes/group-students');
  };

  const copyInviteCode = () => {
    if (!inviteCode) return;
    Clipboard.setString(inviteCode);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setToast({ text: 'Codice copiato', tone: 'success' });
  };

  /** Giro «memorabile»: il codice si manda, non solo si copia (share sheet nativo). */
  const shareInviteCode = () => {
    if (!inviteCode) return;
    Haptics.selectionAsync().catch(() => {});
    void Share.share({
      message: `Per prenotare le guide con me su Reglo, registrati con il codice ${inviteCode}.`,
    }).catch(() => {});
  };

  const openTimePicker = (current: string, onPick: (hhmm: string) => void) => {
    timePickerStore.set({
      selectedTime: timeStringToDate(current),
      onConfirm: (d) => onPick(dateToTimeString(d)),
    });
    router.push('/(tabs)/notes/time-picker');
  };

  // I valori della pagina; i fogli ci aggiungono i loro cambi (`patch`).
  const values = {
    bookingSlotDurations, roundedHoursOnly, instructorBookingMode,
    bookingCutoffEnabled, bookingCutoffTime,
    weeklyLimitEnabled, weeklyLimit, weeklyLimitMinutes,
    restrictedTimeEnabled, restrictedTimeStart, restrictedTimeEnd,
    swapEnabled, studentCancellationEnabled, weeklyAbsenceEnabled,
  };

  /** Riallinea lo stato della pagina (solo dopo un salvataggio riuscito). */
  const apply = (patch: ClusterPatch) => {
    if ('bookingSlotDurations' in patch && patch.bookingSlotDurations) setBookingSlotDurations(patch.bookingSlotDurations);
    if ('roundedHoursOnly' in patch && patch.roundedHoursOnly !== undefined) setRoundedHoursOnly(patch.roundedHoursOnly);
    if ('instructorBookingMode' in patch) setInstructorBookingMode(patch.instructorBookingMode);
    if ('bookingCutoffEnabled' in patch) setBookingCutoffEnabled(patch.bookingCutoffEnabled);
    if ('bookingCutoffTime' in patch) setBookingCutoffTime(patch.bookingCutoffTime);
    if ('weeklyLimitEnabled' in patch) setWeeklyLimitEnabled(patch.weeklyLimitEnabled);
    if ('weeklyLimit' in patch) setWeeklyLimit(patch.weeklyLimit);
    if ('weeklyLimitMinutes' in patch) setWeeklyLimitMinutes(patch.weeklyLimitMinutes);
    if ('restrictedTimeEnabled' in patch) setRestrictedTimeEnabled(patch.restrictedTimeEnabled);
    if ('restrictedTimeStart' in patch) setRestrictedTimeStart(patch.restrictedTimeStart);
    if ('restrictedTimeEnd' in patch) setRestrictedTimeEnd(patch.restrictedTimeEnd);
    if ('swapEnabled' in patch) setSwapEnabled(patch.swapEnabled);
    if ('studentCancellationEnabled' in patch) setStudentCancellationEnabled(patch.studentCancellationEnabled);
    if ('weeklyAbsenceEnabled' in patch) setWeeklyAbsenceEnabled(patch.weeklyAbsenceEnabled);
  };

  // Una chiamata con lo stato della pagina più i cambi del foglio; la pagina
  // cambia solo sulla risposta del server (niente optimistic update).
  const handleSave = async (patch: ClusterPatch): Promise<boolean> => {
    const v = { ...values, ...patch };
    if (!v.bookingSlotDurations.length) {
      setToast({ text: 'Seleziona almeno una durata', tone: 'danger' });
      return false;
    }
    setSaving(true);
    try {
      // REG-426: se ci sono override per-percorso, azzera il default cluster
      // (null) così le righe "Default" ereditano dall'autoscuola; altrimenti
      // salva il valore semplice e azzera gli override.
      const perPathActive = Boolean(
        appBookingActorsByPath &&
          (appBookingActorsByPath.moto || appBookingActorsByPath.auto || appBookingActorsByPath.pro),
      );
      await regloApi.updateInstructorSettings({
        bookingSlotDurations: v.bookingSlotDurations,
        roundedHoursOnly: v.roundedHoursOnly,
        appBookingActors: perPathActive
          ? null
          : ((appBookingActors as 'students' | 'instructors' | 'both' | undefined) ?? null),
        appBookingActorsByPath: perPathActive
          ? (appBookingActorsByPath as { moto?: 'students' | 'instructors' | 'both'; auto?: 'students' | 'instructors' | 'both'; pro?: 'students' | 'instructors' | 'both' })
          : null,
        instructorBookingMode: v.instructorBookingMode as 'manual_full' | 'manual_engine' | undefined,
        swapEnabled: v.swapEnabled,
        studentCancellationEnabled: v.studentCancellationEnabled,
        bookingCutoffEnabled: v.bookingCutoffEnabled,
        bookingCutoffTime: v.bookingCutoffTime,
        weeklyBookingLimitEnabled: v.weeklyLimitEnabled,
        weeklyBookingLimit: v.weeklyLimit,
        weeklyBookingLimitMinutes: v.weeklyLimitMinutes,
        weeklyAbsenceEnabled: v.weeklyAbsenceEnabled,
        restrictedTimeRangeEnabled: v.restrictedTimeEnabled,
        restrictedTimeRangeStart: v.restrictedTimeStart,
        restrictedTimeRangeEnd: v.restrictedTimeEnd,
        assignStudentIds: assignedStudentIds,
      });
      apply(patch);
      setToast({ text: 'Impostazioni salvate', tone: 'success' });
      return true;
    } catch {
      setToast({ text: 'Errore nel salvataggio', tone: 'danger' });
      return false;
    } finally {
      setSaving(false);
    }
  };

  // Valori, default e salvataggio per i fogli (ognuno lavora su una bozza sua).
  useEffect(() => {
    clusterSettingsStore.set({
      ...values,
      companyDefaults,
      appBookingActors, setAppBookingActors,
      appBookingActorsByPath, setAppBookingActorsByPath,
      apply,
      openTimePicker,
      saving,
      onSave: handleSave,
    });
  });

  /* ── Summaries (row hints) ── */
  const bookingSummary = useMemo(() => {
    const perPathActive = Boolean(
      appBookingActorsByPath &&
        (appBookingActorsByPath.moto || appBookingActorsByPath.auto || appBookingActorsByPath.pro),
    );
    if (perPathActive) return `Per percorso · ${bookingSlotDurations.join('/')} min`;
    const actor = appBookingActors ?? companyDefaults.appBookingActors;
    const ex = bookingExceptions;
    const exceptionsOn = !!ex && ex.enabled && (ex.slotFill || ex.groupSeats || ex.lastMinute);
    const actorLabel =
      actor === 'instructors'
        ? exceptionsOn
          ? 'Solo eccezioni'
          : 'Disattiva'
        : actor === 'both'
          ? 'Attiva · anche istruttori'
          : 'Attiva';
    return `${actorLabel} · ${bookingSlotDurations.join('/')} min`;
  }, [appBookingActors, appBookingActorsByPath, companyDefaults.appBookingActors, bookingSlotDurations, bookingExceptions]);

  const limitsSummary = useMemo(() => {
    const parts: string[] = [];
    if (bookingCutoffEnabled ?? companyDefaults.bookingCutoffEnabled) parts.push(`Cutoff ${bookingCutoffTime ?? companyDefaults.bookingCutoffTime}`);
    if (weeklyLimitEnabled ?? companyDefaults.weeklyBookingLimitEnabled) {
      // REG-840: l'unità è quella dell'autoscuola («Le guide si contano»).
      const unit = companyDefaults.weeklyBookingLimitUnit ?? 'lessons';
      parts.push(
        unit === 'minutes'
          ? `Max ${formatHalfHours(Math.round((weeklyLimitMinutes ?? companyDefaults.weeklyBookingLimitMinutes ?? WEEKLY_LIMIT_MINUTES_DEFAULT) / 30))}/sett.`
          : `Max ${weeklyLimit ?? companyDefaults.weeklyBookingLimit}/sett.`,
      );
    }
    if (restrictedTimeEnabled ?? companyDefaults.restrictedTimeRangeEnabled) parts.push(`Fascia ${restrictedTimeStart ?? companyDefaults.restrictedTimeRangeStart}–${restrictedTimeEnd ?? companyDefaults.restrictedTimeRangeEnd}`);
    return parts.length ? parts.join(' · ') : 'Nessun limite attivo';
  }, [bookingCutoffEnabled, bookingCutoffTime, weeklyLimitEnabled, weeklyLimit, weeklyLimitMinutes, restrictedTimeEnabled, restrictedTimeStart, restrictedTimeEnd, companyDefaults]);

  const extrasSummary = useMemo(() => {
    const parts: string[] = [];
    if (swapEnabled ?? companyDefaults.swapEnabled) parts.push('Scambio');
    if (studentCancellationEnabled ?? companyDefaults.studentCancellationEnabled) parts.push('Annullamento');
    if (weeklyAbsenceEnabled ?? companyDefaults.weeklyAbsenceEnabled) parts.push('Assenza');
    return parts.length ? parts.join(' · ') : 'Nessuna attiva';
  }, [swapEnabled, studentCancellationEnabled, weeklyAbsenceEnabled, companyDefaults]);

  const studentsSummary = assignedCount === 0
    ? 'Nessun allievo nel gruppo'
    : `${assignedCount} ${assignedCount === 1 ? 'allievo' : 'allievi'} nel gruppo`;

  const row = (icon: LineIconName, label: string, hint: string, onPress: () => void, testID: string) => (
    <ListRow
      key={label}
      icon={icon}
      label={label}
      // Mentre carica la descrizione tiene il suo posto (gli ossi della sezione ci stanno sopra): arrivando
      // non sposta niente.
      subtitle={loading ? ' ' : hint}
      onPress={onPress}
      testID={testID}
    />
  );

  return (
    <>
      <StatusBar style="dark" />
      <ToastNotice message={toast?.text ?? null} tone={toast?.tone} onHide={() => setToast(null)} />
      <PushPage
        title="Il mio gruppo"
        testID="cluster-settings"
        scrollProps={{ refreshControl: (
            <RefreshControl
              refreshing={pulling}
              onRefresh={() => {
                setPulling(true);
                void loadData().finally(() => setPulling(false));
              }}
              tintColor={V2.ink3}
            />
          ) }}
      >
        {/* Piano 013: ossi con la forma delle quattro righe (icona, voce, descrizione, fili) dal primo fotogramma,
            anche sopra le impostazioni in cache; poi una dissolvenza di 200 ms. */}
        <Cascade fast={cachedAtMount} pending={loading}>
        <CascadeItem index={0} bones={<SkListSection rows={[2, 2, 2, 2]} title={false} first flush />}>
        <ListSection first>
          {row('people', 'Allievi del gruppo', studentsSummary, openStudentsSheet, 'cluster-students')}
          {row('calendar', 'Prenotazione guide', bookingSummary, () => router.push('/(tabs)/notes/booking-rules' as never), 'cluster-booking')}
          {row('clock', 'Limiti e orari', limitsSummary, () => router.push('/(tabs)/notes/limits' as never), 'cluster-limits')}
          {row('sliders', 'Funzionalità extra', extrasSummary, () => router.push('/(tabs)/notes/extras' as never), 'cluster-extras')}
        </ListSection>
        </CascadeItem>

        {/* Codice di invito: chi si registra con questo codice entra
            direttamente nel gruppo. Piatto: il codice grande e due bottoni. */}
        {autonomousMode && inviteCode ? (
          <CascadeItem index={1}>
          <View style={styles.code}>
            <Text style={styles.section}>Codice di invito</Text>
            <Text style={styles.codeValue} selectable testID="cluster-invite-code" accessibilityLabel={`Codice di invito ${inviteCode.split('').join(' ')}`}>
              {inviteCode}
            </Text>
            <Text style={styles.codeHint}>Chi si registra con questo codice entra nel tuo gruppo.</Text>
            <View style={styles.codeActions}>
              <Button label="Copia" variant="secondary" size="medium" onPress={copyInviteCode} style={styles.codeBtn} testID="cluster-invite-copy" />
              <Button label="Condividi" variant="secondary" size="medium" onPress={shareInviteCode} style={styles.codeBtn} testID="cluster-invite-share" />
            </View>
          </View>
          </CascadeItem>
        ) : null}
        </Cascade>
      </PushPage>
    </>
  );
};

const styles = StyleSheet.create({
  code: { marginTop: ab(32) },
  section: { ...V2_TYPE.sectionTitle },
  codeValue: { fontFamily: V2_FONT.semibold, fontSize: 32, lineHeight: 40, letterSpacing: 6, color: V2.ink, marginTop: ab(16) },
  codeHint: { ...V2_TYPE.meta, marginTop: ab(4) },
  codeActions: { flexDirection: 'row', gap: ab(12), marginTop: ab(20) },
  codeBtn: { flex: 1 },
});
