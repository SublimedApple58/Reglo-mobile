import React, { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter, useSegments } from 'expo-router';
import { FormSheet, Segmented, SkRowCard } from '../components/v2';
import {
  buildTimelineRows,
  openingIndex,
  timelineLayout,
  TimelineRowView,
  type TimelineRow,
} from '../components/v2/Timeline';
import { useMyTimeline, useStudentTimeline } from '../hooks/queries/useTimeline';
import { timelineSheetStore } from '../stores/timelineSheetStore';
import type { TimelineItem } from '../types/regloApi';
import { openTimelineExam, openTimelineLesson, timelineLessonCached, timelineStackOf } from '../utils/timelineOpen';
import { V2_GAP, ab } from '../theme/v2';

/**
 * Foglio «Il tuo percorso» (allievo) / «Tappe di …» (staff), piano allievi/005, tavola h0.
 * Form sheet v2 (X nuda, niente grabber, scorre il foglio stesso) con la FlatList del foglio (`list`): righe a
 * misura fissa (`getItemLayout`) e apertura già sulla prossima tappa (`initialScrollIndex`, che `FormSheet` traduce in
 * `contentOffset` nativo con tutte le righe montate: nessun fotogramma vuoto mentre il foglio sale).
 * I dati sono la stessa query in cache delle anteprime: al tocco non si carica niente.
 */
export function TimelineSheet() {
  const ctx = useSyncExternalStore(timelineSheetStore.subscribe, timelineSheetStore.get);
  const staff = ctx?.viewer === 'staff';
  const mine = useMyTimeline();
  const theirs = useStudentTimeline(staff ? ctx?.studentId : null);
  const data = staff ? theirs.data : mine.data;

  const router = useRouter();
  const queryClient = useQueryClient();
  const stack = timelineStackOf(useSegments() as string[]);

  const paths = data?.paths ?? [];
  const [pathId, setPathId] = useState<string | null>(null);
  const path = paths.find((p) => p.id === pathId) ?? paths.find((p) => p.items.some((i) => i.state === 'next')) ?? paths[0] ?? null;
  const now = data?.now ?? new Date().toISOString();

  const rows = useMemo<TimelineRow[]>(() => (path ? buildTimelineRows(path.items, now) : []), [path, now]);
  const getItemLayout = useMemo(() => timelineLayout(rows), [rows]);
  const initialIndex = useMemo(() => openingIndex(rows), [rows]);

  const openLesson = ctx?.openLesson;
  const onOpen = useCallback(
    (item: TimelineItem) => {
      if (item.kind === 'first_lesson') {
        if (staff) openLesson?.(item.ref?.id ?? '');
        else openTimelineLesson(router, queryClient, item, stack);
        return;
      }
      openTimelineExam(router, queryClient, item, stack);
    },
    [staff, openLesson, router, queryClient, stack],
  );
  const hasLesson = ctx?.hasLesson;
  const canOpen = useCallback(
    (item: TimelineItem) =>
      item.kind !== 'first_lesson'
        ? true
        : staff
          ? !!openLesson && !!hasLesson?.(item.ref?.id ?? '')
          : timelineLessonCached(queryClient, item),
    [staff, openLesson, hasLesson, queryClient],
  );

  const label = path?.label ?? '';
  const renderItem = useCallback(
    ({ item }: { item: TimelineRow }) => <TimelineRowView row={item} licenseLabel={label} onOpen={onOpen} canOpen={canOpen} />,
    [label, onOpen, canOpen],
  );

  return (
    <FormSheet
      title={ctx?.title ?? 'Il tuo percorso'}
      testID="timeline-sheet"
      fixedTop={
        paths.length > 1 ? (
          <Segmented
            options={paths.map((p) => ({ value: p.id, label: p.label }))}
            value={path?.id ?? null}
            onChange={setPathId}
            testID="timeline-paths"
          />
        ) : undefined
      }
      list={
        rows.length
          ? {
              data: rows,
              renderItem,
              keyExtractor: (r: TimelineRow) => r.key,
              getItemLayout,
              initialScrollIndex: initialIndex,
              initialNumToRender: 14,
              windowSize: 7,
            }
          : undefined
      }
    >
      {/* Senza cache (prima apertura in assoluto): l'impalcatura delle righe, stessa forma, finché arrivano. */}
      {rows.length ? null : (
        <View style={s.bones}>
          <SkRowCard />
          <SkRowCard top={V2_GAP} />
          <SkRowCard top={V2_GAP} />
        </View>
      )}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  bones: { paddingLeft: ab(42), paddingTop: ab(6) },
});
