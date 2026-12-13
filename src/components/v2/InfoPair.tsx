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
 * Riquadro grigio a due colonne: il «Check-in / Check-out» del dettaglio di una
 * prenotazione di Airbnb (`riferimenti/set4/2-dettaglio-alto.jpg`), rimisurato
 * sui pixel a 3x il 13/12/2026: fondo `#F7F7F7` senza bordo, raggio 16, 24 ai
 * lati e 20 sopra e sotto, filo verticale `#DDDDDD` da 1 al 48% della
 * larghezza (non a metà) e lungo quanto il contenuto (20 dai bordi);
 * titolo 16/600, valore 16/400 nero 8 sotto il titolo (passo 28), riga grigia
 * 16/400 5 sotto il valore (passo 25). La colonna di destra è allineata a destra.
 * Mai stili sovrascritti da chi lo usa (fondo, bordo, raggio, padding): solo margini.
 * Se il giorno è già nel titolo del foglio, il valore è solo l'ora.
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
        style={({ pressed }) => [s.col, end ? s.end : s.start, pressed && s.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}: ${item.value}`}
        testID={item.testID}
      >
        <ColBody item={item} end={end} />
      </Pressable>
    );
  }
  return (
    <View style={[s.col, end ? s.end : s.start]} testID={item.testID}>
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

const RULE_AT = '48.1%';

const s = StyleSheet.create({
  box: {
    flexDirection: 'row',
    backgroundColor: INFO_PAIR_BG,
    borderRadius: ab(16),
    paddingVertical: ab(20),
  },
  col: { minWidth: 0 },
  start: { width: RULE_AT, paddingLeft: ab(24), paddingRight: ab(16) },
  end: { flex: 1, paddingLeft: ab(16), paddingRight: ab(24), alignItems: 'flex-end' },
  rule: { position: 'absolute', left: RULE_AT, top: ab(20), bottom: ab(20), width: 1, backgroundColor: V2.lineStrong },
  title: { ...V2_TYPE.rowTitle },
  value: { ...V2_TYPE.body, lineHeight: 20, marginTop: ab(8) },
  empty: { color: V2.ink2 },
  sub: { ...V2_TYPE.rowDetail, marginTop: ab(5) },
  right: { textAlign: 'right' },
  pressed: { opacity: 0.55 },
});
