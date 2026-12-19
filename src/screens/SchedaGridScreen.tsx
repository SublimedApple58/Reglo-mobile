import React, { useEffect, useMemo, useState } from 'react';
import { useTheoryChapterTopics, useTheoryPrefetch } from '../hooks/queries/useTheory';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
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

  /*
   * Piano 024 (bug del carosello): l'argomento aperto diventa il primo della Home SOLO a pagina aperta del tutto
   * (`transitionEnd`), quando il carosello è coperto. Salvato al montaggio, la card schizzava al primo posto
   * durante lo zoom d'apertura. La Home, coperta, riporta il carosello all'inizio: lo zoom di ritorno trova la
   * card al suo posto nuovo, in vista.
   */
  const navigation = useNavigation();
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    const nav = navigation as unknown as {
      addListener: (e: string, cb: (ev: { data?: { closing?: boolean } }) => void) => () => void;
    };
    return nav.addListener('transitionEnd', (ev) => {
      if (!ev.data?.closing) setOpened(true);
    });
  }, [navigation]);
  // Piano 025: aperto l'argomento (a zoom finito) arrivano tutte le sue lezioni in una chiamata, prima del tocco su un tema.
  const prefetchTheory = useTheoryPrefetch();
  useEffect(() => {
    if (opened && chapter?.chapterNumber) prefetchTheory({ kind: 'chapter', chapter: chapter.chapterNumber });
  }, [opened, chapter?.chapterNumber, prefetchTheory]);
  useEffect(() => {
    if (opened && chapter) saveLastTopic({ id: chapter.id, chapterNumber: chapter.chapterNumber, description: chapter.description });
  }, [opened, chapter?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const n = q.data?.schede.length ?? fromList?.totalSchede ?? null;
  // Piano 025: i temi della teoria dietro «Studia» (scelta di Tiziano, 19/12/2026).
  const topics = useTheoryChapterTopics(chapter?.chapterNumber);
  const study = useMemo(() => (chapter ? { chapter: chapter.chapterNumber, topics } : undefined), [chapter?.chapterNumber, topics]); // eslint-disable-line react-hooks/exhaustive-deps
  const temi = topics?.length ? ` · ${topics.length} temi` : '';
  return (
    <SchedePage
      art={chapterArt(chapter?.chapterNumber ?? 0)}
      title={chapter?.description ?? null}
      line={chapter ? `Capitolo ${chapter.chapterNumber}${temi}${n ? ` · ${n} schede` : ''}` : null}
      study={study}
      schede={q.data?.schede ?? null}
      summary={q.data?.summary ?? null}
      questionsLine="30 domande"
      count={n}
      startFor={(s) => ({ kind: 'scheda', schedaId: s.id, n: s.schedaNumber, chapterId: chapterId ?? '', chapter: chapter?.description ?? '' })}
      extra={
        // Con lo skeleton della griglia ancora su la riga resta fuori: entrerebbe sotto ossi di altezza diversa.
        chapter && q.data ? (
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
