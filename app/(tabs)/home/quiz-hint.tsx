import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { FadeImage } from '../../../src/components/FadeImage';
import RenderHtml from 'react-native-render-html';
import { useRouter } from 'expo-router';
import { FormSheet } from '../../../src/components/v2';
import { ReviewTopicRow } from '../../../src/components/theory/ReviewTopicRow';
import { quizHintStore } from '../../../src/stores/quizHintStore';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../../../src/theme/v2';
import { V2_FONT } from '../../../src/theme/fonts';

/**
 * «Perché?» (piano 014): la spiegazione di una domanda in form sheet v2 (X piatta, si chiude trascinando o
 * toccando fuori). Dal riepilogo dei risultati porta anche la domanda, l'immagine e la risposta giusta.
 */
export default function QuizHintScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  // Letto una volta: sopravvive a un rimontaggio o alla pulizia dello store.
  const [data] = useState(() => quizHintStore.get());
  useEffect(() => () => quizHintStore.clear(), []);

  return (
    <FormSheet title={data?.question ? 'La domanda' : 'Perché?'} onClose={() => router.back()} contentKey="hint" testID="quiz-hint">
      {data ? (
        <View style={s.body}>
          {data.question ? (
            <>
              {data.imageUrl ? (
                <View style={s.imageBox}>
                  {/* Stessa cache di expo-image della miniatura e della domanda: già in memoria, compare subito. */}
                  <FadeImage source={{ uri: data.imageUrl }} style={s.image} resizeMode="contain" skeleton={false} />
                </View>
              ) : null}
              <Text style={s.question}>{data.question}</Text>
              {data.correctAnswer != null ? <Text style={s.answer}>{`Risposta giusta: ${data.correctAnswer ? 'Vero' : 'Falso'}`}</Text> : null}
              {data.descriptionHtml ? <View style={s.rule} /> : null}
            </>
          ) : null}
          {data.descriptionHtml ? (
            <>
              <Text style={s.title}>{data.title}</Text>
              <RenderHtml contentWidth={width - V2_GUTTER * 2} source={{ html: data.descriptionHtml }} baseStyle={s.html as never} systemFonts={[V2_FONT.regular]} />
            </>
          ) : null}
          {/* Piano 025 §2.6: la lezione del tema in un altro foglio (da un foglio si apre solo un foglio). */}
          {data.theoryTopic ? <ReviewTopicRow topic={data.theoryTopic} style={s.review} /> : null}
        </View>
      ) : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  body: { paddingTop: ab(4), paddingBottom: ab(24) },
  imageBox: { height: ab(180), borderRadius: ab(12), backgroundColor: '#F7F7F7', alignItems: 'center', justifyContent: 'center', padding: ab(16), marginBottom: ab(20) },
  image: { width: '100%', height: '100%' },
  question: { ...V2_TYPE.body },
  answer: { ...V2_TYPE.callout, marginTop: ab(8) },
  rule: { height: StyleSheet.hairlineWidth * 2, backgroundColor: V2.line, marginVertical: ab(24) },
  title: { ...V2_TYPE.headline, marginBottom: ab(8) },
  review: { marginTop: ab(24) },
  html: { fontFamily: V2_FONT.regular, fontSize: ab(16), lineHeight: ab(24), color: V2.ink },
});
