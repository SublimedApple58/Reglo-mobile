import React, { useCallback, useEffect, useState } from 'react';
import { V2 } from '../../theme/v2';
import { LoadingDots } from '../v2/LoadingDots';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';

import { ClayButton, ClayIconButton, ClayList } from '../clay';
import { CLAY, CLAY_SHADOW } from '../../theme';
import * as Haptics from '../../utils/haptics';
import { minimizeRoad } from '../../road/miniStore';
import { roadStore, useRoadSelector, type RoadLocalMarker } from '../../road/roadStore';
import { endRoad, setRoadGroupParticipant, undoRoadMarker } from '../../road/roadActions';
import { NIGHT, roadAlertStyle, useRoadNight } from '../../road/night';
import { formatHm, formatMinutes } from '../../road/format';
import { firstNameOf, tallyOf } from '../../road/group';
import { markerArt } from '../../road/markerArt';
import { lessonDriveEnd } from '../../road/returnEta';
import { GroupMoto, GroupRow, GroupTally, YardHero } from './GroupParts';
import { SentimentBadge } from './RoadSentiment';
import type { RoadParticipant } from '../../types/regloApi';

const TOAST_MS = 8_000;
const TOAST_IN = FadeIn.duration(200).reduceMotion(ReduceMotion.Never);
const TOAST_OUT = FadeOut.duration(160).reduceMotion(ReduceMotion.Never);

/**
 * REG-801 — Road in piazzale (gruppo moto in Birilli): niente mappa né GPS.
 * Tre livelli (Tiziano 29/11): l'hero del piazzale in alto, il titolo coi minuti
 * grandi, poi UNA card con gli allievi, ognuno con la sua moto 3D colorata e i
 * conteggi. Tocco su un allievo = il suo foglio (esercizi, pagellino, nota, «Ha
 * finito»). «Termina guida» resta bianca: qui non c'è una CTA nera.
 */
export function YardLive() {
  useKeepAwake('reglo-road');
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const night = useRoadNight();
  const session = useRoadSelector((s) => s.session);
  const participants = useRoadSelector((s) => s.participants);
  const markers = useRoadSelector((s) => s.markers);
  const [ending, setEnding] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  const openStudent = useCallback(
    (p: RoadParticipant) => {
      Haptics.selectionAsync().catch(() => undefined);
      router.push({ pathname: '/road/piazzale-allievo' as never, params: { studentId: p.studentId } });
    },
    [router],
  );
  const onHere = useCallback(
    async (p: RoadParticipant) => {
      if (busy) return;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      setBusy(p.appointmentId);
      await setRoadGroupParticipant(p.appointmentId, 'present');
      setBusy(null);
    },
    [busy],
  );

  if (!session) return <View style={[s.root, night && n.root]} />;
  const lesson = session.lesson;
  const end = lessonDriveEnd(lesson) ?? lesson.endsAt;
  const elapsedSec = Math.max(0, (now - new Date(session.startedAt).getTime()) / 1000);
  const ink = night ? NIGHT.ink : CLAY.ink;

  const onTermina = () => {
    if (ending) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
    Alert.alert('Terminare la guida?', 'La guida di gruppo viene segnata come completata per chi è presente.', [
      { text: 'Annulla', style: 'cancel' },
      {
        text: 'Termina',
        onPress: async () => {
          setEnding(true);
          const ok = await endRoad();
          setEnding(false);
          if (ok) router.push('/road/riepilogo');
        },
      },
    ], roadAlertStyle());
  };

  return (
    <View style={[s.root, night && n.root]} testID="road-yard">
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 34 + 60 + 24, paddingHorizontal: 22 }}
        showsVerticalScrollIndicator={false}
      >
        <YardHero height={246} style={s.hero} />
        <View style={s.titleRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[s.title, night && n.ink]}>Piazzale</Text>
            <View style={s.sub}>
              <View style={s.dot} />
              <Text style={[s.subTx, night && n.ink3]}>Fine {formatHm(end)}</Text>
            </View>
          </View>
          <Text style={[s.big, night && n.ink]} accessibilityLabel={`In corso da ${formatMinutes(elapsedSec)} minuti`}>
            {formatMinutes(elapsedSec)}
            <Text style={[s.bigUnit, night && n.ink3]}> min</Text>
          </Text>
        </View>

        <ClayList>
          {participants.map((p) => (
            <YardRow key={p.appointmentId} p={p} markers={markers} busy={busy === p.appointmentId} ink={ink} onOpen={openStudent} onHere={onHere} />
          ))}
        </ClayList>
      </ScrollView>

      {/* In alto a destra: aspetto e «riduci», come nel pannello della mappa. */}
      <View style={[s.nav, { top: insets.top + 8 }]} pointerEvents="box-none">
        <ClayIconButton
          icon={<Ionicons name="contrast-outline" size={20} color={ink} />}
          onPress={() => router.push('/road/aspetto' as never)}
          accessibilityLabel="Aspetto: automatico, giorno o notte"
          testID="road-aspetto"
        />
        <ClayIconButton
          icon={<Ionicons name="chevron-down" size={20} color={ink} />}
          onPress={minimizeRoad}
          accessibilityLabel="Riduci Road e usa l'app"
          testID="road-minimize"
        />
      </View>

      <YardToast bottom={insets.bottom + 34 + 60 + 12} />

      <View style={[s.foot, { bottom: Math.max(34, insets.bottom + 8) }]}>
        <ClayButton variant="secondary" title="Termina guida" onPress={onTermina} loading={ending} style={s.btn} night={night} testID="road-termina" />
      </View>
    </View>
  );
}

const YardRow = React.memo(function YardRow({
  p,
  markers,
  busy,
  ink,
  onOpen,
  onHere,
  ...pos
}: {
  p: RoadParticipant;
  markers: RoadLocalMarker[];
  busy: boolean;
  ink: string;
  onOpen: (p: RoadParticipant) => void;
  onHere: (p: RoadParticipant) => void;
  divider?: boolean;
  first?: boolean;
  last?: boolean;
}) {
  const present = p.attendance === 'present';
  const t = tallyOf(markers, p.studentId);
  const sub = present
    ? p.vehicle?.name ?? 'Moto a rotazione'
    : p.attendance === 'left'
      ? p.leftAt ? `Ha finito alle ${formatHm(p.leftAt)}` : 'Ha finito'
      : 'Assente';
  return (
    <GroupRow
      {...pos}
      leading={<GroupMoto color={p.vehicle?.color} seed={p.studentId} />}
      title={p.name}
      subtitle={sub}
      muted={!present}
      trailing={
        busy ? (
          <LoadingDots color={ink} />
        ) : present ? (
          <View style={s.trail}>
            <GroupTally bad={t.bad} good={t.good} />
            <Ionicons name="chevron-forward" size={16} color={CLAY.chevron} />
          </View>
        ) : (
          <Pressable onPress={() => onHere(p)} hitSlop={12} accessibilityRole="button" accessibilityLabel={`${p.name} è qui`} testID={`road-yard-here-${p.studentId}`}>
            <Text style={[s.act, { color: ink }]}>È qui</Text>
          </Pressable>
        )
      }
      onPress={present && !busy ? () => onOpen(p) : undefined}
      accessibilityLabel={`${p.name}, ${sub}${t.total ? `, ${t.bad} da migliorare, ${t.good} fatte bene` : ''}`}
      testID={`road-yard-row-${p.studentId}`}
    />
  );
});

/** Dopo un esercizio segnato: a chi è andato, con «Annulla» (8 s). */
function YardToast({ bottom }: { bottom: number }) {
  const toast = useRoadSelector((s) => s.toast);
  const id = toast?.clientId;
  useEffect(() => {
    if (!id) return;
    const t = setTimeout(() => roadStore.dismissToast(id), TOAST_MS);
    return () => clearTimeout(t);
  }, [id]);
  if (!toast) return null;
  return (
    <Animated.View key={toast.clientId} entering={TOAST_IN} exiting={TOAST_OUT} style={[s.toast, CLAY_SHADOW.ink, { bottom }]} testID="road-yard-toast">
      <View style={s.toastIc}>
        <Image source={markerArt(toast.kind)} style={s.toastImg} resizeMode="contain" fadeDuration={0} />
        {toast.sentiment ? <SentimentBadge sentiment={toast.sentiment} size={18} style={s.toastSg} /> : null}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.toastT1} numberOfLines={1}>Segnato: {toast.label}</Text>
        {toast.studentName ? <Text style={s.toastT2} numberOfLines={1}>{firstNameOf(toast.studentName)} · {formatHm(toast.at)}</Text> : null}
      </View>
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
          void undoRoadMarker(toast.clientId);
        }}
        style={({ pressed }) => [s.undo, pressed && { opacity: 0.7 }]}
        accessibilityRole="button"
        testID="road-undo"
      >
        <Text style={s.undoTx}>Annulla</Text>
      </Pressable>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: CLAY.bg },
  hero: { marginTop: -6, marginHorizontal: -22 },
  nav: { position: 'absolute', right: 22, flexDirection: 'row', gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 6, marginBottom: 18 },
  title: { fontSize: 32, fontWeight: '600', color: V2.ink, letterSpacing: -0.8 },
  sub: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  dot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#E5484D', marginRight: 6 },
  subTx: { fontSize: 15, fontWeight: '400', color: CLAY.ink3 },
  big: { fontSize: 40, fontWeight: '600', color: V2.ink, letterSpacing: -1.4, fontVariant: ['tabular-nums'] },
  bigUnit: { fontSize: 19, fontWeight: '500', color: CLAY.ink3, letterSpacing: -0.5 },
  trail: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  act: { fontSize: 15, fontWeight: '600', letterSpacing: -0.2 },
  foot: { position: 'absolute', left: 22, right: 22 },
  btn: { height: 60, borderRadius: 30 },
  toast: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 24,
    backgroundColor: V2.ink,
  },
  toastIc: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  toastImg: { width: 32, height: 32 },
  toastSg: { position: 'absolute', right: -4, bottom: -4 },
  toastT1: { fontSize: 15, fontWeight: '600', color: '#FFFFFF', letterSpacing: -0.2 },
  toastT2: { fontSize: 13, fontWeight: '400', color: 'rgba(255,255,255,0.65)', marginTop: 2 },
  undo: { height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  undoTx: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },
});

const n = StyleSheet.create({
  root: { backgroundColor: '#000000' },
  ink: { color: NIGHT.ink },
  ink3: { color: NIGHT.ink3 },
});
