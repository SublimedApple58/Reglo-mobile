import React from 'react';
import { Image, ImageSourcePropType, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { V2, V2_RADIUS, V2_SHADOW, V2_TYPE } from '../../theme/v2';
import { PressableScale } from './PressableScale';

/**
 * Riga-card v2 (riferimenti Airbnb di Tiziano, 12/12/2026: «Check-in»,
 * «Ordina la spesa»): miniatura a sinistra + titolo + 1–2 righe grigie, ombra
 * morbida `card`. Si impilano con 12 pt di spazio.
 *
 * - `tone="plain"` (default): cosa confermata, fondo bianco; l'icona 3D sta su
 *   un quadrato grigio chiarissimo (`V2.fillSoft`).
 * - `tone="suggestion"`: consiglio che si può chiudere (`onDismiss` → X in
 *   alto a destra), fondo grigio `V2.fill` con bordo bianco.
 *
 * Miniatura: `icon` = PNG 3D (§0.9), oppure `thumb` = una foto/illustrazione
 * vera, che prende bordo bianco e ombra leggera come una foto appoggiata.
 * Mai una riga-card senza contenuto: titolo e sottotitolo sono il contenuto.
 */
export function RowCard({
  icon,
  thumb,
  title,
  subtitle,
  tone = 'plain',
  onPress,
  onDismiss,
  style,
  testID,
}: {
  icon?: ImageSourcePropType;
  thumb?: React.ReactNode;
  title: string;
  subtitle?: string;
  tone?: 'plain' | 'suggestion';
  onPress?: () => void;
  onDismiss?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const suggestion = tone === 'suggestion';
  const body = (
    <>
      {thumb ? (
        <View style={s.photo}>
          <View style={s.photoClip}>{thumb}</View>
        </View>
      ) : icon ? (
        <View style={[s.iconBox, suggestion && s.iconBoxBare]}>
          <Image source={icon} style={s.icon} resizeMode="contain" accessibilityIgnoresInvertColors />
        </View>
      ) : null}
      <View style={s.text}>
        <Text style={s.title} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={s.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </>
  );
  const look = [s.card, suggestion ? s.suggestion : s.plain, style];
  return (
    <View style={look} testID={testID}>
      {onPress ? (
        <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={s.row}>
          {body}
        </PressableScale>
      ) : (
        <View style={s.row}>{body}</View>
      )}
      {onDismiss ? (
        <PressableScale onPress={onDismiss} accessibilityRole="button" accessibilityLabel="Chiudi" hitSlop={10} style={s.close}>
          <Ionicons name="close" size={18} color={V2.ink3} />
        </PressableScale>
      ) : null}
    </View>
  );
}

const THUMB = 64;

const s = StyleSheet.create({
  card: { borderRadius: V2_RADIUS + 4, ...V2_SHADOW.card },
  plain: { backgroundColor: V2.bg },
  suggestion: { backgroundColor: V2.fill, borderWidth: 1, borderColor: V2.bg },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10, paddingRight: 36, minHeight: 84 },
  iconBox: { width: THUMB, height: THUMB, borderRadius: 12, backgroundColor: V2.fillSoft, alignItems: 'center', justifyContent: 'center' },
  iconBoxBare: { backgroundColor: 'transparent' },
  icon: { width: 48, height: 48 },
  photo: { width: THUMB, height: THUMB, borderRadius: 12, backgroundColor: V2.bg, padding: 2, ...V2_SHADOW.card },
  photoClip: { flex: 1, borderRadius: 10, overflow: 'hidden' },
  text: { flex: 1, gap: 2 },
  title: { ...V2_TYPE.bodyStrong, fontSize: 16, lineHeight: 21 },
  subtitle: { ...V2_TYPE.callout, fontSize: 14, lineHeight: 19 },
  close: { position: 'absolute', top: 10, right: 10, width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
});
