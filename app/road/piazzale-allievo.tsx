import React from 'react';
import { Alert, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { FormSheet } from '../../src/components/SheetScaffold';
import { ClaySegmented } from '../../src/components/clay';
import { GroupMoto } from '../../src/components/road/GroupParts';
import { CLAY, CLAY_SHADOW } from '../../src/theme';
import { SHEET_NIGHT, SHEET_NIGHT_SHADOW, useSheetNight } from '../../src/theme/night';
import * as Haptics from '../../src/utils/haptics';
import { roadStore, useRoadSelector, type RoadSentiment } from '../../src/road/roadStore';
import { recordRoadMarker } from '../../src/road/roadActions';
import { markerArt } from '../../src/road/markerArt';
import { FALLBACK_YARD_CATALOG, YARD_KIND_PREFIX, pagellinoState, yardShortLabel } from '../../src/road/group';
import { confirmParticipantLeft, openParticipantNotes, openParticipantPagellino } from '../../src/road/groupMenu';
import { participantLesson } from '../../src/road/pagellino';
import { useRoadNotes } from '../../src/road/roadNotes';
import type { RoadLesson } from '../../src/types/regloApi';

type Item = { kind: string; label: string; short: string };

/**
 * REG-801 — piazzale, tocco su un allievo: in testata la sua moto, poi il segno
 * (fatto bene / da migliorare), gli esercizi (griglia a 3) e sotto Pagellino,
 * Nota e «Ha finito». Tocco su un esercizio = segnato per lui, senza posizione;
 * pressione lunga = con una nota. Nessuna riga d'aiuto (Tiziano 29/11).
 */
export default function PiazzaleAllievoSheet() {
  const router = useRouter();
  const night = useSheetNight();
  const { studentId } = useLocalSearchParams<{ studentId: string }>();
  const p = useRoadSelector((s) => s.participants.find((x) => x.studentId === studentId) ?? null);
  const lesson = useRoadSelector((s) => s.session?.lesson ?? null);
  const yard = useRoadSelector((s) => s.catalog.yard);
  const evaluationOn = useRoadSelector((s) => s.evaluationEnabled);
  const sentimentMode = useRoadSelector((s) => s.sentimentMode);

  if (!p || !lesson) return <View style={s.root} />;

  const items: Item[] = (yard?.length ? yard : FALLBACK_YARD_CATALOG).map((y) => ({
    kind: `${YARD_KIND_PREFIX}${y.key}`,
    label: y.label,
    short: yardShortLabel(y.key, y.label),
  }));
  const setMode = (m: RoadSentiment) => {
    if (m === sentimentMode) return;
    Haptics.selectionAsync().catch(() => undefined);
    roadStore.setSentimentMode(m);
  };
  const commit = (item: Item, note?: string | null) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    void recordRoadMarker({ kind: item.kind, label: item.label, note: note ?? null, sentiment: sentimentMode, studentId: p.studentId });
    router.back();
  };
  const onLongPress = (item: Item) => {
    Haptics.selectionAsync().catch(() => undefined);
    if (Platform.OS !== 'ios') {
      commit(item);
      return;
    }
    Alert.prompt(
      item.label,
      'Aggiungi una nota alla segnalazione.',
      [
        { text: 'Annulla', style: 'cancel' },
        { text: 'Segna', onPress: (text?: string) => commit(item, text ?? null) },
      ],
      'plain-text',
      undefined,
      undefined,
      { userInterfaceStyle: night ? 'dark' : 'light' },
    );
  };
  const pg = pagellinoState(p.evaluation);
  const onLeft = () =>
    confirmParticipantLeft(p, (ok) => {
      if (ok) router.back();
    });

  return (
    <FormSheet
      title={p.name}
      subtitle={p.vehicle?.name ?? 'Moto a rotazione'}
      leading={<GroupMoto color={p.vehicle?.color} seed={p.studentId} size={56} style={s.lead} />}
      headerStyle={s.head}
      testID="road-yard-student"
    >
      <ClaySegmented
        options={[
          { value: 'good' as RoadSentiment, label: 'Fatto bene', testID: 'road-sentiment-good' },
          { value: 'bad' as RoadSentiment, label: 'Da migliorare', testID: 'road-sentiment-bad' },
        ]}
        value={sentimentMode}
        onChange={setMode}
      />

      <View style={s.grid}>
        {items.map((item) => (
          <Pressable
            key={item.kind}
            onPress={() => commit(item)}
            onLongPress={() => onLongPress(item)}
            delayLongPress={380}
            style={s.tile}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            testID={`road-yard-${item.kind}`}
          >
            {({ pressed }) => (
              <>
                <View style={[s.sq, night && n.sq, pressed ? [night ? SHEET_NIGHT_SHADOW.sink : CLAY_SHADOW.sink, s.sqPressed] : night ? SHEET_NIGHT_SHADOW.raise : CLAY_SHADOW.raiseSm]}>
                  <Image source={markerArt(item.kind)} style={s.sqImg} resizeMode="contain" fadeDuration={0} />
                </View>
                <Text style={[s.tileTx, night && n.ink2]} numberOfLines={2}>{item.short}</Text>
              </>
            )}
          </Pressable>
        ))}
      </View>

      <View style={s.rows}>
        {evaluationOn ? (
          <Row
            title="Pagellino"
            sub={pg ? (pg.complete ? 'Completo' : pg.done === 0 ? 'Ancora da compilare' : `${pg.done} su ${pg.total}`) : 'Ancora da compilare'}
            onPress={() => openParticipantPagellino(router, p, true)}
            testID="road-yard-pagellino"
          />
        ) : null}
        <NoteRow lesson={participantLesson(lesson, p)} onPress={() => openParticipantNotes(router, p)} />
        <Row title="Ha finito" onPress={onLeft} chevron={false} testID="road-yard-left" />
      </View>
    </FormSheet>
  );
}

function Row({
  title,
  sub,
  onPress,
  chevron = true,
  testID,
}: {
  title: string;
  sub?: string | null;
  onPress: () => void;
  chevron?: boolean;
  testID?: string;
}) {
  const night = useSheetNight();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.row, !sub && s.rowSingle, night && n.sep, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={sub ? `${title}, ${sub}` : title}
      testID={testID}
    >
      <View style={s.rowTx}>
        <Text style={[s.rowTitle, night && n.ink]}>{title}</Text>
        {sub ? <Text style={[s.rowSub, night && n.ink3]} numberOfLines={1}>{sub}</Text> : null}
      </View>
      {chevron ? <Ionicons name="chevron-forward" size={17} color={night ? SHEET_NIGHT.chevron : CLAY.chevron} /> : null}
    </Pressable>
  );
}

function NoteRow({ lesson, onPress }: { lesson: RoadLesson; onPress: () => void }) {
  const note = useRoadNotes(lesson);
  return <Row title="Nota" sub={note === undefined ? ' ' : note || 'Cosa ricordare di questa guida'} onPress={onPress} testID="road-yard-note" />;
}

const s = StyleSheet.create({
  root: { backgroundColor: CLAY.bg },
  head: { alignItems: 'center' },
  lead: { marginLeft: -6, marginRight: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 20, rowGap: 16, marginHorizontal: -3 },
  tile: { width: '33.333%', alignItems: 'center', gap: 8, paddingHorizontal: 3 },
  sq: { width: 74, height: 74, borderRadius: 24, backgroundColor: CLAY.surface, alignItems: 'center', justifyContent: 'center' },
  sqPressed: { transform: [{ scale: 0.96 }] },
  sqImg: { width: 58, height: 58 },
  tileTx: { fontSize: 12.5, fontWeight: '400', color: CLAY.ink2, textAlign: 'center', lineHeight: 15, letterSpacing: -0.1 },
  rows: { marginTop: 22 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(60,60,67,0.18)',
  },
  rowSingle: { minHeight: 54 },
  rowTx: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 15, fontWeight: '500', color: CLAY.ink, letterSpacing: -0.2 },
  rowSub: { fontSize: 13, fontWeight: '400', color: CLAY.ink3, marginTop: 2 },
});

const n = StyleSheet.create({
  sq: { backgroundColor: SHEET_NIGHT.surface },
  ink: { color: SHEET_NIGHT.ink },
  ink2: { color: SHEET_NIGHT.ink2 },
  ink3: { color: SHEET_NIGHT.ink3 },
  sep: { borderTopColor: SHEET_NIGHT.hair },
});
