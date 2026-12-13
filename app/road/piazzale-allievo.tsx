import React from 'react';
import { Alert, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { FormSheet, ListRow, ListSection, Segmented } from '../../src/components/v2';
import { GroupMoto } from '../../src/components/road/GroupParts';
import { V2, V2_RADIUS_SMALL, V2_TYPE, ab } from '../../src/theme/v2';
import { SHEET_NIGHT, useSheetNight } from '../../src/theme/night';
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
 *
 * v2 (13/12/2026): come «Segnala» — segmentato v2, tessere grigio tenue
 * raggio 12 (categorie di Airbnb), righe di dettaglio v2 per Pagellino, Nota e
 * «Ha finito».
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
      <Segmented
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
                <View style={[s.sq, night && n.sq, pressed && s.sqPressed]}>
                  <Image source={markerArt(item.kind)} style={s.sqImg} resizeMode="contain" fadeDuration={0} />
                </View>
                <Text style={[s.tileTx, night && n.ink2]} numberOfLines={2}>{item.short}</Text>
              </>
            )}
          </Pressable>
        ))}
      </View>

      <ListSection flush detail style={s.rows}>
        {evaluationOn ? (
          <ListRow
            icon="clipboard"
            label="Pagellino"
            subtitle={pg ? (pg.complete ? 'Completo' : pg.done === 0 ? 'Ancora da compilare' : `${pg.done} su ${pg.total}`) : 'Ancora da compilare'}
            subtitleTodo={!pg || pg.done === 0}
            chevron
            onPress={() => openParticipantPagellino(router, p, true)}
            testID="road-yard-pagellino"
          />
        ) : null}
        <NoteRow lesson={participantLesson(lesson, p)} onPress={() => openParticipantNotes(router, p)} />
        <ListRow icon="flag" label="Ha finito" onPress={onLeft} testID="road-yard-left" />
      </ListSection>
    </FormSheet>
  );
}

function NoteRow({ lesson, onPress }: { lesson: RoadLesson; onPress: () => void }) {
  const note = useRoadNotes(lesson);
  return (
    <ListRow
      icon="pencil"
      label="Nota"
      subtitle={note === undefined ? ' ' : note || 'Cosa ricordare di questa guida'}
      chevron
      onPress={onPress}
      testID="road-yard-note"
    />
  );
}

const s = StyleSheet.create({
  root: { backgroundColor: '#FFFFFF' },
  head: { alignItems: 'center' },
  lead: { marginLeft: -6, marginRight: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: ab(20), rowGap: ab(16), marginHorizontal: -4 },
  tile: { width: '33.333%', alignItems: 'center', gap: ab(8), paddingHorizontal: 4 },
  sq: { width: ab(72), height: ab(72), borderRadius: V2_RADIUS_SMALL, backgroundColor: '#F7F7F7', alignItems: 'center', justifyContent: 'center' },
  sqPressed: { transform: [{ scale: 0.96 }], opacity: 0.85 },
  sqImg: { width: ab(52), height: ab(52) },
  tileTx: { ...V2_TYPE.footnote, color: V2.ink, textAlign: 'center' },
  rows: { marginTop: ab(16) },
});

const n = StyleSheet.create({
  sq: { backgroundColor: SHEET_NIGHT.surface },
  ink2: { color: SHEET_NIGHT.ink2 },
});
