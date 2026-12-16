import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { V2, ab } from '../../theme/v2';

/**
 * Riga di scelta di un foglio d'azione (v2, 13/12/2026), misurata 1:1 sulle
 * righe di «Dove?» di Airbnb (catture a 3x): miniatura quadrata 56 grigio
 * tenue `#F7F7F7` raggio 12 con l'oggetto 3D al centro, 16 d'aria, voce 16/400
 * nera e sotto il dettaglio 16/400 grigio (passo 20), riga alta 72 senza fili;
 * a destra il chevron grigio. Tutta la riga si tocca.
 * Misure in `ab()` (Airbnb su 390 pt → questo schermo): il form sheet di
 * iOS 26 staccato dai bordi rimpicciolisce il contenuto (386 su 402), così a
 * schermo la riga torna 56/72 come quella di Airbnb.
 */
export function ChoiceRow({
  art,
  title,
  subtitle,
  onPress,
  selected,
  testID,
}: {
  art: ImageSourcePropType;
  title: string;
  subtitle?: string | null;
  onPress: () => void;
  /** Scelta in corso: spunta nera al posto del chevron. */
  selected?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.row, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      accessibilityState={selected != null ? { selected } : undefined}
      testID={testID}
    >
      <View style={s.thumb}>
        <Image source={art} style={s.art} resizeMode="contain" />
      </View>
      <View style={s.texts}>
        <Text style={s.title} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={s.sub} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {selected == null ? (
        <Ionicons name="chevron-forward" size={20} color={V2.ink2} />
      ) : selected ? (
        <Ionicons name="checkmark" size={22} color={V2.ink} />
      ) : (
        <View style={{ width: 22 }} />
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), height: ab(72) },
  pressed: { opacity: 0.55 },
  // Icona 3D trasparente sul fondo, niente riquadro grigio dietro (Tiziano 16/12/2026: niente box nel box).
  thumb: { width: ab(56), height: ab(56), alignItems: 'center', justifyContent: 'center' },
  art: { width: ab(44), height: ab(44) },
  texts: { flex: 1, minWidth: 0 },
  title: { fontSize: ab(16), lineHeight: ab(20), fontWeight: '400', color: V2.ink, letterSpacing: -0.2 },
  sub: { fontSize: ab(16), lineHeight: ab(20), fontWeight: '400', color: V2.ink2, letterSpacing: -0.2 },
});
