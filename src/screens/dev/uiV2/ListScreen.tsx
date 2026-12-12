import React, { useEffect, useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { withTiming } from 'react-native-reanimated';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { V2, V2_CAROUSEL, V2_GAP, V2_GUTTER, V2_MOTION, V2_RADIUS, V2_SECTION_GAP, V2_TYPE } from '../../../theme/v2';
import { Bone, Carousel, listReveal, SectionHeader, SkeletonPulse } from '../../../components/v2';
import { LessonCard, SmallLessonCard } from './LessonCard';
import { DEMO_META, DemoLesson, fetchLessons, lessonsKey, prefetchExtra, useLocal, withLocal } from './data';

type Day = DemoLesson['day'];

/**
 * Guide dell'istruttore (demo design system v2, fase 5 «Airbnb 1:1»): la
 * pagina Esplora di Airbnb. Titolo grande, una riga grigia di riepilogo, poi
 * sezioni col titolo e la freccia tonda e un carosello di card piatte piccole
 * (mappa 165 × 157 con raggio 20 e testo sotto). La freccia di «Oggi» apre la
 * giornata come la timeline di Viaggio. Primo caricamento = skeleton con la
 * forma vera; dopo, cache subito.
 */
export function UiV2ListScreen() {
  const client = useQueryClient();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const local = useLocal();
  const q = useQuery({ queryKey: lessonsKey, queryFn: fetchLessons, staleTime: 5 * 60_000, meta: DEMO_META });

  const byDay = useMemo(() => {
    const all = (q.data ?? []).map((l) => withLocal(l, local)).sort((a, b) => a.start.localeCompare(b.start));
    const pick = (d: Day) => all.filter((l) => l.day === d);
    return { oggi: pick('oggi'), domani: pick('domani'), due: all.filter((l) => l.due) };
  }, [q.data, local]);

  // Niente fetch al tocco (§15, fase 4): i dettagli si preparano appena la
  // lista c'è, così lo zoom trova già tutto in cache.
  useEffect(() => {
    if (!q.data) return;
    for (const l of q.data) prefetchExtra(client, l.id).catch(() => undefined);
  }, [q.data, client]);

  // Primo arrivo dei dati: le card entrano in dissolvenza (thread UI).
  const hadData = useRef(!!q.data);
  useEffect(() => {
    if (q.data && !hadData.current) {
      hadData.current = true;
      listReveal.value = 0;
      listReveal.value = withTiming(1, V2_MOTION.fade);
    }
  }, [q.data]);

  return (
    <View style={s.root}>
    <ScrollView
      style={s.root}
      contentContainerStyle={{ paddingTop: insets.top + 66, paddingBottom: insets.bottom + 40 }}
      contentInsetAdjustmentBehavior="never"
    >
      <View style={s.head}>
        <Text style={s.largeTitle} accessibilityRole="header">
          Guide
        </Text>
        <Text style={s.summary}>{q.data ? daySummary(byDay.oggi) : 'Venerdì 12 dicembre'}</Text>
      </View>

      {!q.data ? (
        <ListSkeleton />
      ) : (
        <>
          <Section
            title="Oggi"
            lessons={byDay.oggi}
            empty="Oggi non hai guide."
            onOpen={() => router.push('/dev/ui-v2-giorno')}
          />
          <Section title="Domani" lessons={byDay.domani} empty="Domani non hai guide. Quando un allievo prenota, la trovi qui." />
          {byDay.due.length ? (
            <View style={s.section}>
              <SectionHeader title="Da pagare" />
              <Carousel
                data={byDay.due}
                size="small"
                keyExtractor={(l) => l.id}
                renderItem={({ item }) => <SmallLessonCard lesson={item} />}
              />
            </View>
          ) : null}
        </>
      )}
    </ScrollView>
      {/* Fascia bianca sotto la barra di stato: il contenuto non scorre sotto l'ora. */}
      <View pointerEvents="none" style={[s.statusBand, { height: insets.top }]} />
    </View>
  );
}

function Section({ title, lessons, empty, onOpen }: { title: string; lessons: DemoLesson[]; empty: string; onOpen?: () => void }) {
  return (
    <View style={s.section}>
      <SectionHeader title={title} onPress={lessons.length ? onOpen : undefined} arrowLabel={`Apri la giornata di ${title.toLowerCase()}`} />
      {lessons.length ? (
        <Carousel data={lessons} keyExtractor={(l) => l.id} renderItem={({ item }) => <LessonCard lesson={item} />} />
      ) : (
        <Text style={s.empty}>{empty}</Text>
      )}
    </View>
  );
}

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

/** «Venerdì 12 dicembre · 5 guide · fino alle 17:30» */
function daySummary(lessons: DemoLesson[]) {
  const parts = ['Venerdì 12 dicembre'];
  if (lessons.length) {
    parts.push(`${lessons.length} ${lessons.length === 1 ? 'guida' : 'guide'}`);
    const total = lessons.reduce((m, l) => m + minutes(l.end) - minutes(l.start), 0);
    parts.push(`${Math.round(total / 60)} h`);
  }
  return parts.join(' · ');
}

/** Skeleton con la forma vera: titolo di sezione e due card del carosello. */
function ListSkeleton() {
  const { w, h } = V2_CAROUSEL.large;
  return (
    <SkeletonPulse>
      {[0, 1].map((i) => (
        <View key={i} style={s.section}>
          <View style={s.skHeader}>
            <Bone w={90} h={18} />
          </View>
          <View style={s.skRow}>
            {[0, 1, 2].map((k) => (
              <View key={k} style={{ width: w }}>
                <Bone w={w} h={h} r={V2_RADIUS} />
                <Bone w={110} h={12} style={{ marginTop: 10 }} />
                <Bone w={140} h={12} style={{ marginTop: 7 }} />
              </View>
            ))}
          </View>
        </View>
      ))}
    </SkeletonPulse>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  statusBand: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: V2.bg },
  head: { paddingHorizontal: V2_GUTTER, marginBottom: 28, gap: 4 },
  largeTitle: { ...V2_TYPE.largeTitle },
  summary: { ...V2_TYPE.callout, fontVariant: ['tabular-nums'] },
  section: { marginBottom: V2_SECTION_GAP - 9 },
  empty: { ...V2_TYPE.callout, paddingHorizontal: V2_GUTTER },
  skHeader: { paddingHorizontal: V2_GUTTER, height: 28, justifyContent: 'center', marginBottom: 14 },
  skRow: { flexDirection: 'row', gap: V2_GAP, paddingHorizontal: V2_GUTTER, overflow: 'hidden' },
});
