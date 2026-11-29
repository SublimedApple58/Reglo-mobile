import React, { useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { FormSheet } from '../../src/components/SheetScaffold';
import { ClayButton, ClayStat } from '../../src/components/clay';
import { CLAY, CLAY_SHADOW } from '../../src/theme';
import { SHEET_NIGHT, SHEET_NIGHT_SHADOW, useSheetNight } from '../../src/theme/night';
import { RoadRouteMap, roadMarkerKey } from '../../src/components/road/RoadMiniMap';
import { RoadMarkerList, toMarkerItem } from '../../src/components/road/RoadMarkerList';
import { countSentiments, SentimentCounts } from '../../src/components/road/RoadSentiment';
import { GroupMoto } from '../../src/components/road/GroupParts';
import { useRoadSelector } from '../../src/road/roadStore';
import { refreshRoadSummary } from '../../src/road/roadActions';
import { openRoadMarkerSheet } from '../../src/road/markerEdit';
import { openGroupPagellino, participantLesson } from '../../src/road/pagellino';
import { openRoadNotes, useRoadNotes } from '../../src/road/roadNotes';
import { formatKm, formatMinutes } from '../../src/road/format';
import { firstNameOf, markersOf, pagellinoState, shareLine, studentShare } from '../../src/road/group';
import type { RoadLesson } from '../../src/types/regloApi';

/**
 * REG-801 — il resoconto di UN allievo dentro una guida di gruppo (dal
 * riepilogo): i suoi tratti pieni sopra il percorso dell'uscita tenue, i suoi
 * numeri, le sue segnalazioni, il suo pagellino e la sua nota. Tutto calcolato
 * dal riepilogo già sul telefono: nessuna lettura al tocco. In piazzale niente
 * mappa: la sua moto in testata.
 */
export default function ResocontoSheet() {
  const router = useRouter();
  const night = useSheetNight();
  const { studentId } = useLocalSearchParams<{ studentId: string }>();
  const summary = useRoadSelector((s) => s.summary);
  const evaluationOn = useRoadSelector((s) => s.evaluationEnabled);
  const p = summary?.participants?.find((x) => x.studentId === studentId) ?? null;

  const share = useMemo(() => (summary && p ? studentShare(summary, p) : null), [summary, p]);
  const allMarkers = summary?.markers;
  const markers = useMemo(
    () => markersOf(allMarkers ?? [], studentId ?? '').sort((a, b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt)),
    [allMarkers, studentId],
  );
  const openPagellino = useCallback(() => {
    if (!studentId) return;
    openGroupPagellino(router, studentId, { showStayChip: false, onSaved: () => void refreshRoadSummary() });
  }, [router, studentId]);

  if (!summary || !p || !share) return <View style={[s.root, night && n.root]} />;

  const yard = summary.surface === 'yard';
  const first = firstNameOf(p.name);
  const lesson = participantLesson(summary.lesson, p);
  const pg = evaluationOn ? pagellinoState(p.evaluation) : null;
  const cta = markers.length
    ? { title: `Ripassa con ${first}`, onPress: () => router.push({ pathname: '/road/ripasso' as never, params: { studentId: p.studentId } }), testID: 'road-resoconto-ripasso' }
    : pg && pg.done === 0
      ? { title: 'Compila il pagellino', onPress: openPagellino, testID: 'road-resoconto-pagellino-cta' }
      : null;

  return (
    <FormSheet
      title={p.name}
      subtitle={shareLine(share, yard)}
      leading={yard ? <GroupMoto color={p.vehicle?.color} seed={p.studentId} size={56} style={s.lead} /> : undefined}
      headerStyle={yard ? s.head : undefined}
      testID="road-resoconto"
      cta={cta ? <ClayButton title={cta.title} onPress={cta.onPress} testID={cta.testID} /> : undefined}
    >
      {yard ? null : (
        <View style={[s.miniWrap, night ? [n.surface, SHEET_NIGHT_SHADOW.raise] : CLAY_SHADOW.raise]}>
          <RoadRouteMap track={summary.track} segments={share.segments} markers={markers} style={s.mini} />
        </View>
      )}

      <View style={[s.sum, yard && s.sumYard]}>
        {yard ? null : <ClayStat value={formatKm(share.distanceMeters)} unit="km" label="Distanza" />}
        <ClayStat value={formatMinutes(share.durationSec)} unit="min" label={yard ? 'In piazzale' : 'Di guida'} />
        <ClayStat value={markers.length} label="Segnalazioni" />
      </View>

      <SentimentCounts {...countSentiments(markers)} style={{ marginTop: 14 }} />

      {markers.length ? (
        <View style={s.list}>
          <RoadMarkerList
            items={markers.map(toMarkerItem)}
            onPressItem={(key) => {
              const m = markers.find((x) => roadMarkerKey(x) === key);
              if (m) openRoadMarkerSheet({ sessionId: summary.id, clientId: m.clientId, live: false });
            }}
          />
        </View>
      ) : null}

      <View style={s.rows}>
        {pg ? (
          <Row
            title="Pagellino"
            sub={pg.complete ? `${pg.total} ${pg.total === 1 ? 'voce' : 'voci'} · completo` : pg.done === 0 ? 'Ancora da compilare' : `${pg.done} su ${pg.total}`}
            onPress={openPagellino}
            testID="road-resoconto-pagellino"
          />
        ) : null}
        <NoteRow lesson={lesson} first={first} onPress={() => void openRoadNotes(router, lesson)} />
      </View>
    </FormSheet>
  );
}

function Row({ title, sub, onPress, testID }: { title: string; sub: string; onPress: () => void; testID?: string }) {
  const night = useSheetNight();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.row, night && n.sep, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${sub}`}
      testID={testID}
    >
      <View style={s.rowTx}>
        <Text style={[s.rowTitle, night && n.ink]}>{title}</Text>
        <Text style={[s.rowSub, night && n.ink3]} numberOfLines={1}>{sub}</Text>
      </View>
      <Ionicons name="chevron-forward" size={17} color={night ? SHEET_NIGHT.chevron : CLAY.chevron} />
    </Pressable>
  );
}

function NoteRow({ lesson, first, onPress }: { lesson: RoadLesson; first: string; onPress: () => void }) {
  const note = useRoadNotes(lesson);
  return <Row title="Nota" sub={note === undefined ? ' ' : note || `Aggiungi una nota per ${first}`} onPress={onPress} testID="road-resoconto-note" />;
}

const s = StyleSheet.create({
  root: { backgroundColor: CLAY.bg },
  head: { alignItems: 'center' },
  lead: { marginLeft: -6, marginRight: 2 },
  miniWrap: { borderRadius: 24, backgroundColor: CLAY.surface },
  mini: { height: 172, borderRadius: 24, overflow: 'hidden' },
  sum: { flexDirection: 'row', gap: 10, marginTop: 16 },
  sumYard: { marginTop: 4 },
  list: { marginTop: 8 },
  rows: { marginTop: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(60,60,67,0.18)',
  },
  rowTx: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 15, fontWeight: '500', color: CLAY.ink, letterSpacing: -0.2 },
  rowSub: { fontSize: 13, fontWeight: '400', color: CLAY.ink3, marginTop: 2 },
});

const n = StyleSheet.create({
  root: { backgroundColor: SHEET_NIGHT.bg },
  surface: { backgroundColor: SHEET_NIGHT.surface },
  ink: { color: SHEET_NIGHT.ink },
  ink3: { color: SHEET_NIGHT.ink3 },
  sep: { borderTopColor: SHEET_NIGHT.hair },
});
