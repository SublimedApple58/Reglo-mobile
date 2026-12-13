import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, InteractionManager, Linking, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { ToastNotice, ToastTone } from '../components/ToastNotice';
import { Bone, IconButton, PushPage, Segmented, SkeletonPulse } from '../components/v2';
import { DefaultAvailabilityEditor } from './DefaultAvailabilityEditor';
import { PublicationModeEditor } from './PublicationModeEditor';
import { useAutoscuolaSettings } from '../hooks/queries/useAutoscuolaSettings';
import { useInstructorSettings } from '../hooks/queries/useInstructorSettings';
import { useInstructorAvailabilityMode } from '../hooks/queries/useInstructorAvailabilityMode';
import { queryKeys } from '../hooks/queries/queryKeys';
import { AbsencesSection } from '../components/availability/AbsencesSection';
import { regloApi } from '../services/regloApi';
import type { AvailabilityMode } from '../types/regloApi';
import { V2, V2_TYPE, ab } from '../theme/v2';
import { softEnter } from '../utils/motion';
import { useSession } from '../context/SessionContext';

/**
 * v2 (fase Agenda-M, 13/12/2026): pagina spinta (`PushPage`) come le pagine
 * interne di Airbnb — indietro tondo, titolo grande nel contenuto, niente
 * copertina né card; sotto la settimana a colpo d'occhio, i giorni e le
 * eccezioni in righe v2. Il testo che segue descrive la versione clay.
 *
 * Disponibilità dell'istruttore — REG-639 clay, direzione «D · Mix». Si apre
 * dall'orologio nella testata dell'Agenda: copertina della sede in alto (la
 * foto caricata dal titolare da web, `coverPhotoUrl` della sessione; senza foto
 * o se non si carica, il segnaposto `sedeFoto`), indietro clay sopra la copertina, poi una card in rilievo
 * che sale sulla copertina con titolo, riga e la settimana a colpo d'occhio;
 * sotto le righe dei giorni e le eccezioni (ClaySection/ClayList).
 *
 * REG-794 «per conto di»: con il parametro `instructorId` di un altro
 * istruttore la apre il titolare (foglio istruttore di Oggi, orologio della
 * settimana in Agenda). Allora: «Disponibilità di Sara», modalità di QUELL'
 * istruttore (rotta B1) con il segmentato in testa e l'avviso prima del cambio,
 * Chiama in alto a destra e in fondo le Assenze (malattia, ferie, periodi).
 */
type Params = { instructorId?: string; name?: string; phone?: string; focus?: string };

const MODE_OPTIONS: Array<{ value: AvailabilityMode; label: string }> = [
  { value: 'default', label: 'Predefinita' },
  { value: 'publication', label: 'A pubblicazione' },
];

export const InstructorAvailabilityScreen = () => {
  const { instructorId: myInstructorId, activeCompanyId, refreshMe } = useSession();
  const params = useLocalSearchParams<Params>();
  // Per conto di un altro istruttore (solo il titolare ci arriva con il parametro).
  const forId = params.instructorId && params.instructorId !== myInstructorId ? params.instructorId : null;
  const instructorId = forId ?? myInstructorId;
  const forFirst = forId ? (params.name ?? '').trim().split(/\s+/)[0] || 'istruttore' : null;
  const phone = forId && params.phone ? params.phone : null;

  const queryClient = useQueryClient();
  const scrollRef = useRef<ScrollView>(null);
  const [editorKey, setEditorKey] = useState(0);
  const [segKey, setSegKey] = useState(0);
  const [modeSaving, setModeSaving] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null);
  // Prima l'animazione del push, poi le Assenze (che leggono dal backend).
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const task = InteractionManager.runAfterInteractions(() => setSettled(true));
    return () => task.cancel();
  }, []);

  // Mode + horizon come from the (cached, persisted) settings queries. The
  // persisted cache paints instantly; the background refetch corrects it.
  const autoSettings = useAutoscuolaSettings();
  const instrSettings = useInstructorSettings();
  const ownerMode = useInstructorAvailabilityMode(forId);
  const weeks = autoSettings.data?.availabilityWeeks ?? 4;
  const availabilityMode: AvailabilityMode = forId
    ? ownerMode.data ?? 'default'
    : instrSettings.data?.settings?.availabilityMode ?? 'default';
  const modeLoading = forId
    ? ownerMode.isLoading && !ownerMode.data
    : instrSettings.isLoading && !instrSettings.data;
  const modeError = !!forId && ownerMode.isError && !ownerMode.data;

  // Lasciando la schermata, Oggi e l'agenda rileggono la disponibilità della scuola.
  useEffect(() => {
    if (!forId) return;
    return () => {
      void queryClient.invalidateQueries({ queryKey: ['school-availability', activeCompanyId] });
      void queryClient.invalidateQueries({ queryKey: ['out-of-availability', activeCompanyId] });
    };
  }, [forId, queryClient, activeCompanyId]);

  const handleRefresh = useCallback(async () => {
    await Promise.all([
      autoSettings.refetch(),
      forId ? ownerMode.refetch() : instrSettings.refetch(),
      refreshMe().catch(() => undefined),
      // REG-799: il rimontaggio da solo non rilegge settimane ancora «fresche»
      // in cache (5 min): tirando giù si vuole lo stato vero del server.
      queryClient.invalidateQueries({ queryKey: ['publication-week', activeCompanyId], refetchType: 'none' }),
      queryClient.invalidateQueries({ queryKey: ['published-weeks', activeCompanyId], refetchType: 'none' }),
    ]);
    setEditorKey((k) => k + 1); // force the active editor to remount + refetch
  }, [autoSettings, instrSettings, ownerMode, forId, refreshMe, queryClient, activeCompanyId]);

  const onToast = useCallback((text: string, tone: ToastTone = 'success') => {
    setToast({ text, tone });
  }, []);

  // ── Modalità (titolare): avviso, poi la rotta B1; niente scrittura ottimistica ──
  const changeMode = useCallback(async (next: AvailabilityMode) => {
    if (!forId) return;
    setModeSaving(true);
    try {
      const res = await regloApi.setInstructorAvailabilityMode(forId, next);
      queryClient.setQueryData(queryKeys.instructorAvailabilityMode(activeCompanyId, forId), res.availabilityMode);
      setEditorKey((k) => k + 1);
      onToast(next === 'publication' ? `${forFirst} ora pubblica le settimane` : `${forFirst} ora usa gli orari predefiniti`);
    } catch (err) {
      setSegKey((k) => k + 1);
      onToast(err instanceof Error ? err.message : 'Errore nel cambio di modalità', 'danger');
    } finally {
      setModeSaving(false);
    }
  }, [forId, forFirst, queryClient, activeCompanyId, onToast]);

  const askMode = useCallback((next: AvailabilityMode) => {
    if (modeSaving || next === availabilityMode) return;
    // Il segmentato nativo si è già spostato: se si annulla, torna dov'era.
    const undo = () => setSegKey((k) => k + 1);
    const toPublication = next === 'publication';
    Alert.alert(
      toPublication ? `Passare ${forFirst} alla pubblicazione?` : `Riportare ${forFirst} agli orari predefiniti?`,
      toPublication
        ? 'Gli allievi potranno prenotare solo le settimane che pubblichi. Gli orari predefiniti restano salvati.'
        : 'Gli allievi prenoteranno sugli orari di ogni settimana. Le settimane pubblicate restano salvate.',
      [
        { text: 'Annulla', style: 'cancel', onPress: undo },
        { text: 'Passa', onPress: () => { void changeMode(next); } },
      ],
      { cancelable: true, onDismiss: undo },
    );
  }, [modeSaving, availabilityMode, forFirst, changeMode]);

  // Aperta da «Assenze» (Oggi): una volta pronta, scorre alla sezione. Si tiene
  // l'ultima posizione: sopra, gli editor possono ancora crescere (skeleton → righe).
  const focusedRef = useRef(false);
  const absencesYRef = useRef(0);
  const onAbsencesY = useCallback((y: number) => {
    absencesYRef.current = y;
    if (params.focus !== 'absences' || focusedRef.current) return;
    focusedRef.current = true;
    setTimeout(() => scrollRef.current?.scrollTo({ y: Math.max(0, absencesYRef.current - 70), animated: true }), 350);
  }, [params.focus, scrollRef]);

  const isPublication = availabilityMode === 'publication';
  const title = forFirst ? `Disponibilità di ${forFirst}` : 'Disponibilità';
  const intro = forId ? (
    <View style={styles.seg}>
      <Segmented
        key={segKey}
        options={MODE_OPTIONS}
        value={availabilityMode}
        onChange={askMode}
        testID="availability-mode-segmented"
      />
    </View>
  ) : null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <ToastNotice message={toast?.text ?? null} tone={toast?.tone} onHide={() => setToast(null)} />
      <PushPage
        title={title}
        scrollRef={scrollRef}
        testID="availability-screen"
        scrollProps={{
          refreshControl: <RefreshControl refreshing={false} onRefresh={handleRefresh} tintColor={V2.ink} colors={[V2.ink]} />,
        }}
        right={
          phone ? (
            <IconButton
              icon="call-outline"
              onPress={() => { void Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`); }}
              label={`Chiama ${forFirst}`}
              testID="availability-call"
            />
          ) : undefined
        }
      >
        {!instructorId ? (
          <Text style={styles.empty}>Il tuo account non è ancora collegato a un profilo istruttore.</Text>
        ) : modeError ? (
          <>
            {intro}
            <Text style={styles.empty}>Disponibilità non caricata. Tira giù per riprovare.</Text>
          </>
        ) : modeLoading ? (
          <SkeletonPulse style={styles.skeleton}>
            {Array.from({ length: 5 }).map((_, i) => (
              <View key={i} style={styles.skRow}>
                <Bone w={110} h={16} />
                <Bone w={150} h={13} style={styles.skSub} />
              </View>
            ))}
          </SkeletonPulse>
        ) : (
          <Animated.View entering={softEnter()} key={editorKey}>
            {intro}
            {isPublication ? (
              <PublicationModeEditor instructorId={instructorId} onToast={onToast} forName={forFirst ?? undefined} />
            ) : (
              <DefaultAvailabilityEditor instructorId={instructorId} weeks={weeks} onToast={onToast} forName={forFirst ?? undefined} />
            )}
          </Animated.View>
        )}

        {forId && forFirst && settled && !modeLoading ? (
          <Animated.View entering={softEnter()} onLayout={(e) => onAbsencesY(e.nativeEvent.layout.y)}>
            <AbsencesSection instructorId={forId} firstName={forFirst} onToast={onToast} />
          </Animated.View>
        ) : null}
      </PushPage>
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  seg: { marginTop: ab(20) },
  empty: { ...V2_TYPE.callout, marginTop: ab(16) },
  skeleton: { marginTop: ab(24) },
  skRow: { paddingVertical: ab(16) },
  skSub: { marginTop: 8 },
});
