import React from 'react';
import { Image, ImageSourcePropType, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

/**
 * Il momento di uno stato vuoto DENTRO una tab (Tiziano 16/12/2026, tavole `home2.png` colonna 1 e
 * `guide2.png`): icona 3D, titolo, una riga grigia, al centro, SENZA bottone. Non è `Moment` (quello è a
 * tutta pagina con la CTA fissa): qui la pagina ha già la sua testata, e se c'è da prenotare l'azione è la
 * capsula della Home, che resta in cima e non si sposta (design-system §3.4bis). Nessuna entrata propria:
 * entra con la `CascadeItem` che lo contiene.
 *
 * - `page` (Guide): titolo 25/600, 32 sotto l'icona.
 * - `compact` (Home, sotto la capsula): titolo 22/600 passo 27, 14 sotto l'icona.
 */
export function EmptyMoment({
  art,
  artW,
  artH,
  title,
  line,
  size = 'page',
  style,
  testID,
}: {
  art: ImageSourcePropType;
  /** Misure dell'icona in pt (il PNG ritagliato al contorno: la proporzione del file). */
  artW: number;
  artH: number;
  title: string;
  line?: string | null;
  size?: 'page' | 'compact';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const compact = size === 'compact';
  return (
    <View style={[s.root, style]} testID={testID}>
      <Image source={art} style={{ width: artW, height: artH }} resizeMode="contain" accessibilityIgnoresInvertColors />
      <Text style={[s.title, compact && s.titleCompact]} accessibilityRole="header">
        {title}
      </Text>
      {line ? <Text style={s.line}>{line}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { alignItems: 'center', paddingHorizontal: ab(24) },
  title: { ...V2_TYPE.title, textAlign: 'center', marginTop: ab(32) },
  titleCompact: { fontFamily: V2_FONT.semibold, fontSize: ab(22), lineHeight: ab(27), letterSpacing: -0.5, color: V2.ink, marginTop: ab(14) },
  line: { ...V2_TYPE.meta, lineHeight: ab(20), textAlign: 'center', marginTop: ab(8), maxWidth: ab(320) },
});
