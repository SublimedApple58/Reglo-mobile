import React, { useEffect, useMemo } from 'react';
import { iconFit } from './iconFit';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Image, ImageSourcePropType, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { V2, V2_CARD_PAD, V2_RADIUS, V2_RADIUS_SMALL, V2_SHADOW, V2_THUMB, V2_TYPE, ab } from '../../theme/v2';
import { PressableScale } from './PressableScale';
import { FadeText } from './FadeText';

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
 * Miniatura: `icon` = PNG 3D col fondo TRASPARENTE (§0.9) in un posto da 64
 * pt, così titoli e testi restano allineati tra le righe (Airbnb «Check-in»):
 * card bianca = riquadro grigio `#F7F7F7` 64 raggio 12 con l'icona 40; card
 * suggerimento (grigia) = icona 48 direttamente sul fondo. Il riquadro grigio
 * sì, il fondo bianco del PNG mai (Tiziano 16/12/2026, dopo una prova senza
 * riquadro). Se la card si tocca, chevron a destra. Oppure `thumb` =
 * una foto/mappa vera con raggio 12 (come la porta di «Check-in»).
 * Mai una riga-card senza contenuto: titolo e sottotitolo sono il contenuto.
 * Al massimo DUE righe: titolo + una riga sotto, entrambe su una riga sola
 * (Tiziano 13/12/2026, vale per tutte le card con l'icona 3D).
 *
 * Scelta (tab Passaguida «Cedi», piano 008 tavola 3): `trailing` = la casella a
 * destra; `selected` = filo nero 2 attorno alla card (entra in dissolvenza,
 * strato a parte: l'ombra non si ricrea); `off` = card spenta (opacità 0,45,
 * niente ombra, filo `#EBEBEB`), non si tocca.
 */
export function RowCard({
  icon,
  thumb,
  title,
  lead,
  subtitle,
  subtitleLines = 1,
  tone = 'plain',
  onPress,
  onDismiss,
  footer,
  trailing,
  selected,
  off = false,
  muted = false,
  accessibilityRole,
  style,
  testID,
}: {
  icon?: ImageSourcePropType;
  thumb?: React.ReactNode;
  title: string;
  /** Riga nera sotto il titolo (ciò che conta: «Da rifinire: …»). Se c'è, il `subtitle` non si mostra: la card ha al massimo 2 righe. */
  lead?: string;
  subtitle?: string;
  /**
   * Righe della riga grigia (1). Solo il motivo della segreteria fra virgolette
   * («Da sistemare», anteprima 009 fascicolo/02) ne prende 2: è una frase da leggere.
   */
  subtitleLines?: number;
  tone?: 'plain' | 'suggestion';
  onPress?: () => void;
  onDismiss?: () => void;
  /**
   * Riga in fondo alla card, sotto un filo (Home allievo: sotto l'esame la
   * prossima guida porta qui la cosa dopo ancora, «Prenotazioni in pausa · 3 guide
   * da pagare»). Così due cose di livello 2 non diventano due card.
   */
  footer?: { title: string; value?: string | null; onPress?: () => void; testID?: string } | null;
  trailing?: React.ReactNode;
  selected?: boolean;
  off?: boolean;
  /**
   * Cosa che deve ancora venire, senza data (timeline «Il tuo percorso», piano allievi/005): card bianca con
   * l'ombra come le altre, titolo grigio; l'icona spenta la passa chi chiama (`icon` grigia e tenue).
   */
  muted?: boolean;
  accessibilityRole?: 'button' | 'radio';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const ring = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    ring.value = withTiming(selected ? 1 : 0, RING_MOVE);
  }, [selected, ring]);
  const ringStyle = useAnimatedStyle(() => ({ opacity: ring.value }));
  const suggestion = tone === 'suggestion';
  // Icone larghe e basse (es. la strada d'esame) riempiono il riquadro quanto le quadrate: fino a 52 × 40.
  const iconStyle = useMemo(
    () => (icon ? (suggestion ? iconFit(icon, ab(48), ab(60)) : iconFit(icon, ab(40), ab(52))) : undefined),
    [icon, suggestion],
  );
  const body = (
    <>
      {thumb ? (
        <View style={s.photo}>
          <View style={s.photoClip}>{thumb}</View>
        </View>
      ) : icon ? (
        // Riquadro grigio nella card bianca, icona sul fondo nella card-suggerimento; il PNG sempre trasparente.
        <View style={[s.iconSlot, !suggestion && s.iconTile]}>
          <Image source={icon} style={iconStyle} resizeMode="contain" accessibilityIgnoresInvertColors />
        </View>
      ) : null}
      <View style={s.text}>
        {/* Titolo che cambia (es. il conteggio al cambio di filtro): dissolvenza, mai un salto (`FadeText`). */}
        <FadeText text={title} style={muted ? [s.title, s.titleMuted] : s.title} numberOfLines={1} />
        {/* Al massimo 2 righe: titolo + UNA riga (Tiziano 13/12/2026). `lead` (nera) vince su `subtitle`. */}
        {lead || subtitle ? (
          <Text style={[s.subtitle, lead ? s.lead : null]} numberOfLines={lead ? 1 : subtitleLines}>
            {lead || subtitle}
          </Text>
        ) : null}
      </View>
      {trailing ? <View style={s.trailing}>{trailing}</View> : null}
      {/* Si tocca e apre qualcosa: il chevron a destra, come le righe della lista (Tiziano 16/12/2026). */}
      {onPress && !trailing && !onDismiss && !off ? (
        <Ionicons name="chevron-forward" size={18} color={V2.ink} style={s.chevron} />
      ) : null}
    </>
  );
  const look = [s.card, suggestion ? s.suggestion : s.plain, off && s.off, style];
  const rowStyle = [s.row, trailing ? s.rowTrailing : null];
  return (
    <View style={look} testID={testID}>
      {onPress ? (
        <PressableScale
          onPress={onPress}
          disabled={off}
          accessibilityRole={accessibilityRole ?? 'button'}
          accessibilityState={selected !== undefined || off ? { selected: !!selected, disabled: off } : undefined}
          accessibilityLabel={title}
          style={rowStyle}
        >
          {body}
        </PressableScale>
      ) : (
        <View style={rowStyle}>{body}</View>
      )}
      {selected !== undefined ? <Animated.View pointerEvents="none" style={[s.ring, ringStyle]} /> : null}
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
const ICON_TILE = '#F7F7F7';
const RING_MOVE = { duration: 180, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never };

const s = StyleSheet.create({
  card: { borderRadius: V2_RADIUS, ...V2_SHADOW.card },
  plain: { backgroundColor: V2.bg },
  off: { opacity: 0.45, boxShadow: [], borderWidth: 1, borderColor: V2.line },
  ring: { ...StyleSheet.absoluteFillObject, borderRadius: V2_RADIUS, borderWidth: 2, borderColor: V2.ink },
  rowTrailing: { paddingRight: V2_CARD_PAD },
  trailing: { marginRight: ab(10) },
  suggestion: { backgroundColor: V2.fill, borderWidth: 1, borderColor: V2.bg },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(12), padding: V2_CARD_PAD, paddingRight: ab(36), minHeight: THUMB + V2_CARD_PAD * 2 },
  iconSlot: { width: THUMB, height: THUMB, alignItems: 'center', justifyContent: 'center' },
  // Misure di Airbnb Viaggi «Check-in» (piano 009, 15/12/2026): nella card bianca riquadro #F7F7F7 64 raggio 12
  // con l'icona 40; nella card-suggerimento grigia l'icona 48 sta direttamente sul fondo.
  iconTile: { borderRadius: V2_RADIUS_SMALL, backgroundColor: ICON_TILE },
  icon: { width: ab(40), height: ab(40) },
  iconBig: { width: ab(48), height: ab(48) },
  chevron: { position: 'absolute', right: ab(14) },
  photo: { width: THUMB, height: THUMB, borderRadius: V2_RADIUS_SMALL, overflow: 'hidden', backgroundColor: V2.fill },
  photoClip: { flex: 1 },
  text: { flex: 1 },
  title: { ...V2_TYPE.bodyStrong },
  subtitle: { ...V2_TYPE.footnote },
  lead: { color: V2.ink },
  titleMuted: { color: V2.ink3 },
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
