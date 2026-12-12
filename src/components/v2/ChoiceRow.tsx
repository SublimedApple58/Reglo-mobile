import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { V2 } from '../../theme/v2';

/**
 * Riga di scelta di un foglio d'azione (v2, 13/12/2026), misurata 1:1 sulle
 * righe di «Dove?» di Airbnb (catture a 3x): miniatura quadrata 56 grigio
 * tenue `#F7F7F7` raggio 12 con l'oggetto 3D al centro, 16 d'aria, voce 16/400
 * nera e sotto il dettaglio 16/400 grigio (passo 20), riga alta 72 senza fili;
 * a destra il chevron grigio. Tutta la riga si tocca.
 */
export function ChoiceRow({
  art,
  title,
  subtitle,
  onPress,
  testID,
}: {
  art: ImageSourcePropType;
  title: string;
  subtitle?: string | null;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.row, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      testID={testID}
    >
      <View style={s.thumb}>
        <Image source={art} style={s.art} resizeMode="contain" />
      </View>
      <View style={s.texts}>
        <Text style={s.title} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={s.sub} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={V2.ink2} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, height: 72 },
  pressed: { opacity: 0.55 },
  thumb: { width: 56, height: 56, borderRadius: 12, backgroundColor: '#F7F7F7', alignItems: 'center', justifyContent: 'center' },
  art: { width: 40, height: 40 },
  texts: { flex: 1, minWidth: 0 },
  title: { fontSize: 16, lineHeight: 20, fontWeight: '400', color: V2.ink, letterSpacing: -0.2 },
  sub: { fontSize: 16, lineHeight: 20, fontWeight: '400', color: V2.ink2, letterSpacing: -0.2 },
});
