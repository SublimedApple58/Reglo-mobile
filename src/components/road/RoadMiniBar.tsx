import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated from 'react-native-reanimated';

import { V2, V2_SHADOW, V2_TYPE, ab } from '../../theme/v2';
import { Button } from '../v2';
import { ROAD_ASSETS } from '../../road/markerArt';
import { ROAD_FADE_IN, ROAD_FADE_OUT } from '../../road/motion';
import { formatMinutes } from '../../road/format';
import { lessonStudentName, useRoadSelector } from '../../road/roadStore';
import { returnToRoad, useRoadMinimized } from '../../road/miniStore';
import { currentDriverId, firstNameOf } from '../../road/group';

/** Minuti della guida: bastano 15 s (come il pannello di Road). */
const TICK_MS = 15_000;

function useNow(everyMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

/**
 * REG-700 Road ridotta — la barra sopra le voci della tab bar (come il
 * mini-player di Musica): «Guida con <Nome> · N min» e «Torna in Road».
 * Tutta la barra si tocca. Compare e sparisce in dissolvenza; la tab bar la
 * misura, quindi le schermate si tengono lo spazio da sole.
 *
 * v2 (13/12/2026): card bianca raggio 16 con l'ombra sospesa, miniatura 40
 * grigio tenue raggio 8 con l'icona di Road, nome 15/600 e minuti grigi 13,
 * «Torna in Road» bottone nero piccolo v2.
 */
export const RoadMiniBar = React.memo(function RoadMiniBar() {
  const minimized = useRoadMinimized();
  const phase = useRoadSelector((s) => s.phase);
  const session = useRoadSelector((s) => s.session);
  // Piano 020 fase 7c: nelle guide di gruppo la barra diceva «Guida con Guida» (il primo nome di «Guida di
  // gruppo»). Ora: «Guida di gruppo» e sotto chi è alla guida; negli esami «Esame».
  const driverName = useRoadSelector((s) => {
    const id = currentDriverId(s.turns);
    return id ? s.participants.find((p) => p.studentId === id)?.name ?? null : null;
  });
  if (!minimized || phase !== 'active' || !session) return null;
  const lesson = session.lesson;
  const kind: BarKind = session.mode === 'exam' || lesson?.exam ? 'exam' : session.mode === 'group' || lesson?.group ? 'group' : 'single';
  const title =
    kind === 'exam' ? 'Esame' : kind === 'group' ? lessonStudentName(lesson) : `Guida con ${firstNameOf(lessonStudentName(lesson))}`;
  const who = kind === 'group' && driverName ? `${firstNameOf(driverName)} alla guida` : null;
  return <Bar startedAt={session.startedAt} title={title} who={who} />;
});

type BarKind = 'single' | 'group' | 'exam';

function Bar({ startedAt, title, who }: { startedAt: string; title: string; who: string | null }) {
  const now = useNow(TICK_MS);
  const elapsedSec = Math.max(0, (now - new Date(startedAt).getTime()) / 1000);
  const meta = who ? `${who} · ${formatMinutes(elapsedSec)} min` : `${formatMinutes(elapsedSec)} min`;
  const back = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    returnToRoad();
  };
  return (
    <Animated.View entering={ROAD_FADE_IN} exiting={ROAD_FADE_OUT} style={st.wrap}>
      <Pressable
        onPress={back}
        style={({ pressed }) => [st.card, V2_SHADOW.float, pressed && st.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${who ? `${who}, ` : ''}in corso da ${formatMinutes(elapsedSec)} minuti. Torna in Road`}
        testID="road-mini-bar"
      >
        <View style={st.thumb}>
          <Image source={ROAD_ASSETS.road} style={st.thumbImg} resizeMode="contain" />
        </View>
        <View style={st.text}>
          <Text style={st.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={st.meta} numberOfLines={1}>
            {meta}
          </Text>
        </View>
        <Button label="Torna in Road" size="small" onPress={back} testID="road-mini-back" />
      </Pressable>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  wrap: { paddingHorizontal: 10, paddingBottom: 7 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ab(12),
    paddingLeft: 8,
    paddingRight: 8,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
  },
  pressed: { transform: [{ scale: 0.98 }] },
  thumb: { width: 40, height: 40, borderRadius: 8, backgroundColor: '#F7F7F7', alignItems: 'center', justifyContent: 'center' },
  thumbImg: { width: 30, height: 30 },
  text: { flex: 1, minWidth: 0 },
  title: { ...V2_TYPE.rowTitle, fontSize: 15, lineHeight: 19 },
  meta: { ...V2_TYPE.meta, fontSize: 13, lineHeight: 17, marginTop: 1, color: V2.ink2, fontVariant: ['tabular-nums'] },
});
