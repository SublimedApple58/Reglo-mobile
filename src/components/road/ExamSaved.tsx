import React, { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Button, FormSheet, ListRow, ListSection } from '../v2';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { ROAD_EXAM_ART } from '../../road/markerArt';
import { formatKm, formatMinutes } from '../../road/format';
import type { RoadDetail } from '../../types/regloApi';
import { RoadRouteMap } from './RoadMiniMap';

const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const EXAM_INK = '#8B5CF6';
const IN_MS = 260;
const EASE = Easing.out(Easing.cubic);

/**
 * R4 Road Exam — fine registrazione (anteprima approvata da Tiziano il
 * 10/11/2026): un piccolo momento di gioia, misurato. Bandiera a scacchi 3D
 * che entra morbida (da 0,92 a 1 in 260 ms, senza rimbalzo); poi il percorso
 * salvato con la linea viola dell'esame, chi è l'esaminatore, km e minuti,
 * luogo. Il percorso d'esame lo crea il server.
 * v2 (piano 006 fase 3): niente scintille colorate né rilievo clay; mappa
 * raggio 16 piatta, righe di dettaglio v2, CTA v2.
 */
export function ExamSaved({ summary, onClose }: { summary: RoadDetail; onClose: () => void }) {
  const exam = summary.lesson.exam ?? null;
  const examiners = exam?.examiners?.length ? exam.examiners : summary.examiners ?? [];
  const who = examiners.join(', ');
  const d = new Date(summary.lesson.startsAt);
  const name = `Esame ${d.getDate()} ${MONTHS[d.getMonth()]}${who ? ` · ${who}` : ''}`;
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withTiming(1, { duration: IN_MS, easing: EASE, reduceMotion: ReduceMotion.Never });
  }, [p]);
  const flag = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ scale: 0.92 + 0.08 * p.value }] }));

  return (
    <FormSheet
      onClose={onClose}
      closeOnGesture
      testID="road-exam-saved"
      cta={<Button label="Fine" onPress={onClose} testID="road-exam-saved-close" />}
    >
      <View style={s.head}>
        <Animated.View style={flag}>
          <Image source={ROAD_EXAM_ART.bandiera} style={s.flag} resizeMode="contain" />
        </Animated.View>
        <Text style={s.title}>Percorso salvato</Text>
        <Text style={s.sub} numberOfLines={1}>
          {name}
        </Text>
      </View>

      <View style={s.mapWrap}>
        <RoadRouteMap track={summary.track} markers={[]} stops={[]} ink={EXAM_INK} style={s.map} />
      </View>

      <ListSection flush detail style={s.block}>
        <ListRow icon="person" label={examiners.length > 1 ? 'Esaminatori' : 'Esaminatore'} subtitle={who || 'Non scritto'} />
        <ListRow icon="car" label="Percorso" subtitle={`${formatKm(summary.distanceMeters)} km · ${formatMinutes(summary.durationSec)} min`} />
        {exam?.place ? <ListRow icon="pin" label="Luogo" subtitle={exam.place} /> : null}
      </ListSection>
      <Text style={s.note}>
        {who ? `Lo trovi in Road › Percorsi d'esame, sotto ${who}.` : "Lo trovi in Road › Percorsi d'esame: il titolare lo assegna a un esaminatore."}
      </Text>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  head: { alignItems: 'center', paddingTop: 2 },
  flag: { width: ab(96), height: ab(96) },
  title: { ...V2_TYPE.title, marginTop: ab(8), textAlign: 'center' },
  sub: { ...V2_TYPE.meta, marginTop: ab(4), textAlign: 'center' },
  mapWrap: { height: ab(170), borderRadius: 16, marginTop: ab(20), backgroundColor: V2.fill, overflow: 'hidden' },
  map: { flex: 1, borderRadius: 16, overflow: 'hidden' },
  block: { marginTop: ab(8) },
  note: { ...V2_TYPE.footnote, marginTop: ab(12) },
});
