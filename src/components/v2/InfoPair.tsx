import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { V2, V2_TYPE, ab } from '../../theme/v2';

export type InfoPairItem = {
  title: string;
  value: string;
  sub?: string | null;
  empty?: boolean;
  /** Tutta la colonna grigia (titolo compreso): un orario che non vale più («Tempo scaduto»). */
  muted?: boolean;
  /** La colonna si tocca (apre il foglio per cambiare il valore). */
  onPress?: (() => void) | null;
  testID?: string;
};

/**
 * Riquadro grigio a due colonne (12/12/2026): il «Check-in / Check-out» del
 * dettaglio di una prenotazione di Airbnb (set 4), misurato a 3x: fondo
 * `#F7F7F7`, raggio 18, 24 ai lati e 20 sopra e sotto, filo verticale
 * `#DDDDDD` nel mezzo; titolo 16/600, valore 16/400 nero, riga grigia sotto.
 * La colonna di destra è allineata a destra.
 */
export function InfoPair({ left, right, style, testID }: { left: InfoPairItem; right: InfoPairItem; style?: object; testID?: string }) {
  return (
    <View
      style={[s.box, style]}
      testID={testID}
      accessible={!left.onPress && !right.onPress}
      accessibilityLabel={`${left.title}: ${left.value}. ${right.title}: ${right.value}.`}
    >
      <Col item={left} />
      <View style={s.rule} />
      <Col item={right} end />
    </View>
  );
}

function Col({ item, end }: { item: InfoPairItem; end?: boolean }) {
  if (item.onPress) {
    return (
      <Pressable
        onPress={item.onPress}
        style={({ pressed }) => [s.col, end && s.end, pressed && s.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}: ${item.value}`}
        testID={item.testID}
      >
        <ColBody item={item} end={end} />
      </Pressable>
    );
  }
  return (
    <View style={[s.col, end && s.end]} testID={item.testID}>
      <ColBody item={item} end={end} />
    </View>
  );
}

function ColBody({ item, end }: { item: InfoPairItem; end?: boolean }) {
  return (
    <>
      <Text style={[s.title, item.muted && s.empty, end && s.right]} numberOfLines={1}>{item.title}</Text>
      <Text style={[s.value, (item.empty || item.muted) && s.empty, end && s.right]} numberOfLines={2}>{item.value}</Text>
      {item.sub ? <Text style={[s.sub, end && s.right]} numberOfLines={1}>{item.sub}</Text> : null}
    </>
  );
}

export const INFO_PAIR_BG = '#F7F7F7';

const s = StyleSheet.create({
  box: {
    flexDirection: 'row',
    backgroundColor: INFO_PAIR_BG,
    borderRadius: ab(18),
    paddingHorizontal: ab(24),
    paddingVertical: ab(20),
  },
  col: { flex: 1, minWidth: 0 },
  end: { alignItems: 'flex-end' },
  rule: { width: 1, backgroundColor: V2.lineStrong, marginHorizontal: ab(16) },
  title: { ...V2_TYPE.rowTitle },
  value: { ...V2_TYPE.body, lineHeight: 20, marginTop: ab(6) },
  empty: { color: V2.ink2 },
  sub: { ...V2_TYPE.rowDetail, marginTop: ab(2) },
  right: { textAlign: 'right' },
  pressed: { opacity: 0.55 },
});
