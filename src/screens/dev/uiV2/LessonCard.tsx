import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { V2, V2_GUTTER, V2_RADIUS, V2_TYPE } from '../../../theme/v2';
import { PressableScale } from '../../../components/v2';
import { RouteArt } from './RouteArt';
import type { DemoLesson } from './data';
import { hiddenId, listReveal, Rect, useZoomGeometry, zoomCards } from './zoom';

/** Illustrazione alla misura del dettaglio, scalata e ritagliata nel riquadro `w×h`. */
export function ZoomArt({ lesson, w, h }: { lesson: DemoLesson; w: number; h: number }) {
  const { W, heroH } = useZoomGeometry();
  const scale = w / W;
  return (
    <View style={{ width: w, height: h, overflow: 'hidden' }}>
      <View
        style={{
          position: 'absolute',
          width: W,
          height: heroH,
          left: (w - W) / 2,
          top: (h - heroH) / 2,
          transform: [{ scale }],
        }}
      >
        <RouteArt route={lesson.route} map={lesson.map} width={W} height={heroH} />
      </View>
    </View>
  );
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
  onOpen,
}: {
  lesson: DemoLesson;
  now?: boolean;
  onPressIn: (id: string) => void;
  onOpen: (lesson: DemoLesson, rect: Rect) => void;
}) {
  const ref = useRef<View>(null);
  const { cardW, imgH } = useZoomGeometry();
  const hide = useAnimatedStyle(() => ({ opacity: hiddenId.value === lesson.id ? 0 : listReveal.value }));
  // Si misura il contenitore che NON scala al tocco: la card premuta è al 98%
  // e il dettaglio partirebbe da un rettangolo un filo più piccolo (testo sdoppiato
  // a fine chiusura).
  const measure = (cb: (r: Rect | null) => void) => {
    const node = ref.current;
    if (!node) return cb(null);
    node.measureInWindow((x, y, w, h) => cb({ x: x + V2_GUTTER, y, w: w - V2_GUTTER * 2, h: h - CARD_GAP }));
  };
  const measureRef = useRef(measure);
  measureRef.current = measure;
  useEffect(() => zoomCards.register(lesson.id, (cb) => measureRef.current(cb)), [lesson.id]);
  const open = () => measure((r) => r && onOpen(lesson, r));
  return (
    <View ref={ref} collapsable={false} style={s.wrap}>
      <PressableScale
        onPressIn={() => onPressIn(lesson.id)}
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${lesson.student}, ${lesson.start}`}
      >
        <Animated.View style={hide}>
          <View style={s.img}>
            <ZoomArt lesson={lesson} w={cardW} h={imgH} />
          </View>
          <CardText lesson={lesson} now={now} />
        </Animated.View>
      </PressableScale>
    </View>
  );
});

const CARD_GAP = 28;

const s = StyleSheet.create({
  wrap: { paddingHorizontal: V2_GUTTER, paddingBottom: CARD_GAP },
  img: { borderRadius: V2_RADIUS, overflow: 'hidden', backgroundColor: V2.fill },
  text: { paddingTop: 12, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  name: { ...V2_TYPE.bodyStrong, flexShrink: 1 },
  timeWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nowDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: V2.lime, borderWidth: 1.5, borderColor: V2.ink },
  time: { fontSize: 17, fontWeight: '500', color: V2.ink, fontVariant: ['tabular-nums'] },
  meta: { ...V2_TYPE.callout },
  due: { ...V2_TYPE.callout, color: V2.ink, fontWeight: '500' },
});
