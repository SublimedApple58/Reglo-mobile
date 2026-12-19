import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FormSheet } from '../../components/v2';
import { TheoryFigure } from '../../components/theory/TheoryFigure';
import { theorySheetStore } from '../../stores/theorySheetStore';
import { V2_TYPE, ab } from '../../theme/v2';
import { QUIZ_COVER_BG } from '../quiz/quizUi';

/**
 * Foglio di un segnale (piano 025 §2.3, foglio di dettaglio adattivo di Airbnb): la figura grande sul fondo caldo,
 * il nome e la frase che lo spiega. Solo la X, nessuna CTA; si chiude trascinando o toccando fuori.
 */
export function TheorySignSheet() {
  const router = useRouter();
  // Letto una volta: sopravvive a un rimontaggio.
  const [sign] = useState(() => theorySheetStore.getSign());
  return (
    <FormSheet onClose={() => router.back()} contentKey="theory-sign" testID="theory-sign-sheet">
      {sign ? (
        <View style={s.body}>
          <View style={s.figBox}>{sign.media ? <TheoryFigure media={sign.media} size={ab(190)} /> : null}</View>
          <Text style={s.name} accessibilityRole="header">
            {sign.name}
          </Text>
          {sign.explanation ? <Text style={s.text}>{sign.explanation}</Text> : null}
        </View>
      ) : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  body: { paddingBottom: ab(12) },
  figBox: {
    height: ab(240),
    borderRadius: ab(12),
    backgroundColor: QUIZ_COVER_BG,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  name: { ...V2_TYPE.title, fontSize: ab(22), lineHeight: ab(28), marginTop: ab(24) },
  text: { ...V2_TYPE.body, marginTop: ab(8) },
});
