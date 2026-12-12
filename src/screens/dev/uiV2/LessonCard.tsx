import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { V2, V2_GUTTER, V2_TYPE } from '../../../theme/v2';
import { useZoomGeometry, ZoomCard } from '../../../components/v2';
import { RouteArt } from './RouteArt';
import type { DemoLesson } from './data';

/** Copertina della guida alla misura del dettaglio (la card la scala). */
export function LessonHero({ lesson }: { lesson: DemoLesson }) {
  const { W, heroH } = useZoomGeometry();
  return <RouteArt route={lesson.route} map={lesson.map} width={W} height={heroH} />;
}

/** Testo sotto la foto, sul fondo bianco (resta in lista durante lo zoom). */
export function CardText({ lesson, now }: { lesson: DemoLesson; now?: boolean }) {
  return (
    <View style={s.text}>
      <View style={s.row}>
        <Text style={s.name} numberOfLines={1}>
          {lesson.student}
        </Text>
        <View style={s.timeWrap}>
          {now ? <View style={s.nowDot} accessibilityLabel="Adesso" /> : null}
          <Text style={s.time}>
            {lesson.start}–{lesson.end}
          </Text>
        </View>
      </View>
      <Text style={s.meta} numberOfLines={1}>
        {lesson.place} · {lesson.vehicle.split(' · ')[0]}
      </Text>
      {lesson.due ? <Text style={s.due}>Da pagare · {lesson.due} €</Text> : null}
    </View>
  );
}

/**
 * Card PIATTA della guida (§V2.6, regola «zoom solo su card piatte»): mappa con
 * angoli tondi, sotto nome, orario e la riga grigia; nessun contenitore né
 * ombra. Lo zoom parte dalla mappa.
 */
export const LessonCard = React.memo(function LessonCard({ lesson, now }: { lesson: DemoLesson; now?: boolean }) {
  return (
    <ZoomCard
      id={lesson.id}
      href={{ pathname: '/dev/ui-v2-guida', params: { id: lesson.id } }}
      hero={<LessonHero lesson={lesson} />}
      footer={<CardText lesson={lesson} now={now} />}
      accessibilityLabel={`${lesson.student}, ${lesson.start}`}
      style={s.wrap}
    />
  );
});

const CARD_GAP = 24;

const s = StyleSheet.create({
  wrap: { paddingHorizontal: V2_GUTTER, paddingBottom: CARD_GAP },
  text: { paddingTop: 12, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  name: { ...V2_TYPE.bodyStrong, flexShrink: 1 },
  timeWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nowDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: V2.lime, borderWidth: 1.5, borderColor: V2.ink },
  time: { fontSize: 17, fontWeight: '500', color: V2.ink, fontVariant: ['tabular-nums'] },
  meta: { ...V2_TYPE.callout },
  due: { ...V2_TYPE.callout, color: V2.ink, fontWeight: '500' },
});
