import React, { useCallback, useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';

import { FormSheet } from '../SheetScaffold';
import { Avatar, ClayButton, ClayList, ClayStat, ClaySurface } from '../clay';
import { CLAY, CLAY_SHADOW } from '../../theme';
import { SHEET_NIGHT, SHEET_NIGHT_SHADOW, useSheetNight } from '../../theme/night';
import { RoadRouteMap } from './RoadMiniMap';
import { GroupMoto, GroupRow, YardHero } from './GroupParts';
import { useRoadSelector } from '../../road/roadStore';
import { exitRoad, refreshRoadSummary } from '../../road/roadActions';
import { openGroupPagellino } from '../../road/pagellino';
import { roadFreeStarted } from '../../road/freeStartStore';
import { ROAD_EXIT, ROAD_TEXT_IN } from '../../road/motion';
import { dayLabel, formatKm, formatMinutes } from '../../road/format';
import { autoClosedLine } from '../../road/autoEnd';
import {
  groupTitle,
  hoursMinutes,
  nextSummaryStep,
  studentShare,
  summaryLine,
  summarySecondLine,
  summaryStepTitle,
  summarySubtitle,
  tallyOf,
} from '../../road/group';
import type { RoadDetail, RoadParticipant } from '../../types/regloApi';

/**
 * REG-801 — riepilogo di una guida di gruppo: l'uscita in alto (mappa e numeri;
 * in piazzale l'hero e i minuti), sotto una riga per allievo. Tocco = il suo
 * resoconto. Una sola CTA che dice il prossimo passo: «Ripassa con Luca», poi il
 * successivo, poi i pagellini vuoti, poi «Fine». La X chiude sempre (esce da Road).
 */
export function GroupSummary() {
  const router = useRouter();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const night = useSheetNight();
  const summary = useRoadSelector((s) => s.summary);
  const syncing = useRoadSelector((s) => s.summarySyncing);
  const provisional = useRoadSelector((s) => s.summaryProvisional);
  const evaluationOn = useRoadSelector((s) => s.evaluationEnabled);
  const reviewed = useRoadSelector((s) => s.reviewed);

  // I pagellini per allievo arrivano col dettaglio: si rilegge una volta all'apertura.
  const sessionId = summary?.id;
  useEffect(() => {
    if (sessionId) void refreshRoadSummary();
  }, [sessionId]);

  const close = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['agenda-bootstrap'] });
    void queryClient.invalidateQueries({ queryKey: ['appointments'] });
    roadFreeStarted.set(null);
    // Il passaggio lo fa il velo di RoadController (come nel riepilogo singolo).
    navigation.setOptions({ animation: 'none' });
    void exitRoad();
  }, [navigation, queryClient]);

  // Pagellino spento = niente righe né passo «pagellino».
  const participants = useMemo(
    () => (summary?.participants ?? []).map((p) => (evaluationOn ? p : { ...p, evaluation: null })),
    [summary?.participants, evaluationOn],
  );
  const openStudent = useCallback(
    (p: RoadParticipant) => router.push({ pathname: '/road/resoconto' as never, params: { studentId: p.studentId } }),
    [router],
  );

  if (!summary) return <View style={[s.root, night && n.root]} />;

  const lesson = summary.lesson;
  const yard = summary.surface === 'yard';
  const step = nextSummaryStep({ participants, markers: summary.markers, reviewed: new Set(reviewed) });
  const onStep = () => {
    if (step.kind === 'ripasso') router.push({ pathname: '/road/ripasso' as never, params: { studentId: step.studentId } });
    else if (step.kind === 'pagellino') openGroupPagellino(router, step.studentId, { showStayChip: false, onSaved: () => void refreshRoadSummary() });
    else close();
  };
  const hm = hoursMinutes(summary.durationSec);

  return (
    <FormSheet
      title={groupTitle(lesson.group?.kind)}
      subtitle={summarySubtitle(dayLabel(lesson.startsAt), lesson.startsAt, summary.endedAt, lesson.endsAt)}
      testID="road-group-summary"
      onClose={close}
      closeOnGesture
      cta={<ClayButton title={summaryStepTitle(step)} onPress={onStep} testID={`road-summary-${step.kind}`} />}
    >
      {yard ? (
        <YardHero height={176} style={s.hero} />
      ) : (
        <View style={[s.miniWrap, night ? [n.surface, SHEET_NIGHT_SHADOW.raise] : CLAY_SHADOW.raise]}>
          <RoadRouteMap track={summary.track} markers={summary.markers} stops={summary.stops} style={s.mini} />
        </View>
      )}

      {yard ? (
        <View style={s.sum}>
          <ClaySurface padded={false} radius={22} style={s.stat}>
            <Text style={[s.statV, night && n.ink]}>
              {hm.h ? (
                <>
                  {hm.h}
                  <Text style={[s.statU, night && n.ink3]}> h </Text>
                </>
              ) : null}
              {hm.m}
              <Text style={[s.statU, night && n.ink3]}> min</Text>
            </Text>
            <Text style={[s.statL, night && n.ink3]}>In piazzale</Text>
          </ClaySurface>
          <ClayStat value={summary.markers.length} label="Segnalazioni" />
        </View>
      ) : (
        <View style={s.sum}>
          <ClayStat value={formatKm(summary.distanceMeters)} unit="km" label="Distanza" />
          <ClayStat value={formatMinutes(summary.durationSec)} unit="min" label="Di guida" />
          <ClayStat value={summary.markers.length} label="Segnalazioni" />
        </View>
      )}

      {/* REG-836: chiusa da sola alla scadenza; in agenda resta la fine prenotata. */}
      {autoClosedLine(summary) ? (
        <Animated.Text entering={ROAD_TEXT_IN} exiting={ROAD_EXIT} style={[s.syncTx, night && n.ink3]} testID="road-summary-auto">
          {autoClosedLine(summary)}
        </Animated.Text>
      ) : null}

      {provisional ? (
        <Animated.Text entering={ROAD_TEXT_IN} exiting={ROAD_EXIT} style={[s.syncTx, night && n.ink3]} testID="road-summary-offline">
          Chiusa senza rete. I numeri sono quelli del telefono: si confermano appena torna la connessione.
        </Animated.Text>
      ) : syncing ? (
        <Animated.Text entering={ROAD_TEXT_IN} exiting={ROAD_EXIT} style={[s.syncTx, night && n.ink3]} testID="road-summary-syncing">
          Ultimi metri del percorso in invio: i km si aggiornano da soli.
        </Animated.Text>
      ) : null}

      {yard ? (
        <ClayList style={s.yardList}>
          {participants.map((p) => (
            <PersonRow key={p.appointmentId} p={p} summary={summary} yard onOpen={openStudent} />
          ))}
        </ClayList>
      ) : (
        <>
          <Text style={[s.sech, night && n.ink]}>Gli allievi</Text>
          <View style={s.rows}>
            {participants.map((p) => (
              <PersonRow key={p.appointmentId} p={p} summary={summary} yard={false} onOpen={openStudent} />
            ))}
          </View>
        </>
      )}
    </FormSheet>
  );
}

/** Una riga per allievo: i suoi numeri e lo stato del pagellino. Assente = grigio, non si apre. */
const PersonRow = React.memo(function PersonRow({
  p,
  summary,
  yard,
  onOpen,
  ...pos
}: {
  p: RoadParticipant;
  summary: RoadDetail;
  yard: boolean;
  onOpen: (p: RoadParticipant) => void;
  divider?: boolean;
  first?: boolean;
  last?: boolean;
}) {
  const night = useSheetNight();
  const absent = p.attendance === 'absent';
  const line = useMemo(
    () => summaryLine(p, studentShare(summary, p), tallyOf(summary.markers, p.studentId), yard),
    [p, summary, yard],
  );
  const second = summarySecondLine(p, summary.endedAt);
  const chevron = absent ? null : <Ionicons name="chevron-forward" size={16} color={night ? SHEET_NIGHT.chevron : CLAY.chevron} />;
  if (yard) {
    return (
      <GroupRow
        {...pos}
        leading={<GroupMoto color={p.vehicle?.color} seed={p.studentId} />}
        title={p.name}
        subtitle={line}
        second={second?.text}
        secondStrong={second?.strong}
        muted={absent}
        trailing={chevron}
        onPress={absent ? undefined : () => onOpen(p)}
        testID={`road-summary-person-${p.studentId}`}
      />
    );
  }
  return (
    <Pressable
      onPress={() => onOpen(p)}
      disabled={absent}
      style={({ pressed }) => [s.row, night && n.sep, pressed && { opacity: 0.6 }]}
      accessibilityRole={absent ? undefined : 'button'}
      accessibilityLabel={[p.name, line, second?.text].filter(Boolean).join(', ')}
      testID={`road-summary-person-${p.studentId}`}
    >
      <View style={absent && s.dim}>
        <Avatar userId={p.studentId} name={p.name} size={40} />
      </View>
      <View style={s.rowTx}>
        <Text style={[s.rowTitle, night && n.ink, absent && (night ? n.ink4 : s.muted)]} numberOfLines={1}>{p.name}</Text>
        <Text style={[s.rowSub, night && n.ink3]} numberOfLines={1}>{line}</Text>
        {second ? (
          <Text style={[s.rowSub, night && n.ink3, second.strong && (night ? n.strong : s.strong)]} numberOfLines={1}>{second.text}</Text>
        ) : null}
      </View>
      {chevron}
    </Pressable>
  );
});

const s = StyleSheet.create({
  root: { backgroundColor: CLAY.bg },
  hero: { marginTop: -10, marginBottom: 14 },
  miniWrap: { borderRadius: 24, backgroundColor: CLAY.surface },
  mini: { height: 172, borderRadius: 24, overflow: 'hidden' },
  sum: { flexDirection: 'row', gap: 10, marginTop: 16 },
  stat: { flex: 1, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 13 },
  statV: { fontSize: 26, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  statU: { fontSize: 15, fontWeight: '500', color: CLAY.ink3, letterSpacing: -0.2 },
  statL: { fontSize: 13, color: CLAY.ink3, marginTop: 1 },
  syncTx: { fontSize: 13, fontWeight: '400', color: CLAY.ink3, marginTop: 10, lineHeight: 18 },
  sech: { fontSize: 17, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.3, marginTop: 22 },
  rows: { marginTop: 6 },
  yardList: { marginTop: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 72,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(60,60,67,0.18)',
  },
  rowTx: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 16, fontWeight: '500', color: CLAY.ink, letterSpacing: -0.2 },
  rowSub: { fontSize: 13, fontWeight: '400', color: CLAY.ink3, marginTop: 2 },
  strong: { color: CLAY.ink, fontWeight: '600' },
  muted: { color: CLAY.ink4 },
  dim: { opacity: 0.45 },
});

const n = StyleSheet.create({
  root: { backgroundColor: SHEET_NIGHT.bg },
  surface: { backgroundColor: SHEET_NIGHT.surface },
  ink: { color: SHEET_NIGHT.ink },
  ink3: { color: SHEET_NIGHT.ink3 },
  ink4: { color: SHEET_NIGHT.ink4 },
  strong: { color: SHEET_NIGHT.ink, fontWeight: '600' },
  sep: { borderTopColor: SHEET_NIGHT.hair },
});
