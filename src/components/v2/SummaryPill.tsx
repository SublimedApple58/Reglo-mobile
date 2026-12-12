import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableScale } from './PressableScale';
import { LineIcon, type LineIconName } from './LineIcon';
import { V2, V2_PRESS_SCALE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

export type SummaryPillItem = { key: string; icon?: LineIconName; text?: string };

/**
 * Capsula-riassunto (Tiziano 12/12/2026): il distintivo con gli ospiti e la
 * matita del dettaglio del soggiorno di Airbnb (set 4), misurato col righello:
 * alta 40, bordo 1 `#DDDDDD`, tondi grigi da 30 accavallati di 6 a 5 dal bordo
 * sinistro, matita piena 13 a 15 dall'ultimo tondo e 21,5 dal bordo destro.
 * Al posto dei volti, piccole icone o lettere che riassumono (es. patente,
 * cambio, guide di gruppo); il tocco apre il foglio che le cambia.
 */
export function SummaryPill({
  items,
  onPress,
  accessibilityLabel,
  testID,
}: {
  items: SummaryPillItem[];
  onPress: () => void;
  accessibilityLabel: string;
  testID?: string;
}) {
  return (
    <PressableScale
      scale={V2_PRESS_SCALE.cta}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={s.pill}
    >
      <View style={s.dots}>
        {items.map((it, i) => (
          <View key={it.key} style={[s.dot, i > 0 && s.overlap, { zIndex: items.length - i }]}>
            {it.icon ? <LineIcon name={it.icon} size={DOT_ICON} /> : <Text style={s.dotTx}>{it.text}</Text>}
          </View>
        ))}
      </View>
      <View style={s.pencil}>
        <LineIcon name="pencilFill" size={ab(16.5)} />
      </View>
    </PressableScale>
  );
}

const DOT = ab(30);
const DOT_ICON = ab(16);

const s = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    height: ab(40),
    borderRadius: ab(20),
    borderWidth: 1,
    borderColor: V2.lineStrong,
    paddingLeft: ab(5),
    paddingRight: ab(19.5),
    backgroundColor: V2.bg,
  },
  dots: { flexDirection: 'row', alignItems: 'center' },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    backgroundColor: V2.fill,
    borderWidth: 1.5,
    borderColor: V2.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlap: { marginLeft: -ab(6) },
  dotTx: { fontFamily: V2_FONT.semibold, fontSize: ab(13), color: V2.ink, letterSpacing: -0.2 },
  // La matita disegnata occupa 19,2/24 del riquadro: riquadro 16,5 = matita 13;
  // margini meno l'1,65 di vuoto attorno al disegno.
  pencil: { marginLeft: ab(13) },
});
