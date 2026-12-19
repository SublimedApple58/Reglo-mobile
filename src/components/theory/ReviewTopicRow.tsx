import React, { memo, useCallback } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { PressableScale } from '../v2';
import { useTheoryPrefetch } from '../../hooks/queries/useTheory';
import { theoryReviewHref } from '../../screens/quiz/quizNav';
import type { QuizTheoryTopicRef } from '../../types/regloApi';
import { V2, V2_TYPE, ab } from '../../theme/v2';

/**
 * «Ripassa il tema · Abbaglianti» (piano 025 §2.6): stessa riga del «Perché?» della domanda (filo sopra e sotto,
 * titolo 16, riga grigia, chevron). Apre la lezione intera in un form sheet; alla pressione la lezione si precarica
 * (di solito è già in cache: la domanda sbagliata la chiede subito).
 */
export const ReviewTopicRow = memo(function ReviewTopicRow({
  topic,
  style,
  testID = 'quiz-review-topic',
}: {
  topic: QuizTheoryTopicRef;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const router = useRouter();
  const prefetch = useTheoryPrefetch();
  const { chapterNumber, slug, title } = topic;
  const onPressIn = useCallback(() => prefetch({ kind: 'topic', chapter: chapterNumber, slug }), [prefetch, chapterNumber, slug]);
  const onPress = useCallback(() => router.push(theoryReviewHref(chapterNumber, slug, title)), [router, chapterNumber, slug, title]);
  return (
    <PressableScale
      onPressIn={onPressIn}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Ripassa il tema, ${title}`}
      style={StyleSheet.flatten([s.row, style])}
      testID={testID}
    >
      <View style={s.text}>
        <Text style={s.title}>Ripassa il tema</Text>
        <Text style={s.sub} numberOfLines={1}>
          {title}
        </Text>
      </View>
      <Svg width={ab(16)} height={ab(16)} viewBox="0 0 24 24">
        <Path d="M9 5l7 7-7 7" stroke={V2.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </PressableScale>
  );
});

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: ab(16),
    borderTopWidth: StyleSheet.hairlineWidth * 2,
    borderBottomWidth: StyleSheet.hairlineWidth * 2,
    borderColor: V2.line,
  },
  text: { flex: 1, minWidth: 0, paddingRight: ab(12) },
  title: { ...V2_TYPE.body },
  sub: { ...V2_TYPE.meta, marginTop: ab(2) },
});
