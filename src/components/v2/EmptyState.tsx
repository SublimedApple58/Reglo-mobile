import React from 'react';
import { ImageSourcePropType, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { V2_TYPE, ab } from '../../theme/v2';

/**
 * Stato vuoto v2 (come «Nessun messaggio» di Airbnb): icona 3D, titolo 18/600,
 * una riga grigia 16/400, centrati; eventuale azione sotto. Niente riquadri,
 * niente pillole. Sostituisce `ClayEmpty` nelle schermate v2.
 */
export function EmptyState({
  icon,
  iconSize,
  title,
  text,
  action,
  style,
  testID,
}: {
  icon?: ImageSourcePropType;
  /** Lato dell'icona (default 72; la tab Passaguida vuota la vuole a 120, tavola 2 del piano 008). */
  iconSize?: number;
  title: string;
  text?: string;
  action?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <View style={[s.wrap, style]} testID={testID}>
      {icon ? <Image source={icon} style={[s.icon, iconSize ? { width: iconSize, height: iconSize, marginBottom: ab(18) } : null]} contentFit="contain" /> : null}
      <Text style={s.title} accessibilityRole="header">{title}</Text>
      {text ? <Text style={s.text}>{text}</Text> : null}
      {action ? <View style={s.action}>{action}</View> : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: ab(40), paddingHorizontal: ab(24) },
  icon: { width: ab(72), height: ab(72), marginBottom: ab(16) },
  title: { ...V2_TYPE.headline, textAlign: 'center' },
  text: { ...V2_TYPE.callout, textAlign: 'center', marginTop: ab(6) },
  action: { marginTop: ab(20), alignSelf: 'stretch' },
});
