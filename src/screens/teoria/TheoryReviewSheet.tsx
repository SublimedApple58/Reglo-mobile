import React, { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Cascade, CascadeItem, FormSheet, SkText } from '../../components/v2';
import { TheoryBlocks, type TheorySignBlock } from '../../components/theory/TheoryBlocks';
import { useTheoryTopic, useTheoryTopicSummary } from '../../hooks/queries/useTheory';
import { theorySheetStore } from '../../stores/theorySheetStore';
import type { TheorySourceQuote } from '../../types/regloApi';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { LessonBones, LessonError, SourcesRow } from './TheoryTopicScreen';

/**
 * «Ripassa il tema» (piano 025 §2.6, foglio «Mostra altro» della descrizione di Airbnb): la lezione intera in un form
 * sheet aperto dal «Perché?» della domanda o da una domanda sbagliata dei risultati. Stessi blocchi della pagina tema
 * (segnali → foglio del segnale, Fonti → foglio Fonti), senza copertina, barra né «Fai il quiz»: si chiude e si torna
 * alla domanda. Titolo dal link (primo fotogramma), lezione di solito già in cache (precaricata alla risposta
 * sbagliata o alla pressione della riga): `Cascade still`, ossi solo se manca.
 */
export function TheoryReviewSheet() {
  const router = useRouter();
  const params = useLocalSearchParams<{ chapter: string; slug: string; title?: string }>();
  const chapter = Number(params.chapter) || 0;
  const slug = params.slug ?? '';
  const summary = useTheoryTopicSummary(chapter, slug);
  const { data, error, retry, retrying } = useTheoryTopic(chapter, slug);
  const topic = data?.topic ?? null;
  const title = topic?.title ?? summary?.title ?? params.title ?? null;
  const loading = !topic && !error;

  const onSign = useCallback(
    (sign: TheorySignBlock) => {
      theorySheetStore.setSign(sign);
      router.push('/(tabs)/home/teoria-segnale');
    },
    [router],
  );
  const openSources = useCallback(
    (focus: TheorySourceQuote | null) => {
      if (!topic) return;
      theorySheetStore.setSources({ quotes: topic.quotes, sources: topic.sources, focus });
      router.push('/(tabs)/home/teoria-fonti');
    },
    [router, topic],
  );
  const onQuote = useCallback((q: TheorySourceQuote) => openSources(q), [openSources]);

  return (
    <FormSheet onClose={() => router.back()} contentKey="theory-review" testID="theory-review-sheet">
      <Cascade fast={!loading} pending={loading} still>
        <View style={s.body}>
          {title ? (
            <Text style={s.title} accessibilityRole="header">
              {title}
            </Text>
          ) : (
            <SkText w="70%" line={ab(28)} h={ab(20)} />
          )}
          <Text style={s.line}>{topic ? `Argomento ${chapter} · Tema ${topic.position} di ${topic.topicCount}` : `Argomento ${chapter}`}</Text>
          <CascadeItem index={0} bones={<LessonBones />}>
            {topic ? (
              <>
                <TheoryBlocks blocks={topic.blocks} sources={topic.sources} onSign={onSign} onQuote={onQuote} />
                {topic.sources.length ? (
                  <>
                    <View style={s.divider} />
                    <SourcesRow sources={topic.sources} onPress={() => openSources(null)} />
                  </>
                ) : null}
              </>
            ) : error ? (
              <LessonError error={error} onRetry={retry} retrying={retrying} />
            ) : null}
          </CascadeItem>
        </View>
      </Cascade>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  body: { paddingBottom: ab(16) },
  // Come il nome nel foglio del segnale: 22/600.
  title: { ...V2_TYPE.title, fontSize: ab(22), lineHeight: ab(28) },
  line: { ...V2_TYPE.callout, marginTop: ab(6) },
  divider: { height: StyleSheet.hairlineWidth * 2, backgroundColor: V2.line, marginVertical: ab(32) },
});
