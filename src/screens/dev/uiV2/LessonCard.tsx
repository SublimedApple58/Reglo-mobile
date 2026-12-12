import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { V2, V2_CAROUSEL, V2_TYPE } from '../../../theme/v2';
import { useZoomGeometry, ZoomCard } from '../../../components/v2';
import { RouteArt } from './RouteArt';
import type { DemoLesson } from './data';

/** Copertina della guida alla misura del dettaglio (la card la scala). */
export function LessonHero({ lesson }: { lesson: DemoLesson }) {
  const { W, heroH } = useZoomGeometry();
  return <RouteArt route={lesson.route} map={lesson.map} width={W} height={heroH} />;
}

const href = (l: DemoLesson) => ({ pathname: '/dev/ui-v2-guida' as const, params: { id: l.id } });

/**
 * Card in carosello della guida (Esplora di Airbnb, §V2.0): mappa 165 × 157
 * con raggio 20, sotto tre righe da 13 — nome (medium), orario e luogo,
 * auto e pagamento (grigie). Piatta: niente contenitore né ombra, lo zoom
 * parte dalla mappa (§V2.6 punto 6).
 */
export const LessonCard = React.memo(function LessonCard({ lesson }: { lesson: DemoLesson }) {
  const extra = [lesson.vehicle.split(' · ')[0], lesson.due ? `${lesson.due} € da pagare` : null].filter(Boolean).join(' · ');
  return (
    <ZoomCard
      id={lesson.id}
      href={href(lesson)}
      size={V2_CAROUSEL.large}
      label={lesson.examSoon ? 'Esame vicino' : undefined}
      hero={<LessonHero lesson={lesson} />}
      footer={
        <View style={s.caption}>
          <Text style={s.title} numberOfLines={1}>
            {lesson.student}
          </Text>
          <Text style={s.meta} numberOfLines={1}>
            {lesson.start}–{lesson.end} · {lesson.place}
          </Text>
          <Text style={s.meta} numberOfLines={1}>
            {extra}
          </Text>
        </View>
      }
      accessibilityLabel={`${lesson.student}, ${lesson.start}`}
    />
  );
});

/**
 * Card piccola (le «esperienze» di Esplora): mappa 106 × 100, una riga sotto,
 * fino a due righe. Qui: le guide ancora da pagare.
 */
export const SmallLessonCard = React.memo(function SmallLessonCard({ lesson }: { lesson: DemoLesson }) {
  return (
    <ZoomCard
      id={`${lesson.id}-small`}
      href={href(lesson)}
      size={V2_CAROUSEL.small}
      hero={<LessonHero lesson={lesson} />}
      footer={
        <Text style={s.small} numberOfLines={2}>
          {lesson.student.split(' ')[0]} · {lesson.due} €
        </Text>
      }
      accessibilityLabel={`${lesson.student}, ${lesson.due} euro da pagare`}
    />
  );
});

const s = StyleSheet.create({
  // Misurato: il testo delle card grandi rientra di 4 pt rispetto alla foto.
  caption: { paddingTop: 5, paddingHorizontal: 4 },
  title: { ...V2_TYPE.caption },
  meta: { ...V2_TYPE.footnote, fontVariant: ['tabular-nums'] },
  small: { ...V2_TYPE.footnote, color: V2.ink, paddingTop: 5 },
});
