import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { useRouter } from 'expo-router';
import { FormSheet } from '../../components/v2';
import { italianDay } from '../../components/theory/theoryText';
import { theorySheetStore } from '../../stores/theorySheetStore';
import type { TheorySource, TheorySourceQuote } from '../../types/regloApi';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

type Item =
  | { kind: 'source'; key: string; source: TheorySource; first: boolean }
  | { kind: 'quote'; key: string; quote: TheorySourceQuote }
  | { kind: 'notice'; key: string; text: string };

/**
 * Foglio «Fonti della lezione» (piano 025 §2.4, «Regole della casa» di Airbnb): per ogni fonte il titolo, la data del
 * testo in vigore e le citazioni (riferimento in semibold, citazione grigia fra caporali). Gli avvisi in fondo.
 * Lista virtualizzata nel foglio: aperto dal riferimento di una regola scorre fino a quella citazione.
 */
export function TheorySourcesSheet() {
  const router = useRouter();
  const [data] = useState(() => theorySheetStore.getSources());
  const listRef = useRef<FlatList<Item>>(null);

  const items = useMemo<Item[]>(() => {
    if (!data) return [];
    const out: Item[] = [];
    data.sources.forEach((src, i) => {
      const quotes = data.quotes.filter((q) => q.sourceId === src.id);
      out.push({ kind: 'source', key: `s-${src.id}`, source: src, first: i === 0 });
      quotes.forEach((q, n) => out.push({ kind: 'quote', key: `q-${src.id}-${n}`, quote: q }));
    });
    const notices = Array.from(new Set(data.sources.map((x) => x.notice).filter((x): x is string => !!x)));
    notices.forEach((text, n) => out.push({ kind: 'notice', key: `n-${n}`, text }));
    return out;
  }, [data]);

  const focusIndex = useMemo(() => {
    const f = data?.focus;
    if (!f) return -1;
    const exact = items.findIndex((it) => it.kind === 'quote' && it.quote.sourceId === f.sourceId && it.quote.ref === f.ref);
    return exact >= 0 ? exact : items.findIndex((it) => it.kind === 'source' && it.source.id === f.sourceId);
  }, [data, items]);

  useEffect(() => {
    if (focusIndex <= 0) return;
    // Dopo la prima misura del foglio: lo scorrimento parte a foglio aperto, senza fermare l'entrata.
    const t = setTimeout(() => listRef.current?.scrollToIndex({ index: focusIndex, viewPosition: 0, animated: true }), 350);
    return () => clearTimeout(t);
  }, [focusIndex]);

  const renderItem = useCallback<ListRenderItem<Item>>(({ item }) => {
    if (item.kind === 'source') {
      return (
        <View style={[s.source, item.first && s.sourceFirst]}>
          <Text style={s.sourceTitle}>{item.source.title}</Text>
          {item.source.vigenteAl ? <Text style={s.sourceDate}>{`Testo in vigore al ${italianDay(item.source.vigenteAl)}`}</Text> : null}
        </View>
      );
    }
    if (item.kind === 'quote') {
      return (
        <Text style={s.quote}>
          <Text style={s.quoteRef}>{capitalize(item.quote.ref)}</Text>
          <Text style={s.quoteText}>{` · «${item.quote.quote}»`}</Text>
        </Text>
      );
    }
    return <Text style={s.notice}>{item.text}</Text>;
  }, []);

  const onScrollToIndexFailed = useCallback((info: { index: number; averageItemLength: number }) => {
    listRef.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: false });
    setTimeout(() => listRef.current?.scrollToIndex({ index: info.index, viewPosition: 0, animated: true }), 80);
  }, []);

  return (
    <FormSheet
      title="Fonti della lezione"
      onClose={() => router.back()}
      contentKey="theory-sources"
      testID="theory-sources-sheet"
      list={{ data: items, renderItem, keyExtractor, initialNumToRender: 40, onScrollToIndexFailed }}
      listRef={listRef}
    >
      <Text style={s.intro}>Ogni regola viene da qui, parola per parola.</Text>
    </FormSheet>
  );
}

const keyExtractor = (it: Item) => it.key;
const capitalize = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const s = StyleSheet.create({
  intro: { ...V2_TYPE.callout, marginTop: ab(4) },
  source: { marginTop: ab(32) },
  sourceFirst: { marginTop: ab(28) },
  sourceTitle: { ...V2_TYPE.subhead, lineHeight: ab(22) },
  sourceDate: { ...V2_TYPE.meta, marginTop: ab(4) },
  quote: { ...V2_TYPE.body, marginTop: ab(14) },
  quoteRef: { fontFamily: V2_FONT.semibold, color: V2.ink },
  quoteText: { color: V2.ink2 },
  notice: { ...V2_TYPE.footnote, marginTop: ab(32), marginBottom: ab(8) },
});
