import React, { useCallback, useEffect, useState } from 'react';
import { Dimensions, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuiz } from '../context/QuizContext';
import { Bone, Button, EmptyState, LoadingDots, PushPage, SkeletonPulse, StatBox } from '../components/v2';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../theme/v2';
import { regloApi } from '../services/regloApi';
import type { QuizChapterSchedeResponse, QuizSchedaSummary } from '../types/regloApi';
import { saveLastTopic } from './AllievoTheoryHomeScreen';

const GRID_COLS = 4;
const GRID_GAP = ab(10);
const TILE_W = Math.floor((Dimensions.get('window').width - V2_GUTTER * 2 - GRID_GAP * (GRID_COLS - 1)) / GRID_COLS);
const FADE = FadeIn.duration(220).reduceMotion(ReduceMotion.Never);

/** Stato della scheda a parole, sotto il numero (niente tinte né bollini). */
export const statusText = (s: QuizSchedaSummary) =>
  s.status === 'passed'
    ? 'Superata'
    : s.status === 'failed'
      ? `${s.errorCount} errori`
      : s.status === 'in_progress'
        ? 'In corso'
        : 'Da fare';

/**
 * Schede di un capitolo (piano 004 fase 5, 14/12/2026): pagina spinta v2 col
 * titolo del capitolo, i numeri nel riquadro grigio (`StatBox`), poi la griglia
 * a 4 colonne: riquadri bianchi col filo grigio raggio 12 come i giorni del
 * calendario di Airbnb, numero 18/600 e lo stato a parole sotto. Superata =
 * riquadro grigio pieno con la spunta; con errori = numero degli errori in
 * rosso. Tocco: superata → risultati; altrimenti parte la scheda.
 */
export const SchedaGridScreen: React.FC = () => {
  const router = useRouter();
  const { chapterId } = useLocalSearchParams<{ chapterId: string }>();
  const { startSession } = useQuiz();
  const [data, setData] = useState<QuizChapterSchedeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [starting, setStarting] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!chapterId) return;
    try {
      const res = await regloApi.getChapterSchede(chapterId);
      setData(res);
      saveLastTopic({ id: chapterId, chapterNumber: res.chapter.chapterNumber, description: res.chapter.description });
    } catch {
      /* silent */
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [chapterId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleTap = async (scheda: QuizSchedaSummary) => {
    if (starting) return;
    // Passed schede → show results (immutable)
    if (scheda.status === 'passed') {
      if (scheda.sessionId) {
        router.push({ pathname: '/(tabs)/home/quiz-results', params: { sessionId: scheda.sessionId } } as never);
      }
      return;
    }
    // Failed schede → retry (start new session)
    setStarting(scheda.id);
    try {
      const res = await regloApi.startSchedaSession(scheda.id);
      startSession({
        sessionId: res.sessionId,
        questions: res.questions,
        mode: 'SCHEDA',
        timeLimitSec: null,
        schedaNumber: res.schedaNumber,
        schedaId: scheda.id,
        chapterId: chapterId!,
        chapterDescription: res.chapterDescription,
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
      <PushPage title="Schede" testID="scheda-grid">
        <SkeletonPulse>
          <Bone w="100%" h={ab(76)} r={16} style={st.stats} />
          <View style={[st.grid, st.gridTop]}>
            {Array.from({ length: 12 }).map((_, i) => (
              <Bone key={i} w={TILE_W} h={TILE_W} r={12} />
            ))}
          </View>
        </SkeletonPulse>
      </PushPage>
    );
  }

  if (!data) {
    return (
      <PushPage title="Schede" testID="scheda-grid">
        <EmptyState
          title="Capitolo non trovato"
          action={<Button label="Indietro" variant="secondary" size="medium" onPress={() => router.back()} />}
        />
      </PushPage>
    );
  }

  const { chapter, schede, summary } = data;
  const stats = [
    { value: `${summary.completedCount}/${summary.totalSchede}`, label: 'Schede' },
    { value: String(summary.passedCount), label: 'Superate' },
    ...(summary.correctRate > 0 ? [{ value: `${summary.correctRate}%`, label: 'Correttezza' }] : []),
  ];

  return (
    <PushPage
      title={chapter.description}
      lead={`Capitolo ${chapter.chapterNumber}`}
      testID="scheda-grid"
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

/** Griglia v2 delle schede (capitolo e schede d'esame): 4 colonne, numero e stato a parole. */
export function SchedeTiles({
  schede,
  starting,
  onTap,
}: {
  schede: QuizSchedaSummary[];
  starting: string | null;
  onTap: (scheda: QuizSchedaSummary) => void;
}) {
  return (
    <View style={st.grid}>
      {schede.map((scheda) => {
        const isStarting = starting === scheda.id;
        const passed = scheda.status === 'passed';
        const failed = scheda.status === 'failed';
        return (
          <Pressable
            key={scheda.id}
            onPress={() => onTap(scheda)}
            disabled={isStarting}
            style={({ pressed }) => [st.tile, passed && st.tilePassed, pressed && st.tilePressed]}
            accessibilityRole="button"
            accessibilityLabel={`Scheda ${scheda.schedaNumber}: ${statusText(scheda)}`}
            testID={`scheda-${scheda.schedaNumber}`}
          >
            {isStarting ? (
              <LoadingDots color={V2.ink} />
            ) : (
              <>
                <Text style={st.tileNum}>{scheda.schedaNumber}</Text>
                {passed ? (
                  <Ionicons name="checkmark" size={16} color={V2.ink} style={st.check} />
                ) : (
                  <Text style={[st.tileStatus, failed && st.tileFailed]} numberOfLines={1}>
                    {statusText(scheda)}
                  </Text>
                )}
              </>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  stats: { marginTop: ab(24) },
  sectionTitle: { ...V2_TYPE.sectionTitle, marginTop: ab(32), marginBottom: ab(16) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP },
  gridTop: { marginTop: ab(32) },
  tile: {
    width: TILE_W,
    height: TILE_W,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DDDDDD',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: V2.bg,
  },
  tilePassed: { backgroundColor: '#F7F7F7', borderColor: '#F7F7F7' },
  tilePressed: { opacity: 0.6 },
  tileNum: { ...V2_TYPE.headline },
  tileStatus: { ...V2_TYPE.meta, fontSize: ab(11), lineHeight: ab(14), marginTop: ab(2) },
  tileFailed: { color: V2.danger },
  check: { marginTop: ab(2) },
});

export default SchedaGridScreen;
