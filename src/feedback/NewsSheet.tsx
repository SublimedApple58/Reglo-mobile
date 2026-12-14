import React, { useRef, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, FormSheet } from '../components/v2';
import { V2_TYPE } from '../theme/v2';
import { SHEET_SETTLE_MS, newsStore } from './news';

/**
 * Corpo del Foglio di notizia (vedi `news.ts`): titolo, una o due righe, un
 * bottone nero. Niente icone né etichette: la notizia è il testo.
 * v2 (piano 004 fase 5): form sheet v2, riga 16 grigia, «Ho capito» nero v2.
 */
export default function NewsSheet() {
  const router = useRouter();
  const live = useSyncExternalStore(newsStore.subscribe, newsStore.get);
  // Mentre il foglio scende lo store può essere già vuoto: resta l'ultimo testo.
  const last = useRef(live);
  if (live) last.current = live;
  const news = live ?? last.current;
  if (!news) return <View style={s.empty} />;

  const onCta = () => {
    const action = news.onCta;
    router.back();
    if (action) setTimeout(action, SHEET_SETTLE_MS);
  };

  return (
    <FormSheet
      title={news.title}
      testID="news-sheet"
      cta={<Button label={news.cta || 'Ho capito'} onPress={onCta} testID="news-sheet-cta" />}
    >
      <Text style={s.line} accessibilityRole="alert">{news.line}</Text>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { height: 1, backgroundColor: '#FFFFFF' },
  line: { ...V2_TYPE.callout, paddingBottom: 6 },
});
