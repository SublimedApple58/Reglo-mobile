import React, { useCallback, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { Button, FormSheet, ListRow, ListSection, StatBox } from '../../src/components/v2';
import { V2, V2_TYPE, ab } from '../../src/theme/v2';
import { SHEET_NIGHT, useSheetNight } from '../../src/theme/night';
import { RoadRouteMap, roadMarkerKey } from '../../src/components/road/RoadMiniMap';
import { ROUTE_MAP_H, RouteMapFrame } from '../../src/components/road/RouteMapFrame';
import { RoadMarkerList, toMarkerItem } from '../../src/components/road/RoadMarkerList';
import { countSentiments, SentimentCounts } from '../../src/components/road/RoadSentiment';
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
 *
 * v2 (13/12/2026): titolo centrato, mappa raggio 16 senza rilievo, i numeri
 * nel riquadro unico (`StatBox`), righe delle segnalazioni v2, Pagellino e
 * Nota come righe di dettaglio v2, CTA nera v2 nel piede.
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
      testID="road-resoconto"
      cta={cta ? <Button label={cta.title} onPress={cta.onPress} testID={cta.testID} /> : undefined}
    >
      {yard ? null : (
        <RouteMapFrame style={night ? n.surface : undefined} gutter={night ? 22 : undefined}>
          <RoadRouteMap track={summary.track} segments={share.segments} markers={markers} ghost={false} style={s.mini} />
        </RouteMapFrame>
      )}

      <StatBox
        style={[s.sum, yard && s.sumYard]}
        items={[
          ...(yard ? [] : [{ value: formatKm(share.distanceMeters), unit: 'km', label: 'Distanza' }]),
          { value: formatMinutes(share.durationSec), unit: 'min', label: yard ? 'In piazzale' : 'Di guida' },
          { value: String(markers.length), label: 'Segnalazioni' },
        ]}
      />

      {/* v2 (piano 006): niente sottotitolo né moto in testata; i minuti sono nei numeri, qui solo i turni. */}
      {share.byTurns && share.turns > 1 ? (
        <Text style={[s.turns, night && n.ink3]}>{shareLine(share, yard)}</Text>
      ) : null}

      <SentimentCounts {...countSentiments(markers)} style={{ marginTop: 14 }} />

      {markers.length ? (
        <View style={s.list}>
          <RoadMarkerList
            look="v2"
            items={markers.map(toMarkerItem)}
            onPressItem={(key) => {
              const m = markers.find((x) => roadMarkerKey(x) === key);
              if (m) openRoadMarkerSheet({ sessionId: summary.id, clientId: m.clientId, live: false });
            }}
          />
        </View>
      ) : null}

      <ListSection flush detail style={s.rows}>
        {pg ? (
          <ListRow
            icon="clipboard"
            label="Pagellino"
            subtitle={pg.complete ? `${pg.total} ${pg.total === 1 ? 'voce' : 'voci'} · completo` : pg.done === 0 ? 'Ancora da compilare' : `${pg.done} su ${pg.total}`}
            subtitleTodo={pg.done === 0}
            chevron
            onPress={openPagellino}
            testID="road-resoconto-pagellino"
          />
        ) : null}
        <NoteRow lesson={lesson} first={first} onPress={() => void openRoadNotes(router, lesson)} />
      </ListSection>
    </FormSheet>
  );
}

function NoteRow({ lesson, first, onPress }: { lesson: RoadLesson; first: string; onPress: () => void }) {
  const note = useRoadNotes(lesson);
  return (
    <ListRow
      icon="pencil"
      label="Nota"
      subtitle={note === undefined ? ' ' : note || `Aggiungi una nota per ${first}`}
      chevron
      onPress={onPress}
      testID="road-resoconto-note"
    />
  );
}

const s = StyleSheet.create({
  root: { backgroundColor: '#FFFFFF' },
  mini: { height: ROUTE_MAP_H },
  sum: { marginTop: ab(16) },
  sumYard: { marginTop: ab(4) },
  turns: { ...V2_TYPE.meta, marginTop: ab(12) },
  list: { marginTop: ab(8) },
  rows: { marginTop: ab(8) },
});

const n = StyleSheet.create({
  root: { backgroundColor: SHEET_NIGHT.bg },
  surface: { backgroundColor: SHEET_NIGHT.surface },
  ink3: { color: SHEET_NIGHT.ink3 },
});
