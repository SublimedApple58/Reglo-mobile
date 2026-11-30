import React, { useRef, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FormSheet } from '../components/SheetScaffold';
import { ClayButton } from '../components/clay';
import { CLAY } from '../theme/clay';
import { SHEET_SETTLE_MS, newsStore } from './news';

/**
 * Corpo del Foglio di notizia (vedi `news.ts`): titolo, una o due righe, un
 * bottone nero. Niente icone né etichette: la notizia è il testo.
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
      cta={<ClayButton title={news.cta || 'Ho capito'} onPress={onCta} testID="news-sheet-cta" />}
    >
      <Text style={s.line} accessibilityRole="alert">{news.line}</Text>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { height: 1, backgroundColor: '#FFFFFF' },
  line: { fontSize: 16.5, lineHeight: 23, fontWeight: '400', color: CLAY.ink2, letterSpacing: -0.2, paddingHorizontal: 2, paddingBottom: 6 },
});
