import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, StyleSheet, Text } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useQuiz } from '../context/QuizContext';
import { Bone, Button, EmptyState, PushPage, SkeletonPulse, StatBox } from '../components/v2';
import { V2, V2_TYPE, ab } from '../theme/v2';
import { regloApi } from '../services/regloApi';
import type { ExamSchedeProgressResponse, QuizSchedaSummary } from '../types/regloApi';
import { SchedeTiles } from './SchedaGridScreen';

const FADE = FadeIn.duration(220).reduceMotion(ReduceMotion.Never);

/**
 * «Schede d'esame» dalla Home TEORIA (piano 004 fase 5, 14/12/2026): pagina
 * spinta v2, numeri nel riquadro grigio, la stessa griglia delle schede di un
 * capitolo (`SchedeTiles`). Tocco: superata → risultati, altrimenti la
 * simulazione a tempo.
 */
export const ExamSchedeListScreen: React.FC = () => {
  const router = useRouter();
  const { startSession } = useQuiz();
  const [data, setData] = useState<ExamSchedeProgressResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [starting, setStarting] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await regloApi.getExamSchedeProgress();
      setData(res);
    } catch {
      /* silent */
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleTap = async (scheda: QuizSchedaSummary) => {
    if (starting) return;
    if (scheda.status === 'passed') {
      if (scheda.sessionId) {
        router.push({ pathname: '/(tabs)/home/quiz-results', params: { sessionId: scheda.sessionId } } as never);
      }
      return;
    }
    setStarting(scheda.id);
    try {
      const res = await regloApi.startExamSchedaSession(scheda.id);
      startSession({
        sessionId: res.sessionId,
        questions: res.questions,
        mode: 'SCHEDA_ESAME',
        timeLimitSec: res.timeLimitSec,
        schedaNumber: res.schedaNumber,
        schedaId: scheda.id,
      });
      router.push('/(tabs)/home/quiz-session' as never);
    } catch {
      /* silent */
    } finally {
      setStarting(null);
    }
  };

  if (loading) {
    return (
      <PushPage title="Schede d'esame" testID="exam-schede">
        <SkeletonPulse>
          <Bone w="100%" h={ab(76)} r={16} style={st.stats} />
        </SkeletonPulse>
      </PushPage>
    );
  }

  if (!data) {
    return (
      <PushPage title="Schede d'esame" testID="exam-schede">
        <EmptyState
          title="Nessuna scheda trovata"
          action={<Button label="Indietro" variant="secondary" size="medium" onPress={() => router.back()} />}
        />
      </PushPage>
    );
  }

  const { schede, summary } = data;
  const stats = [
    { value: `${summary.completedCount}/${summary.totalSchede}`, label: 'Schede' },
    { value: String(summary.passedCount), label: 'Superate' },
    ...(summary.correctRate > 0 ? [{ value: `${summary.correctRate}%`, label: 'Correttezza' }] : []),
  ];

  return (
    <PushPage
      title="Schede d'esame"
      lead="Simula l'esame di teoria, a tempo."
      testID="exam-schede"
      scrollProps={{
        refreshControl: (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={V2.ink}
          />
        ),
      }}
    >
      <Animated.View entering={FADE}>
        <StatBox items={stats} style={st.stats} />
        <Text style={st.sectionTitle}>Schede</Text>
        <SchedeTiles schede={schede} starting={starting} onTap={handleTap} />
      </Animated.View>
    </PushPage>
  );
};

const st = StyleSheet.create({
  stats: { marginTop: ab(24) },
  sectionTitle: { ...V2_TYPE.sectionTitle, marginTop: ab(32), marginBottom: ab(16) },
});

export default ExamSchedeListScreen;
