import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { withTiming } from 'react-native-reanimated';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { V2, V2_GUTTER, V2_MOTION, V2_RADIUS, V2_TYPE } from '../../../theme/v2';
import { Bone, Segmented, SkeletonPulse } from './parts';
import { LessonCard } from './LessonCard';
import { DEMO_META, DemoLesson, fetchLessons, lessonsKey, prefetchExtra, useLocal, withLocal } from './data';
import { listReveal, Rect, useZoomGeometry, zoomOrigin } from './zoom';

type Day = 'oggi' | 'domani';
const HEADER = 'header' as const;

/**
 * Lista delle guide (demo design system v2): testata nativa che collassa
 * (large title di iOS), segmentato trascinabile, card piatte che si aprono con
 * lo zoom. Primo caricamento = skeleton con la forma vera; dopo, cache subito.
 */
export function UiV2ListScreen() {
  const router = useRouter();
  const client = useQueryClient();
  const [day, setDay] = useState<Day>('oggi');
  const local = useLocal();
  const q = useQuery({ queryKey: lessonsKey, queryFn: fetchLessons, staleTime: 5 * 60_000, meta: DEMO_META });

  const data = useMemo(
    () => (q.data ?? []).map((l) => withLocal(l, local)).filter((l) => l.day === day).sort((a, b) => a.start.localeCompare(b.start)),
    [q.data, local, day],
  );

  const rows = useMemo<Array<DemoLesson | typeof HEADER>>(() => [HEADER, ...data], [data]);

  const onPressIn = useCallback((id: string) => {
    // Prefetch al tocco: pressione + zoom coprono quasi sempre la risposta.
    prefetchExtra(client, id).catch(() => undefined);
  }, [client]);

  const onOpen = useCallback(
    (lesson: DemoLesson, rect: Rect) => {
      zoomOrigin.set(rect);
      router.push({ pathname: '/dev/ui-v2-guida', params: { id: lesson.id } });
    },
    [router],
  );

  const header = (
    <View style={s.header}>
      <Text style={s.sub}>Venerdì 12 dicembre</Text>
      <Segmented
        options={[
          { value: 'oggi', label: 'Oggi' },
          { value: 'domani', label: 'Domani' },
        ]}
        value={day}
        onChange={setDay}
      />
    </View>
  );

  // Primo arrivo dei dati: le card entrano in dissolvenza sopra lo skeleton
  // (sul thread UI, nessun re-render). Con la cache non c'è niente da aspettare.
  const hadData = useRef(!!q.data);
  useEffect(() => {
    if (q.data && !hadData.current) {
      hadData.current = true;
      listReveal.value = 0;
      listReveal.value = withTiming(1, V2_MOTION.fade);
    }
  }, [q.data]);

  return (
    <>
      {/* L'intestazione (data, segmentato e, al primo caricamento, lo skeleton)
          è la prima cella: scorre sotto la testata nativa come il resto. */}
      <FlashList
        data={rows}
        keyExtractor={(r) => (r === HEADER ? 'header' : r.id)}
        getItemType={(r) => (r === HEADER ? 'header' : 'card')}
        contentInsetAdjustmentBehavior="automatic"
        extraData={day}
        scrollEnabled={!!q.data}
        renderItem={({ item, index }) =>
          item === HEADER ? (
            <View>
              {header}
              {q.data ? null : <ListSkeleton />}
            </View>
          ) : (
            <LessonCard lesson={item} now={day === 'oggi' && index === 1} onPressIn={onPressIn} onOpen={onOpen} />
          )
        }
        style={s.root}
        contentContainerStyle={{ paddingBottom: 40 }}
      />
    </>
  );
}

/** Skeleton con la forma vera della card: riquadro, nome e ora, riga grigia. */
function ListSkeleton() {
  const { cardW, imgH } = useZoomGeometry();
  return (
    <SkeletonPulse>
      {[0, 1].map((i) => (
        <View key={i} style={s.skCard}>
          <Bone w={cardW} h={imgH} r={V2_RADIUS} />
          <View style={s.skRow}>
            <Bone w={150} h={17} />
            <Bone w={90} h={17} />
          </View>
          <Bone w={200} h={14} style={{ marginTop: 8 }} />
        </View>
      ))}
    </SkeletonPulse>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  header: { paddingHorizontal: V2_GUTTER, paddingTop: 4, paddingBottom: 22, gap: 14 },
  sub: { ...V2_TYPE.callout },
  skCard: { paddingHorizontal: V2_GUTTER, paddingBottom: 28 },
  skRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
});
