import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ListRow } from '../components/v2';
import { ab } from '../theme/v2';
import { useChapterSchede, useChaptersSchede } from '../hooks/queries/useQuiz';
import { saveLastTopic } from './AllievoTheoryHomeScreen';
import { SchedePage } from './quiz/SchedePage';
import { chapterArt } from './quiz/quizUi';
import { quizSessionHref } from './quiz/quizNav';

/**
 * Un capitolo (piano 014): si apre con lo zoom dalla card del capitolo (Home, argomenti) o col push da «Da
 * migliorare». Titolo e icona arrivano subito dalla lista degli argomenti in cache; le schede dalla loro query
 * (precaricata alla pressione della card). Sotto la griglia: «Domande a caso del capitolo» (modalità CHAPTER).
 */
export function SchedaGridScreen() {
  const router = useRouter();
  const { chapterId } = useLocalSearchParams<{ chapterId: string }>();
  const q = useChapterSchede(chapterId);
  const fromList = useChaptersSchede().data?.find((c) => c.id === chapterId);
  const chapter = q.data?.chapter ?? (fromList ? { id: fromList.id, chapterNumber: fromList.chapterNumber, description: fromList.description } : null);

  useEffect(() => {
    if (chapter) saveLastTopic({ id: chapter.id, chapterNumber: chapter.chapterNumber, description: chapter.description });
  }, [chapter?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const n = q.data?.schede.length ?? fromList?.totalSchede ?? null;
  return (
    <SchedePage
      art={chapterArt(chapter?.chapterNumber ?? 0)}
      title={chapter?.description ?? ' '}
      line={chapter ? `Capitolo ${chapter.chapterNumber}${n ? ` · ${n} schede` : ''}` : null}
      schede={q.data?.schede ?? null}
      summary={q.data?.summary ?? null}
      questionsLine="30 domande · al massimo 3 errori"
      startFor={(s) => ({ kind: 'scheda', schedaId: s.id, n: s.schedaNumber, chapterId: chapterId ?? '', chapter: chapter?.description ?? '' })}
      extra={
        chapter ? (
          <View style={st.extra}>
            <ListRow
              label="Domande a caso del capitolo"
              subtitle="Per allenarti, non conta come scheda"
              onPress={() => router.push(quizSessionHref({ kind: 'chapter', chapterId: chapter.id, chapter: chapter.description }))}
              testID="chapter-random"
            />
          </View>
        ) : null
      }
      testID="scheda-grid"
    />
  );
}

const st = StyleSheet.create({ extra: { marginTop: ab(24) } });

export default SchedaGridScreen;
