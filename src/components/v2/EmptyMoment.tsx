import React from 'react';
import { ImageSourcePropType, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import { Button } from './Button';

/**
 * Il momento di uno stato vuoto DENTRO una tab (Tiziano 16/12/2026, tavole `home2.png` colonna 1 e
 * `guide2.png`): icona 3D, titolo, una riga grigia, al centro, SENZA bottone. Non è `Moment` (quello è a
 * tutta pagina con la CTA fissa): qui la pagina ha già la sua testata, e se c'è da prenotare l'azione è la
 * capsula della Home, che resta in cima e non si sposta (design-system §3.4bis). Nessuna entrata propria:
 * entra con la `CascadeItem` che lo contiene.
 *
 * - `page` (Guide): titolo 25/600, 32 sotto l'icona.
 * - `compact` (Home, sotto la capsula): titolo 22/600 passo 27, 14 sotto l'icona.
 * - `action`: un solo bottone GRIGIO (secondario 40, a tutta larghezza) quando la capsula è spenta e c'è
 *   qualcosa che l'allievo può fare davvero («Chiama Marco», «Vedi i crediti»). Mai una CTA nera qui.
 */
export function EmptyMoment({
  art,
  artW,
  artH,
  title,
  line,
  size = 'page',
  action,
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
  action?: { label: string; onPress: () => void; testID?: string } | null;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const compact = size === 'compact';
  return (
    <View style={[s.root, style]} testID={testID}>
      {/* expo-image in cache memoria+disco, priorità alta: l'icona 3D è già decodificata quando lo stato vuoto entra
          in dissolvenza (Tiziano 18/12/2026, niente decodifiche al tocco). */}
      <Image source={art} style={{ width: artW, height: artH }} contentFit="contain" cachePolicy="memory-disk" priority="high" transition={0} accessibilityIgnoresInvertColors />
      <Text style={[s.title, compact && s.titleCompact]} accessibilityRole="header">
        {title}
      </Text>
      {line ? <Text style={s.line}>{line}</Text> : null}
      {action ? (
        <Button label={action.label} onPress={action.onPress} variant="secondary" size="medium" style={s.action} testID={action.testID} />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { alignItems: 'center', paddingHorizontal: ab(24) },
  title: { ...V2_TYPE.title, textAlign: 'center', marginTop: ab(32) },
  titleCompact: { fontFamily: V2_FONT.semibold, fontSize: ab(22), lineHeight: ab(27), letterSpacing: -0.5, color: V2.ink, marginTop: ab(14) },
  action: { alignSelf: 'stretch', marginTop: ab(20) },
  line: { ...V2_TYPE.meta, lineHeight: ab(20), textAlign: 'center', marginTop: ab(8), maxWidth: ab(320) },
});
