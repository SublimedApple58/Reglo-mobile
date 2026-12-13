import React from 'react';
import { Image, ImageSourcePropType, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { V2, V2_CARD_PAD, V2_RADIUS, V2_RADIUS_SMALL, V2_SHADOW, V2_THUMB, V2_TYPE, ab } from '../../theme/v2';
import { PressableScale } from './PressableScale';

/**
 * Riga-card v2 (riferimenti Airbnb di Tiziano, 12/12/2026: «Check-in»,
 * «Ordina la spesa»): miniatura a sinistra + titolo + 1–2 righe grigie, ombra
 * morbida `card`. Si impilano con 12 pt di spazio. Misure Airbnb (§V2.0):
 * raggio 20, padding 8, miniatura 64 con raggio 12, 12 pt fra miniatura e
 * testo, titolo 15 medium, sottotitolo 13 grigio, alta almeno 80.
 *
 * - `tone="plain"` (default): cosa confermata, fondo bianco.
 * - `tone="suggestion"`: consiglio che si può chiudere (`onDismiss` → X in
 *   alto a destra), fondo grigio `V2.fill` con bordo bianco.
 *
 * Miniatura: `icon` = PNG 3D (§0.9), sempre DIRETTAMENTE sul fondo della card
 * (niente riquadro colorato attorno, Tiziano 12/12/2026), in un posto da 64 pt
 * così titoli e testi restano allineati tra le righe; oppure `thumb` = una
 * foto/mappa vera con raggio 12 (come la porta di «Check-in»).
 * Mai una riga-card senza contenuto: titolo e sottotitolo sono il contenuto.
 * Al massimo DUE righe: titolo + una riga sotto, entrambe su una riga sola
 * (Tiziano 13/12/2026, vale per tutte le card con l'icona 3D).
 */
export function RowCard({
  icon,
  thumb,
  title,
  lead,
  subtitle,
  tone = 'plain',
  onPress,
  onDismiss,
  footer,
  style,
  testID,
}: {
  icon?: ImageSourcePropType;
  thumb?: React.ReactNode;
  title: string;
  /** Riga nera sotto il titolo (ciò che conta: «Da rifinire: …»). Se c'è, il `subtitle` non si mostra: la card ha al massimo 2 righe. */
  lead?: string;
  subtitle?: string;
  tone?: 'plain' | 'suggestion';
  onPress?: () => void;
  onDismiss?: () => void;
  /**
   * Riga in fondo alla card, sotto un filo (Home allievo: sotto l'esame la
   * prossima guida porta qui la cosa dopo ancora, «Prenotazioni in pausa · 3 guide
   * da pagare»). Così due cose di livello 2 non diventano due card.
   */
  footer?: { title: string; value?: string | null; onPress?: () => void; testID?: string } | null;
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
        <View style={s.iconSlot}>
          <Image source={icon} style={s.icon} resizeMode="contain" accessibilityIgnoresInvertColors />
        </View>
      ) : null}
      <View style={s.text}>
        <Text style={s.title} numberOfLines={1}>
          {title}
        </Text>
        {/* Al massimo 2 righe: titolo + UNA riga (Tiziano 13/12/2026). `lead` (nera) vince su `subtitle`. */}
        {lead || subtitle ? (
          <Text style={[s.subtitle, lead ? s.lead : null]} numberOfLines={1}>
            {lead || subtitle}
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
      {footer ? (
        <PressableScale
          onPress={footer.onPress}
          disabled={!footer.onPress}
          accessibilityRole={footer.onPress ? 'button' : undefined}
          testID={footer.testID}
          style={s.foot}
        >
          <Text style={s.footTitle} numberOfLines={1}>
            {footer.title}
          </Text>
          {footer.value ? (
            <Text style={s.footValue} numberOfLines={1}>
              {footer.value}
            </Text>
          ) : null}
        </PressableScale>
      ) : null}
      {onDismiss ? (
        <PressableScale onPress={onDismiss} accessibilityRole="button" accessibilityLabel="Chiudi" hitSlop={10} style={s.close}>
          <Ionicons name="close" size={18} color={V2.ink3} />
        </PressableScale>
      ) : null}
    </View>
  );
}

const THUMB = V2_THUMB.row;

const s = StyleSheet.create({
  card: { borderRadius: V2_RADIUS, ...V2_SHADOW.card },
  plain: { backgroundColor: V2.bg },
  suggestion: { backgroundColor: V2.fill, borderWidth: 1, borderColor: V2.bg },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(12), padding: V2_CARD_PAD, paddingRight: ab(36), minHeight: THUMB + V2_CARD_PAD * 2 },
  iconSlot: { width: THUMB, height: THUMB, alignItems: 'center', justifyContent: 'center' },
  icon: { width: ab(48), height: ab(48) },
  photo: { width: THUMB, height: THUMB, borderRadius: V2_RADIUS_SMALL, overflow: 'hidden', backgroundColor: V2.fill },
  photoClip: { flex: 1 },
  text: { flex: 1 },
  title: { ...V2_TYPE.bodyStrong },
  subtitle: { ...V2_TYPE.footnote },
  lead: { color: V2.ink },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: ab(12),
    paddingVertical: ab(14),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: V2.line,
  },
  footTitle: { ...V2_TYPE.bodyStrong, flexShrink: 0 },
  footValue: { ...V2_TYPE.footnote, flex: 1, textAlign: 'right' },
  close: { position: 'absolute', top: 12, right: 12, width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
});
