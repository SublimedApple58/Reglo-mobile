import React from 'react';
import { FlatList, ListRenderItem, StyleSheet, Text, View } from 'react-native';
import { V2_ARROW_BUTTON, V2_CAROUSEL, V2_GAP, V2_GUTTER, V2_TYPE } from '../../theme/v2';
import { IconButton } from './IconButton';

/**
 * Titolo di sezione (Esplora di Airbnb, §V2.0): testo 18 semibold a sinistra,
 * freccia tonda grigia da 28 a destra allineata al centro del titolo, 14 pt
 * sopra il contenuto. La freccia c'è solo se porta da qualche parte
 * (`onPress`): mai un comando finto.
 */
export function SectionHeader({ title, onPress, arrowLabel }: { title: string; onPress?: () => void; arrowLabel?: string }) {
  return (
    <View style={s.header}>
      <Text style={s.title} numberOfLines={2} accessibilityRole="header">
        {title}
      </Text>
      {onPress ? <IconButton icon="arrow-forward" size="sm" onPress={onPress} label={arrowLabel ?? `Apri ${title}`} /> : null}
    </View>
  );
}

/**
 * Carosello orizzontale di card piatte (Esplora): parte dal margine di 24,
 * 12 pt fra le card, l'ultima sporge dal bordo per dire «scorri». Si ferma
 * su ogni card (`snapToInterval`) con la decelerazione rapida di iOS.
 * `FlatList` + righe in memo (regola di fluidità §15).
 */
export function Carousel<T>({
  data,
  size = 'large',
  keyExtractor,
  renderItem,
  listRef,
  itemWidth,
}: {
  data: readonly T[];
  size?: keyof typeof V2_CAROUSEL;
  /** Larghezza vera delle card se non è una delle misure di `V2_CAROUSEL` (Home teoria 118/200): lo scatto ci combacia. */
  itemWidth?: number;
  keyExtractor: (item: T) => string;
  renderItem: ListRenderItem<T>;
  /** Per riportarlo all'inizio da fuori (es. riordino fatto mentre la Home è coperta, piano 024). */
  listRef?: React.Ref<FlatList<T>>;
}) {
  const w = itemWidth ?? V2_CAROUSEL[size].w;
  return (
    <FlatList
      ref={listRef}
      horizontal
      data={data as T[]}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={s.row}
      ItemSeparatorComponent={Gap}
      snapToInterval={w + V2_GAP}
      decelerationRate="fast"
      removeClippedSubviews={false}
    />
  );
}

const Gap = () => <View style={{ width: V2_GAP }} />;

const s = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: V2_GUTTER,
    minHeight: V2_ARROW_BUTTON,
    marginBottom: 14,
  },
  title: { ...V2_TYPE.headline, flexShrink: 1 },
  row: { paddingHorizontal: V2_GUTTER },
});
