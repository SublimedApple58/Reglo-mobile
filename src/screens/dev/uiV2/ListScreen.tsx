import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { withTiming } from 'react-native-reanimated';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { V2, V2_GUTTER, V2_MOTION, V2_RADIUS, V2_TYPE } from '../../../theme/v2';
import { Bone, Card, Segmented, SkeletonPulse } from '../../../components/v2';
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
      {q.data ? <DaySummary lessons={data} day={day} /> : null}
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

const VOLANTE = require('../../../../assets/icons3d-ai/volante.png');

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

/**
 * La card protagonista della lista (una sola, bianca con l'ombra morbida
 * `card`): il riepilogo della giornata, con l'icona 3D del volante sopra il
 * numero. Le card delle guide sotto restano piatte.
 */
function DaySummary({ lessons, day }: { lessons: DemoLesson[]; day: Day }) {
  const total = lessons.reduce((m, l) => m + minutes(l.end) - minutes(l.start), 0);
  const due = lessons.filter((l) => l.due).length;
  const end = lessons.length ? lessons[lessons.length - 1].end : null;
  return (
    <Card style={s.summary}>
      <Image source={VOLANTE} style={s.summaryIcon} resizeMode="contain" accessibilityIgnoresInvertColors />
      <Text style={s.summaryValue}>
        {lessons.length ? `${lessons.length} ${lessons.length === 1 ? 'guida' : 'guide'}` : 'Giornata libera'}
      </Text>
      <Text style={s.summaryMeta}>
        {lessons.length
          ? `${Math.round(total / 60)} h al volante · finisci alle ${end}`
          : day === 'oggi'
            ? 'Nessuna guida in agenda oggi'
            : 'Nessuna guida in agenda domani'}
      </Text>
      {due ? <Text style={s.summaryDue}>{due === 1 ? '1 guida da pagare' : `${due} guide da pagare`}</Text> : null}
    </Card>
  );
}

/** Skeleton con la forma vera della card: riquadro, nome e ora, riga grigia. */
function ListSkeleton() {
  const { cardW, imgH } = useZoomGeometry();
  return (
    <SkeletonPulse>
      <View style={s.skSummary}>
        <Bone w={56} h={56} r={V2_RADIUS} />
        <Bone w={120} h={28} style={{ marginTop: 14 }} />
        <Bone w={220} h={15} style={{ marginTop: 8 }} />
      </View>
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
  header: { paddingHorizontal: V2_GUTTER, paddingTop: 4, paddingBottom: 32, gap: 14 },
  sub: { ...V2_TYPE.callout },
  summary: { marginTop: 8 },
  summaryIcon: { width: 56, height: 56, marginBottom: 12 },
  summaryValue: { fontSize: 28, fontWeight: '600', color: V2.ink, letterSpacing: -0.5 },
  summaryMeta: { ...V2_TYPE.callout, marginTop: 4 },
  summaryDue: { ...V2_TYPE.callout, color: V2.ink, fontWeight: '500', marginTop: 2 },
  skSummary: { marginHorizontal: V2_GUTTER, marginBottom: 32, padding: 20, borderRadius: V2_RADIUS, borderWidth: 1, borderColor: V2.fill },
  skCard: { paddingHorizontal: V2_GUTTER, paddingBottom: 28 },
  skRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
});
