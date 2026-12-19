import React from 'react';
import { useSheetNight } from '../../theme/night';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { V2, V2_BUTTON_SMALL, V2_CTA_HEIGHT, V2_CTA_RADIUS, V2_PRESS_SCALE, V2_RADIUS_SMALL, V2_TYPE } from '../../theme/v2';
import { PressableScale } from './PressableScale';
import { LoadingDots } from './LoadingDots';
import { FadeText } from './FadeText';

/**
 * Bottone v2, piatto, misure di Airbnb (set 3, «Modifica profilo»):
 * - `size="large"` (default): CTA a tutta larghezza, alta 48, raggio 12 (non
 *   capsula), etichetta 16/600 («Fatto»);
 * - `size="medium"`: a tutta larghezza, alto 40, raggio 12, etichetta 14/600
 *   («Mostra tutti», «Modifica l'introduzione»);
 * - `size="small"`: alto 40, raggio 12, largo quanto il testo;
 * - `size="pill"`: alto 40 a capsula, largo quanto il testo: il «Modifica» in
 *   alto a destra accanto al tondo «indietro».
 * Toni:
 * - `primary`: `#222` pieno, testo bianco (UNA per schermata);
 * - `secondary`: grigio pieno `V2.fill`, testo `#222` in `medium`/`small`/`pill`; nel formato CTA
 *   (`large`, alto 48, impilato sotto una primaria) è bianco col filo `#DDDDDD`, come «Scopri le ricompense»
 *   del foglio di Airbnb (video del 16/12/2026, piano 011). Di notte resta grigio scuro;
 * - `outline`: bianco con bordo `#DDDDDD`, testo `#222` (scelte di un foglio d'azione);
 * - `danger`: bianco con bordo e testo `#C13515` («Rimuovi»);
 * - `plain`: solo testo `#222` sottolineato, per «Annulla» e simili;
 * - `brand`: LIME pieno, testo verde scuro `V2.onBrand` (§1.1.0) — SOLO la CTA principale di una barra
 *   d'azione fissa in fondo che compie l'azione chiave della schermata (dove
 *   Airbnb usa il suo rosa: «Controlla la disponibilità», «Prenota»). Mai
 *   altrove (design system §1.1.1). Font, peso, misure identici alle CTA di Airbnb (16/600, alta 48, raggio 12, padding 24, largo almeno 130).
 * Spento = grigio tenue con testo terziario. In attesa: l'etichetta non cambia,
 * compaiono tre puntini al suo posto (mai uno spinner). Lime solo con `brand`.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'large',
  disabled,
  busy,
  leading,
  style,
  testID,
  night: nightProp,
  fadeLabel,
}: {
  label: string;
  /** L'etichetta cambia in dissolvenza (80 + 80 ms, `FadeText`) invece che di botto («Inizia» → «Riprendi»). */
  fadeLabel?: boolean;
  /** Glifo prima dell'etichetta (es. WhatsApp), del colore del testo. */
  leading?: React.ReactNode;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'plain' | 'brand';
  size?: 'large' | 'medium' | 'small' | 'pill';
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  /** Road di notte (REG-697): primario chiaro col testo scuro, secondario grigio scuro. Il lime resta lime. */
  night?: boolean;
}) {
  // Sopra Road di notte il foglio è scuro (`SheetNightContext`): il bottone lo segue.
  const sheetNight = useSheetNight();
  const night = nightProp ?? sheetNight;
  const off = disabled && !busy;
  // Secondario in formato CTA = bianco col filo (Airbnb, piano 011); di notte resta pieno.
  const ctaSecondary = variant === 'secondary' && size === 'large' && !night;
  const line = variant === 'outline' || variant === 'danger' || ctaSecondary;
  const dayBg = variant === 'plain' || line ? 'transparent' : off ? V2.fill : variant === 'primary' ? V2.ink : variant === 'brand' ? V2.brand : V2.fill;
  const dayFg = off ? V2.inkOff : variant === 'primary' ? '#FFFFFF' : variant === 'danger' ? V2.danger : variant === 'brand' ? V2.onBrand : V2.ink;
  const nightBg = off ? NIGHT_FILL : variant === 'primary' ? NIGHT_INK : variant === 'brand' ? V2.brand : NIGHT_FILL;
  const nightFg = off ? NIGHT_OFF : variant === 'primary' ? V2.ink : variant === 'brand' ? V2.onBrand : NIGHT_INK;
  const plainish = variant === 'plain' || line;
  const bg = night && !plainish ? nightBg : dayBg;
  const fg = night && !plainish ? nightFg : dayFg;
  const box = size === 'large' ? s.cta : size === 'medium' ? s.medium : size === 'pill' ? s.pill : s.small;
  const border = line ? { borderWidth: 1, borderColor: off ? V2.line : variant === 'danger' ? V2.danger : V2.lineStrong } : null;
  // CTA grande: al tocco si scurisce e non scala (video Airbnb, piano 011). Scura sul nero, appena grigia sul bianco.
  const dim =
    size !== 'large' || variant === 'plain'
      ? undefined
      : !night && variant === 'primary'
        ? 'rgba(0,0,0,0.33)'
        : variant === 'brand'
          ? 'rgba(0,0,0,0.08)'
          : night
            ? 'rgba(0,0,0,0.12)'
            : 'rgba(0,0,0,0.04)';
  return (
    <PressableScale
      scale={V2_PRESS_SCALE.cta}
      dim={dim}
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      testID={testID}
      style={[box, { backgroundColor: bg }, border, variant === 'plain' && s.plain, size === 'large' && (variant === 'brand' || variant === 'primary') && s.ctaMin, style]}
    >
      {leading ? <View style={[s.leading, { opacity: busy ? 0 : 1 }]}>{leading}</View> : null}
      {fadeLabel ? (
        <View style={{ opacity: busy ? 0 : 1 }}>
          <FadeText text={label} style={[size === 'large' ? s.text : s.smallText, { color: fg }, variant === 'plain' && s.plainText]} />
        </View>
      ) : (
        <Text style={[size === 'large' ? s.text : s.smallText, { color: fg, opacity: busy ? 0 : 1 }, variant === 'plain' && s.plainText]}>{label}</Text>
      )}
      {busy ? (
        <View style={[StyleSheet.absoluteFill, s.dots]} pointerEvents="none">
          <LoadingDots color={fg} />
        </View>
      ) : null}
    </PressableScale>
  );
}

// Notte di Road (src/road/night.ts): superficie 2, testo chiaro non pieno.
const NIGHT_FILL = '#2C2C2E';
const NIGHT_INK = '#F2F2F2';
const NIGHT_OFF = 'rgba(242,242,242,0.38)';

const s = StyleSheet.create({
  leading: { marginRight: 8 },
  // Puntini al posto dell'etichetta (resta invisibile e tiene la misura).
  dots: { alignItems: 'center', justifyContent: 'center' },
  cta: {
    flexDirection: 'row',
    height: V2_CTA_HEIGHT,
    borderRadius: V2_CTA_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  medium: {
    height: V2_BUTTON_SMALL,
    borderRadius: V2_RADIUS_SMALL,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  small: {
    height: V2_BUTTON_SMALL,
    borderRadius: V2_RADIUS_SMALL,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    alignSelf: 'flex-start',
  },
  pill: {
    height: V2_BUTTON_SMALL,
    borderRadius: V2_BUTTON_SMALL / 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    alignSelf: 'flex-start',
  },
  plain: { height: 44, paddingHorizontal: 8, alignSelf: 'center' },
  text: { ...V2_TYPE.button },
  smallText: { ...V2_TYPE.buttonSmall },
  plainText: { textDecorationLine: 'underline' },
  // CTA primaria (nera o lime): larga almeno 130 come «Avanti» / «Ricerca» di
  // Airbnb nelle barre fisse (misurati a 3x); a tutta larghezza non cambia nulla.
  ctaMin: { minWidth: 130 },
});
