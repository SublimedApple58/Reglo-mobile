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

/** Testo sotto la foto: uguale nella card e (in dissolvenza) all'inizio dello zoom. */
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

export const LessonCard = React.memo(function LessonCard({
  lesson,
  now,
  onPressIn,
}: {
  lesson: DemoLesson;
  now?: boolean;
  onPressIn: (id: string) => void;
}) {
  return (
    <ZoomCard
      id={lesson.id}
      href={{ pathname: '/dev/ui-v2-guida', params: { id: lesson.id } }}
      hero={<LessonHero lesson={lesson} />}
      footer={<CardText lesson={lesson} now={now} />}
      onPressIn={() => onPressIn(lesson.id)}
      accessibilityLabel={`${lesson.student}, ${lesson.start}`}
      style={s.wrap}
    />
  );
});

const CARD_GAP = 24;
/** Margine del testo dentro la card. */
export const CARD_PAD = 16;

const s = StyleSheet.create({
  wrap: { paddingHorizontal: V2_GUTTER, paddingBottom: CARD_GAP },
  text: { paddingHorizontal: CARD_PAD, paddingTop: 14, paddingBottom: CARD_PAD, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  name: { ...V2_TYPE.bodyStrong, flexShrink: 1 },
  timeWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nowDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: V2.lime, borderWidth: 1.5, borderColor: V2.ink },
  time: { fontSize: 17, fontWeight: '500', color: V2.ink, fontVariant: ['tabular-nums'] },
  meta: { ...V2_TYPE.callout },
  due: { ...V2_TYPE.callout, color: V2.ink, fontWeight: '500' },
});
