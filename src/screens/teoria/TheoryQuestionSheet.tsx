import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, FormSheet } from '../../components/v2';
import { TheoryFigure } from '../../components/theory/TheoryFigure';
import { useTheoryOverview } from '../../hooks/queries/useTheory';
import { getPackQuestion } from '../../services/theorySearchPack';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import { QUIZ_COVER_BG } from '../quiz/quizUi';
import { quizChapterHref, theoryTopicHref } from '../quiz/quizNav';

/**
 * Foglio di una domanda trovata con la ricerca (piano 027, fase 4, board-2 terzo telefono): consultazione veloce.
 * Figura sul fondo caldo, la domanda, «Risposta giusta» e «Perché» (la spiegazione ministeriale), dove sta. Si chiude
 * con la X o trascinando e si torna ai risultati com'erano. «Studia il tema» chiude il foglio e apre la lezione (push
 * dopo la chiusura: da un foglio la pagina finirebbe sotto). Senza tema visibile: «Studia l'argomento».
 * I dati arrivano dal pacchetto in memoria (chi apre il foglio l'ha appena mostrato): niente rete, niente ossi.
 */
export function TheoryQuestionSheet() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  // Letto una volta: sopravvive a un rimontaggio e a un pacchetto che cambia mentre il foglio è aperto.
  const [q] = useState(() => getPackQuestion(Number(params.id)));
  const { data: overview } = useTheoryOverview();
  const where = useMemo(() => {
    if (!q || !overview) return null;
    const chapter = overview.find((c) => c.chapterNumber === q.chapter) ?? null;
    const topic = q.topic ? chapter?.topics.find((t) => t.slug === q.topic) ?? null : null;
    return { chapter, topic };
  }, [q, overview]);

  const study = useCallback(() => {
    if (!q || !where?.chapter) return;
    const href = where.topic ? theoryTopicHref(q.chapter, where.topic.slug, where.topic.title) : quizChapterHref(where.chapter.id);
    router.back();
    setTimeout(() => router.push(href), 350);
  }, [q, where, router]);

  const place = [where?.chapter?.description, where?.topic?.title].filter(Boolean).join(' · ');
  return (
    <FormSheet
      onClose={() => router.back()}
      contentKey="theory-question"
      testID="theory-question-sheet"
      cta={
        where?.chapter ? (
          <Button label={where.topic ? 'Studia il tema' : 'Studia l’argomento'} onPress={study} testID="theory-question-study" />
        ) : undefined
      }
    >
      {q ? (
        <View style={s.body}>
          {q.media ? (
            <View style={s.fig}>
              <TheoryFigure media={q.media} size={ab(112)} />
            </View>
          ) : null}
          <Text style={[s.question, !q.media && s.questionFirst]} accessibilityRole="header">
            {q.text}
          </Text>
          <View style={s.answer} accessibilityLabel={`Risposta giusta: ${q.answer ? 'Vero' : 'Falso'}`}>
            <Text style={s.answerLabel}>Risposta giusta</Text>
            <Text style={s.answerValue}>{q.answer ? 'Vero' : 'Falso'}</Text>
          </View>
          {q.hint?.text ? (
            <>
              <Text style={s.whyTitle} accessibilityRole="header">
                Perché
              </Text>
              <Text style={s.why}>{q.hint.text}</Text>
            </>
          ) : null}
          {place ? <Text style={s.where}>{place}</Text> : null}
        </View>
      ) : (
        <Text style={s.why}>Questa domanda non è più disponibile.</Text>
      )}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  body: { paddingBottom: ab(8) },
  // Board-2: riquadro caldo alto 150, raggio 16, figura alta 112.
  fig: { height: ab(150), borderRadius: ab(16), backgroundColor: QUIZ_COVER_BG, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  question: { fontFamily: V2_FONT.semibold, fontSize: ab(22), lineHeight: ab(28), letterSpacing: -0.4, color: V2.ink, marginTop: ab(20) },
  questionFirst: { marginTop: 0 },
  // Fili sopra e sotto #EBEBEB, 16 dentro; etichetta grigia 16, valore 20/600 sulla stessa linea di base.
  answer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: ab(20),
    paddingVertical: ab(16),
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: V2.line,
  },
  answerLabel: { ...V2_TYPE.callout, lineHeight: undefined },
  answerValue: { fontFamily: V2_FONT.semibold, fontSize: ab(20), letterSpacing: -0.3, color: V2.ink },
  whyTitle: { ...V2_TYPE.sectionTitle, marginTop: ab(20) },
  why: { ...V2_TYPE.callout, marginTop: ab(6) },
  where: { ...V2_TYPE.meta, lineHeight: undefined, marginTop: ab(14) },
});
