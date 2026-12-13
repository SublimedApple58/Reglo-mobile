import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { INFO_PAIR_BG } from './InfoPair';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { SHEET_NIGHT, useSheetNight } from '../../theme/night';

export type StatBoxItem = { value: string; unit?: string; label: string };

/**
 * Numeri a colonne nel riquadro grigio (stesso grigio e raggio di `InfoPair`,
 * come «Check-in / Check-out» di Airbnb): valore 20/600 con l'unità grigia,
 * etichetta 14 grigia, colonne separate da un filo verticale. Per i numeri di
 * Road (distanza, tempo, segnalazioni): mai tre card separate.
 */
export function StatBox({ items, style, testID }: { items: StatBoxItem[]; style?: StyleProp<ViewStyle>; testID?: string }) {
  // Sopra Road di notte (`SheetNightContext`): riquadro grigio scuro, testo chiaro.
  const night = useSheetNight();
  return (
    <View
      style={[s.box, night && sn.box, style]}
      accessible
      accessibilityLabel={items.map((i) => `${i.label}: ${i.value}${i.unit ? ` ${i.unit}` : ''}`).join(', ')}
      testID={testID}
    >
      {items.map((it, i) => (
        <React.Fragment key={it.label}>
          {i > 0 ? <View style={[s.rule, night && sn.rule]} /> : null}
          <View style={s.col}>
            <Text style={[s.value, night && sn.ink]} numberOfLines={1}>
              {it.value}
              {it.unit ? <Text style={[s.unit, night && sn.ink3]}>{` ${it.unit}`}</Text> : null}
            </Text>
            <Text style={[s.label, night && sn.ink3]} numberOfLines={1}>{it.label}</Text>
          </View>
        </React.Fragment>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  box: { flexDirection: 'row', backgroundColor: INFO_PAIR_BG, borderRadius: ab(18), paddingVertical: ab(20), paddingHorizontal: ab(16) },
  col: { flex: 1, alignItems: 'center', minWidth: 0 },
  rule: { width: 1, backgroundColor: V2.lineStrong },
  value: { ...V2_TYPE.stat },
  unit: { ...V2_TYPE.meta },
  label: { ...V2_TYPE.meta, marginTop: ab(4) },
});

const sn = StyleSheet.create({
  box: { backgroundColor: SHEET_NIGHT.surface },
  rule: { backgroundColor: SHEET_NIGHT.hair },
  ink: { color: SHEET_NIGHT.ink },
  ink3: { color: SHEET_NIGHT.ink3 },
});
