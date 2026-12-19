import React, { memo, useCallback } from 'react';
import { useTheoryPrefetch } from '../../hooks/queries/useTheory';
import { Image, StyleSheet, View } from 'react-native';
import { useZoomGeometry } from '../v2';
import { ab } from '../../theme/v2';
import { QUIZ_COVER_BG, chapterArt } from '../../screens/quiz/quizUi';
import { QuizZoomCard } from '../../screens/quiz/QuizZoomCard';
import { theoryTopicHref } from '../../screens/quiz/quizNav';
import type { TheoryFigureMedia } from '../../types/regloApi';
import { TheoryFigure } from './TheoryFigure';

/**
 * Copertina di un tema alla misura della pagina (`W × heroH`, piano 025 §2.2): la figura principale centrata sul
 * fondo caldo, oppure il 3D dell'argomento se il tema non ha figure (approvato da Tiziano, tavola 4). La STESSA
 * copertina, scalata da `ZoomHero`, è la foto della card: lo zoom non cambia mai immagine.
 */
export function TopicCover({ media, chapter }: { media: TheoryFigureMedia | null | undefined; chapter: number }) {
  const { W, heroH } = useZoomGeometry();
  return (
    <View style={[s.cover, { width: W, height: heroH }]}>
      {media ? (
        <TheoryFigure media={media} size={ab(180)} />
      ) : (
        <Image source={chapterArt(chapter)} style={s.art} resizeMode="contain" accessibilityIgnoresInvertColors />
      )}
    </View>
  );
}

/**
 * Card piatta di un tema (carosello, «Studia», tema successivo): foto quadrata che si apre con lo ZOOM nella
 * copertina della lezione, titolo 14/500 su due righe e la riga grigia delle domande. Precarica alla pressione.
 */
export const TopicCard = memo(function TopicCard({
  chapter,
  slug,
  title,
  line,
  media,
  w,
  onPressIn,
}: {
  chapter: number;
  slug: string;
  title: string;
  line: string;
  media: TheoryFigureMedia | null | undefined;
  w: number;
  onPressIn?: () => void;
}) {
  const prefetch = useTheoryPrefetch();
  const pressIn = useCallback(() => {
    prefetch({ kind: 'topic', chapter, slug });
    onPressIn?.();
  }, [prefetch, chapter, slug, onPressIn]);
  return (
    <QuizZoomCard
      href={theoryTopicHref(chapter, slug, title)}
      cover={<TopicCover media={media} chapter={chapter} />}
      w={w}
      h={w}
      title={title}
      titleLines={2}
      lines={[line]}
      rail
      push
      onPressIn={pressIn}
      accessibilityLabel={`${title}, ${line}`}
      testID={`theory-topic-${slug}`}
    />
  );
});

const s = StyleSheet.create({
  cover: { backgroundColor: QUIZ_COVER_BG, alignItems: 'center', justifyContent: 'center' },
  art: { width: ab(190), height: ab(190) },
});
