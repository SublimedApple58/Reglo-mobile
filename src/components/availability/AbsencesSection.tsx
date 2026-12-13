import React, { useCallback } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';

import { Bone, ListRow, ListSection, SkeletonPulse } from '../v2';
import type { ToastTone } from '../ToastNotice';
import { useInstructorAbsences } from '../../hooks/queries/useInstructorAbsences';
import { useStackBase } from '../../hooks/useStackBase';
import { useSession } from '../../context/SessionContext';
import { regloApi } from '../../services/regloApi';
import { sickLeaveSheetStore, type LeaveKind } from '../../stores/sickLeaveSheetStore';
import { absenceWord, periodRange, periodSubtitle, periodTitle, type AbsencePeriod } from '../../utils/absencePeriods';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { SOFT_SPRING, softEnter } from '../../utils/motion';
import * as Haptics from '../../utils/haptics';

const MAX_SWIPE = 116;
const SWIPE_THRESHOLD = 76;

/**
 * v2 (13/12/2026): righe v2 senza card né note di servizio; un tocco sul
 * periodo chiede conferma con l'avviso nativo (resta anche il trascinamento).
 *
 * REG-794 «Assenze» nella disponibilità di un istruttore vista dal titolare:
 * segna malattia o ferie (lo stesso foglio, `home/sick-leave`), poi i periodi
 * registrati, che si eliminano trascinandoli a sinistra (con conferma). Niente
 * scrittura ottimistica: si elimina, poi si rilegge dal backend.
 */
export function AbsencesSection({
  instructorId,
  firstName,
  onToast,
}: {
  instructorId: string;
  firstName: string;
  onToast: (text: string, tone?: ToastTone) => void;
}) {
  const router = useRouter();
  const stackBase = useStackBase('home');
  const queryClient = useQueryClient();
  const { activeCompanyId } = useSession();
  const absences = useInstructorAbsences(instructorId);
  const periods = absences.data ?? [];
  const loading = absences.isLoading && !absences.data;

  const refresh = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['instructor-absences', activeCompanyId] }),
      queryClient.invalidateQueries({ queryKey: ['agenda-bootstrap', activeCompanyId] }),
    ]);
  }, [queryClient, activeCompanyId]);

  const openLeave = (kind: LeaveKind) => {
    sickLeaveSheetStore.set({
      kind,
      initialDate: new Date().toISOString(),
      instructorId,
      forInstructorName: firstName,
      onApplied: refresh,
      onDone: (msg) => onToast(msg, 'success'),
    });
    router.push(`/(tabs)/${stackBase}/sick-leave` as never);
  };

  const askDelete = useCallback((p: AbsencePeriod) => {
    Alert.alert(
      `Eliminare ${p.kind === 'sick' ? 'la malattia' : 'le ferie'} di ${firstName}?`,
      `${absenceWord(p.kind)} · ${periodRange(p)}. Le guide già annullate restano annullate.`,
      [
        { text: 'Annulla', style: 'cancel' },
        {
          text: 'Elimina',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                for (const id of p.blockIds) await regloApi.deleteInstructorBlock(id);
                await refresh();
                onToast('Periodo eliminato', 'success');
              } catch (err) {
                onToast(err instanceof Error ? err.message : "Errore nell'eliminazione", 'danger');
                void refresh();
              }
            })();
          },
        },
      ],
    );
  }, [firstName, refresh, onToast]);

  return (
    <View>
      <ListSection title="Assenze" detail>
        <ListRow key="sick" icon="clipboard" label="Segna malattia" chevron onPress={() => openLeave('sick')} testID="absences-sick" />
        <ListRow key="vac" icon="calendar" label="Segna ferie" chevron onPress={() => openLeave('vacation')} testID="absences-vacation" />
      </ListSection>

      <ListSection title="Periodi registrati" detail>
        {loading
          ? [0, 1].map((i) => (
              <SkeletonPulse key={i} style={s.skRow}>
                <Bone w={170} h={16} />
                <Bone w={110} h={13} style={s.skSub} />
              </SkeletonPulse>
            ))
          : periods.length
            ? periods.map((p) => <PeriodRow key={p.key} period={p} onDelete={askDelete} />)
            : [<Text key="none" style={s.none}>Nessuna malattia o ferie</Text>]}
      </ListSection>
    </View>
  );
}

/** Un periodo: trascinato a sinistra rivela «Elimina»; oltre la soglia chiede conferma. */
const PeriodRow = React.memo(function PeriodRow({
  period,
  onDelete,
}: {
  period: AbsencePeriod;
  onDelete: (p: AbsencePeriod) => void;
}) {
  const tx = useSharedValue(0);
  const commit = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onDelete(period);
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-14, 14])
    .onUpdate((e) => {
      tx.value = Math.max(-MAX_SWIPE, Math.min(0, e.translationX));
    })
    .onEnd(() => {
      if (tx.value <= -SWIPE_THRESHOLD) {
        runOnJS(commit)();
        tx.value = withTiming(0, { duration: 220 });
      } else {
        tx.value = withSpring(0, SOFT_SPRING);
      }
    });

  const fgStyle = useAnimatedStyle(() => ({ transform: [{ translateX: tx.value }] }));
  const actionStyle = useAnimatedStyle(() => ({
    opacity: interpolate(-tx.value, [8, SWIPE_THRESHOLD], [0, 1], Extrapolation.CLAMP),
  }));

  return (
    <View style={s.row}>
      <Animated.View style={[s.action, actionStyle]} pointerEvents="none">
        <Text style={s.actionText}>Elimina</Text>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={[s.fg, fgStyle]}>
          <ListRow
            label={periodTitle(period)}
            subtitle={periodSubtitle(period)}
            onPress={() => onDelete(period)}
            testID={`absence-${period.key}`}
          />
        </Animated.View>
      </GestureDetector>
    </View>
  );
});

const s = StyleSheet.create({
  row: { overflow: 'hidden' },
  fg: { backgroundColor: V2.bg },
  action: {
    position: 'absolute', right: 0, top: 0, bottom: 0, width: MAX_SWIPE,
    alignItems: 'center', justifyContent: 'center',
  },
  actionText: { ...V2_TYPE.rowTitle, color: V2.danger },
  none: { ...V2_TYPE.callout, paddingVertical: ab(16) },
  skRow: { paddingVertical: ab(16) },
  skSub: { marginTop: 8 },
});
